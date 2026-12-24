import test from 'node:test';
import assert from 'node:assert/strict';
import {weekWindow,officialStudyTopics,suggestWeeklyTopics,cleanWeeklySelection,coverage,readiness,weakAreas,topicPracticeHref} from '../src/lib/study-plan.ts';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
const load=createRequire(import.meta.url);
const make=(id,parent_id,level,extra={})=>({id,parent_id,level,title_en:id,title_ta:id,order_index:1,node_origin:'official',exam_ids:['group_4'],...extra});
const nodes=[
  make('exam-tamil-100',null,'subject'),make('exam-ta-u1-grammar','exam-tamil-100','unit'),
  make('ta-u1-a','exam-ta-u1-grammar','topic'),make('ta-u1-a-sub','ta-u1-a','subtopic'),
  make('ta-u1-b','exam-ta-u1-grammar','topic',{order_index:2}),
  make('ta-u1-editorial','exam-ta-u1-grammar','topic',{node_origin:'editorial_practice'}),
  make('exam-gs',null,'subject',{exam_ids:['group_4','group_1']}),make('exam-gs-u4-polity','exam-gs','unit',{exam_ids:['group_4','group_1']}),
  make('gs-u4-a','exam-gs-u4-polity','topic',{exam_ids:['group_4','group_1']}),
  make('gs-u4-g1','exam-gs-u4-polity','topic',{exam_ids:['group_1']}),
  make('exam-aptitude',null,'subject'),make('exam-apt-u1','exam-aptitude','unit'),make('apt-u1-a','exam-apt-u1','topic'),
  make('std-6',null,'class',{node_origin:'textbook'}),make('std-6-topic','std-6','topic')
];
const topics=officialStudyTopics(nodes,'group_4',{'ta-u1-a-sub':'completed','ta-u1-b':'in_progress'});

