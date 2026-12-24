import ts from 'typescript';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const options={module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022};
function moduleAt(path,resolve=require){const out={};new Function('require','exports',ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:options}).outputText)(resolve,out);return out;}
const normalization=moduleAt('src/lib/option-utils.ts');
function load(mode,invalid=false,status='in_progress'){
 const rows=['A','B','E',null].map((choice,i)=>({id:'item'+i,question_id:'q'+i,question_order:i+1,selected_answer:choice?{option_id:choice}:null,is_answered:!!choice,question_snapshot:{answer:invalid&&i===0?{}:{correct_key:'opt_a'},question_settings:{marks:1.5,negative_marks:0.5}}}));
 const writes=[];
 const db={auth:{getUser:async()=>({data:{user:{id:'learner'}}})},from(table){let payload,action;const chain={select(){return this},eq(){return this},order(){return this},update(p){payload=p;action='update';return this},upsert(p){payload=p;action='upsert';return this},single(){return this},then(cb){let result;if(action){writes.push({table,payload});result={data:{id:'attempt',...payload}};}else result={data:table==='test_attempt_items'?rows:{id:'attempt',total_time_seconds:10,status}};return Promise.resolve(result).then(cb)}};return chain;}};
 const path='src/app/api/learner/tests/[id]/'+(mode==='omr'?'omr-sync/':'')+'route.ts';
 const route=moduleAt(path,name=>name==='@/lib/supabase/server'?{createClient:async()=>db}:name==='@/lib/option-utils'?normalization:name==='@/lib/question-fetcher'?{}:require(name));
 const run=async(body,method)=>{const res=await route[method || (mode==='omr'?'POST':'PUT')]({json:async()=>body ?? (mode==='omr'?{answers:{1:'A',2:'B',3:'E'}}:{})},{params:Promise.resolve({id:'attempt'})});return {status:res.status,body:await res.json()};};return {run,writes};
}
for(const mode of ['online','omr']){
 test(`${mode}: legacy key, wrong penalty, E and blank reconcile to total`,async()=>{const h=load(mode);const res=await h.run();assert.equal(res.status,200);assert.deepEqual(res.body.summary,{score:1,accuracy:25,correctCount:1,wrongCount:1,unansweredCount:2,totalQuestions:4});assert.equal(h.writes.filter(x=>x.table==='mistake_vault').flatMap(x=>x.payload).length,2);});
 test(`${mode}: invalid key refuses submission without grade writes`,async()=>{const h=load(mode,true);const res=await h.run();assert.equal(res.status,409);assert.equal(h.writes.length,0);});
}

const finalResponses = ['D','A',null,'E'].map((choice,i)=>({question_id:'q'+i,selected_answer:choice?{option_id:choice}:null,is_marked_for_review:i===1,time_spent_seconds:12}));
test('final response snapshot replaces stale autosaves and preserves Option E',async()=>{
 const h=load('online');const r=await h.run({responses:finalResponses,total_time_seconds:48});
 assert.equal(r.status,200);assert.deepEqual(r.body.summary,{score:1,accuracy:25,correctCount:1,wrongCount:1,unansweredCount:2,totalQuestions:4});
 const itemWrites=h.writes.filter(x=>x.table==='test_attempt_items').map(x=>x.payload);
 assert.deepEqual(itemWrites.map(x=>x.selected_answer?.option_id??null),['D','A',null,'E']);
 assert.equal(itemWrites[1].is_marked_for_review,true);
});
test('foreign, duplicate, invalid or incomplete final snapshots are refused before writes',async()=>{
 for(const responses of [finalResponses.slice(1),[...finalResponses.slice(0,3),finalResponses[0]],finalResponses.map((x,i)=>i===0?{...x,question_id:'foreign'}:x),finalResponses.map((x,i)=>i===0?{...x,selected_answer:{option_id:'Z'}}:x)]){
 const h=load('online');const r=await h.run({responses});assert.equal(r.status,400);assert.equal(h.writes.length,0);
 }
});
test('completed attempt cannot be modified and repeated final submission is safe',async()=>{
 const h=load('online',false,'completed');
 const r=await h.run({responses:finalResponses});assert.equal(r.status,200);assert.equal(h.writes.length,0);
 const post=await h.run({question_id:'q0',selected_answer:{option_id:'A'}},'POST');assert.equal(post.status,409);assert.equal(h.writes.length,0);
});
test('autosave derives answered from response and preserves monotonic elapsed time',async()=>{
 const h=load('online');const r=await h.run({question_id:'q0',selected_answer:{option_id:'E'},is_answered:false,elapsed_seconds:2},'POST');
 assert.equal(r.status,200);assert.equal(h.writes[0].payload.is_answered,true);assert.equal(h.writes[1].payload.total_time_seconds,10);
});

const {examClock}=moduleAt('src/lib/exam-clock.ts');
test('exam clock tracks background suspension and clamps expiry',()=>{
 assert.deepEqual(examClock(60,61000,1000),{remaining:60,elapsed:0,expired:false});
 assert.deepEqual(examClock(60,61000,41000),{remaining:20,elapsed:40,expired:false});
 assert.deepEqual(examClock(60,61000,70000),{remaining:0,elapsed:60,expired:true});
});
test('exam clock never reverses previously recorded elapsed time',()=>{
 assert.deepEqual(examClock(60,61000,11000,40),{remaining:20,elapsed:40,expired:false});
});
test('full Group 4 mock refuses missing aptitude without creating an attempt',async()=>{
 const writes=[];
 const rows=(count,subj)=>Array.from({length:count},(_,i)=>({id:subj+i,answer:{correct_key:'opt_a'}}));
 const pool={general_tamil:rows(100,'ta'),general_science:rows(75,'gs'),aptitude_mental_ability:[]};
 const db={auth:{getUser:async()=>({data:{user:{id:'learner'}}})},from(table){
  let subjects=[];
  return {select(){return this},eq(){return this},is(){return this},in(_,values){subjects=values;return this},order(){return this},limit(){return this},single(){return this},insert(payload){writes.push(payload);return this},then(cb){return Promise.resolve({data:table==='profiles'?{role:'learner'}:pool[subjects[0]]||[]}).then(cb)}};
 }};
 const route=moduleAt('src/app/api/learner/tests/route.ts',name=>name==='@/lib/supabase/server'?{createClient:async()=>db}:name==='@/lib/option-utils'?normalization:name.startsWith('@/lib/')?{}:require(name));
 const res=await route.POST({json:async()=>({blueprint_mode:'group_4_full'})});
 assert.equal(res.status,409);assert.equal(writes.length,0);
 assert.deepEqual((await res.json()).required,{tamil:100,gs:75,aptitude:25});
});
