import ts from 'typescript';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const options={module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022};
function moduleAt(path,resolve=require){const out={};new Function('require','exports',ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:options}).outputText)(resolve,out);return out;}
const normalization=moduleAt('src/lib/option-utils.ts');
function load(mode,invalid=false){
 const rows=['A','B','E',null].map((choice,i)=>({id:'item'+i,question_id:'q'+i,question_order:i+1,selected_answer:choice?{option_id:choice}:null,is_answered:!!choice,question_snapshot:{answer:invalid&&i===0?{}:{correct_key:'opt_a'},question_settings:{marks:1.5,negative_marks:0.5}}}));
 const writes=[];
 const db={auth:{getUser:async()=>({data:{user:{id:'learner'}}})},from(table){let payload,action;const chain={select(){return this},eq(){return this},order(){return this},update(p){payload=p;action='update';return this},upsert(p){payload=p;action='upsert';return this},single(){return this},then(cb){let result;if(action){writes.push({table,payload});result={data:{id:'attempt',...payload}};}else result={data:table==='test_attempt_items'?rows:{id:'attempt',total_time_seconds:10,status:'in_progress'}};return Promise.resolve(result).then(cb)}};return chain;}};
 const path='src/app/api/learner/tests/[id]/'+(mode==='omr'?'omr-sync/':'')+'route.ts';
 const route=moduleAt(path,name=>name==='@/lib/supabase/server'?{createClient:async()=>db}:name==='@/lib/option-utils'?normalization:name==='@/lib/question-fetcher'?{}:require(name));
 const run=async()=>{const res=await route[mode==='omr'?'POST':'PUT']({json:async()=>mode==='omr'?{answers:{1:'A',2:'B',3:'E'}}:{}},{params:Promise.resolve({id:'attempt'})});return {status:res.status,body:await res.json()};};return {run,writes};
}
for(const mode of ['online','omr']){
 test(`${mode}: legacy key, wrong penalty, E and blank reconcile to total`,async()=>{const h=load(mode);const res=await h.run();assert.equal(res.status,200);assert.deepEqual(res.body.summary,{score:1,accuracy:25,correctCount:1,wrongCount:1,unansweredCount:2,totalQuestions:4});assert.equal(h.writes.filter(x=>x.table==='mistake_vault').flatMap(x=>x.payload).length,2);});
 test(`${mode}: invalid key refuses submission without grade writes`,async()=>{const h=load(mode,true);const res=await h.run();assert.equal(res.status,409);assert.equal(h.writes.length,0);});
}