test('IST week changes exactly at Monday midnight and spans Monday–Sunday',()=>{
  assert.deepEqual(weekWindow(new Date('2026-12-20T18:29:59Z')),{today:'2026-12-20',start:'2026-12-14',end:'2026-12-20',dayIndex:6});
  assert.deepEqual(weekWindow(new Date('2026-12-20T18:30:00Z')),{today:'2026-12-21',start:'2026-12-21',end:'2026-12-27',dayIndex:0});
});
test('official leaf-only coverage excludes editorial, textbook, parent and incompatible exams',()=>{
  assert.deepEqual(topics.map(t=>t.id),['ta-u1-a-sub','ta-u1-b','gs-u4-a','apt-u1-a']);
  assert.deepEqual(coverage(topics),{complete:1,total:4,percent:25});
  assert.deepEqual(officialStudyTopics(nodes,'group_1',{}).map(t=>t.id),['gs-u4-a','gs-u4-g1']);
  assert.equal(coverage([]).percent,null);
});
test('weekly targets balance domains, prioritize unfinished and skip completed',()=>{
  assert.deepEqual(suggestWeeklyTopics(topics),['ta-u1-b','gs-u4-a','apt-u1-a']);
  assert.deepEqual(cleanWeeklySelection(['ta-u1-b','ta-u1-b','unknown','apt-u1-a'],topics),['ta-u1-b','apt-u1-a']);
  assert.deepEqual(cleanWeeklySelection(null,topics),[]);
});
test('readiness withholds result for inadequate sample and counts wrong/blank in denominator',()=>{
  const att={id:'x',title_en:null,title_ta:null,exam_id:'group_4',started_at:'',total_questions:20,correct_count:12};
  assert.equal(readiness([att,att],topics).score,null);
  assert.equal(readiness([att,att,att],topics).score,50);
  assert.equal(readiness([att,att,att],[]).score,null);
});
test('weak evidence requires distinct answered questions; confirmed mappings use exact topic',()=>{
  const items=Array.from({length:5},(_,i)=>({question_id:'q'+i,is_correct:i===0,is_answered:true,syllabus:{subject_id:'indian_polity'}}));
  const mapped=items.map(i=>({question_id:i.question_id,syllabus_node_id:'gs-u4-a'}));
  assert.equal(weakAreas([...items,items[0]],mapped,topics,nodes.map(n=>n.id))[0].accuracy,20);
  assert.equal(weakAreas([...items.slice(0,4),items[0]],mapped,topics,nodes.map(n=>n.id)).length,0);
  assert.equal(weakAreas(items,[],topics,nodes.map(n=>n.id))[0].kind,'subject');
  assert.equal(weakAreas(items.map(i=>({...i,is_answered:false})),mapped,topics,nodes.map(n=>n.id)).length,0);
});
test('practice links preserve exam scope and confirmed default',()=>{
  const url=new URL(topicPracticeHref('ta-u1-a-sub','group_4','Tamil & grammar'),'https://example.test');
  assert.equal(url.searchParams.get('examId'),'group_4');
  assert.equal(url.searchParams.get('nodeId'),'ta-u1-a-sub');
  assert.equal(url.searchParams.get('title'),'Tamil & grammar');
  assert.equal(url.searchParams.has('provisional'),false);
  assert.match(topicPracticeHref('ta-u1-a-sub','group_4','Tamil',true,'wrong'),/provisional=true/);
});
function handler(path, profile, uid='learner-a'){
  const calls=[], writes=[];
  const db={auth:{getUser:async()=>({data:{user:uid?{id:uid}:null}})},from(table){
    const filters=[];
    const q={select(){return q},eq(k,v){filters.push([k,v]);calls.push([table,k,v]);return q},contains(k,v){filters.push([k,v]);return q},order(){return q},limit(){return q},lte(){return q},in(){return q},maybeSingle(){return Promise.resolve({data:{id:'gs-u4-a'},error:null})},upsert(row){writes.push(row);return q},single(){return Promise.resolve({data:table==='profiles'?profile:{id:'gs-u4-a'},error:null})},then(resolve){
      const data=table==='exams'?[{id:'group_4',title_en:'Group IV',title_ta:'IV'}]:table==='syllabus_nodes'?nodes:table==='learner_syllabus_progress'?[]:table==='test_attempts'?[]:[];
      resolve({data,error:null,count:table==='mistake_vault'?3:undefined});
    }};return q;
  }};
  const source=readFileSync('src/app/api/learner/'+path+'/route.ts','utf8');
  const exports={};
  new Function('require','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>name==='@/lib/supabase/server'?{createClient:async()=>db}:name.startsWith('@/')?load('../src/'+name.slice(2)+'.ts'):load(name),exports);
  return {calls,writes,get:exam=>exports.GET({nextUrl:new URL('https://test.local/?'+new URLSearchParams(exam?{examId:exam}:{}))}),post:body=>exports.POST({json:async()=>body})};
}
test('study plan route rejects unauthorized, inactive, admin and invalid exam requests',async()=>{
  assert.equal((await handler('study-plan',{},null).get()).status,401);
  assert.equal((await handler('study-plan',{role:'learner',is_active:false}).get()).status,403);
  assert.equal((await handler('study-plan',{role:'admin',is_active:true}).get()).status,403);
  assert.equal((await handler('study-plan',{role:'learner',is_active:true}).get('missing')).status,400);
});
test('study plan route scopes private reads and returns no-store data',async()=>{
  const h=handler('study-plan',{role:'learner',is_active:true,target_exam_id:'group_4'});
  const res=await h.get();assert.equal(res.status,200);assert.match(res.headers.get('cache-control'),/no-store/);
  const data=await res.json();assert.equal(data.dueCount,3);assert.equal(data.accountId,'learner-a');assert.equal(data.topics.length,4);
  for(const table of ['test_attempts','mistake_vault','learner_syllabus_progress'])assert.ok(h.calls.some(c=>c[0]===table&&c[1]==='user_id'&&c[2]==='learner-a'));
});
test('tracker status update ignores client user ID and preserves absent notes',async()=>{
  const h=handler('tracker',{role:'learner',is_active:true});
  assert.equal((await h.post({syllabus_node_id:'gs-u4-a',status:'invalid'})).status,400);
  assert.equal((await h.post({syllabus_node_id:'gs-u4-a',status:'completed',user_id:'someone-else'})).status,200);
  assert.equal(h.writes.length,1);assert.equal(h.writes[0].user_id,'learner-a');assert.equal('notes' in h.writes[0],false);
  assert.equal((await handler('tracker',{role:'admin',is_active:true}).post({syllabus_node_id:'gs-u4-a',status:'completed'})).status,403);
});
