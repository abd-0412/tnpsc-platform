import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
if(!process.argv.includes('--live-confirm')) throw Error('Explicit --live-confirm required for disposable live accounts.');
const url=process.env.NEXT_PUBLIC_SUPABASE_URL, anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const service=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const base=process.env.UX7_BASE_URL || 'http://localhost:3095', users=[], ids=[];
const examOnly=process.argv.includes('--exam-only');
const stamp=randomUUID().slice(0,12);
const check=(result,label)=>{if(result.error)throw Error(label+': '+result.error.message);return result.data};
async function account(role){
  const email='ux7-'+stamp+'-'+role+'@example.com',password='Qa!'+randomUUID();
  const {user}=check(await service.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:'Temporary UX QA'}}),'create '+role);
  users.push(user.id);
  check(await service.from('profiles').upsert({id:user.id,email,role,is_active:true,full_name:'Temporary UX QA',target_exam_id:'group_4'}).select().single(),'profile');
  const cookies=new Map();
  const client=createServerClient(url,anon,{cookies:{getAll:()=>[...cookies].map(([name,value])=>({name,value})),setAll:values=>values.forEach(({name,value})=>cookies.set(name,value))},auth:{persistSession:true}});
  check(await client.auth.signInWithPassword({email,password}),'sign in');
  return {id:user.id,cookies};
}
async function request(actor,path,method='GET',body,expected=200){
  const response=await fetch(base+path,{method,headers:{...(actor?{Cookie:[...actor.cookies].map(([k,v])=>k+'='+v).join('; ')}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,redirect:'manual',signal:AbortSignal.timeout(60000)});
  const raw=await response.text();let data;try{data=JSON.parse(raw)}catch{data=raw}
  assert.equal(response.status,expected,path+' '+(typeof data==='object'?JSON.stringify(data).slice(0,200):''));
  return data;
}
try{
  // Check local production server before creating anything.
  const login=await fetch(base+'/login',{signal:AbortSignal.timeout(15000)});
  assert.equal(login.status,200);
  const learner=await account('learner'), admin=examOnly?null:await account('admin');
  if(!examOnly){
  await request(learner,'/api/admin/questions/verification','GET',undefined,403);
  await request(admin,'/api/learner/tests','GET',undefined,403);
  await request(admin,'/api/admin/questions/verification?limit=1');
  await request(learner,'/api/learner/study-plan?examId=group_4');
  await request(learner,'/api/learner/profile');
  await request(learner,'/learner');
  await request(admin,'/admin');
  console.log('PASS authenticated admin/learner role boundaries, dashboards, study plan, profile');
  const id='ux7-'+stamp+'-draft';ids.push(id);
  const question={id,kind:'direct_mcq',difficulty:'easy',texts:{ta:{question:'QA '+stamp+' 2+2 = ?',options:{A:'4',B:'3',C:'5',D:'6'}},en:{question:'QA '+stamp+' 2+2 = ?',options:{A:'4',B:'3',C:'5',D:'6'}}},answer:{correct_key:'A'},syllabus:{subject_id:'general_tamil',lesson_id:'std-9-i1-l2'},exam_mappings:['group_4'],source:{origin_type:'synthetic_qa',reference:'Disposable QA arithmetic fixture'},workflow:{status:'draft'}};
  const importBody={format:'json',content:JSON.stringify([question]),mappingStrategy:'use_json_metadata'};
  await request(admin,'/api/admin/questions/import','POST',{...importBody,mode:'validate_preview'});
  const pre=check(await service.from('questions').select('id').eq('id',id),'check preview');assert.equal(pre.length,0);
  const imp=await request(admin,'/api/admin/questions/import','POST',{...importBody,mode:'commit'});
  const row=check(await service.from('questions').select('workflow').eq('id',id).maybeSingle(),'check draft');
  assert.equal(row?.workflow?.status,'draft','draft import failed: '+JSON.stringify(imp).slice(0,300));
  await request(admin,'/api/admin/questions/verification','POST',{questionIds:[id],action:'approve'},400);
  console.log('PASS read-only import preview, draft-only commit, approval attestation guard');
  const practice=await request(learner,'/api/learner/practice?nodeId=std-9-i1-l2&limit=10');
  assert.ok(practice.questions.length>0);
  assert.ok(!practice.questions.some(q=>q.id===id));
  const first=practice.questions[0].id;
  await request(learner,'/api/learner/practice','POST',{questionId:first});
  const unseen=await request(learner,'/api/learner/practice?nodeId=std-9-i1-l2&limit=10&smartMode=unseen');
  assert.ok(!unseen.questions.some(q=>q.id===first));
  console.log('PASS learner draft exclusion, practice history and unseen mode');
  }
  const created=await request(learner,'/api/learner/tests','POST',{dynamic_mode:true,syllabus_node_id:'std-9-i1-l2',exam_id:'group_4'});
  const path='/api/learner/tests/'+created.attempt_id;
  const started=await request(learner,path);
  assert.ok(started.items.length>=4);
  assert.ok(started.items.every(i=>!i.question_snapshot.answer));
  if(admin) await request(admin,path,'GET',undefined,404);
  const snapshots=check(await service.from('test_attempt_items').select('question_id,question_snapshot').eq('attempt_id',created.attempt_id),'test snapshots');
  const byId=new Map(snapshots.map(i=>[i.question_id,i.question_snapshot]));
  const correct=String(byId.get(started.items[0].question_id).answer.correct_option_id||byId.get(started.items[0].question_id).answer.correct_key).toUpperCase().replace(/^OPT_/, '');
  const correct2=String(byId.get(started.items[1].question_id).answer.correct_option_id||byId.get(started.items[1].question_id).answer.correct_key).toUpperCase().replace(/^OPT_/, '');
  const wrong=['A','B','C','D'].find(k=>k!==correct2);
  const responses=started.items.map((i,n)=>({question_id:i.question_id,selected_answer:n<3?{option_id:[correct,wrong,'E'][n]}:null,is_marked_for_review:false,time_spent_seconds:3}));
  await request(learner,path,'POST',{...responses[0],elapsed_seconds:3});
  const startedSubmit=Date.now();
  await request(learner,path,'PUT',{responses,total_time_seconds:30});
  console.log('Submission response: '+(Date.now()-startedSubmit)+'ms / '+started.items.length+' questions');
  const final=await request(learner,path);
  assert.equal(final.attempt.status,'completed');assert.equal(final.attempt.correct_count,1);assert.equal(final.attempt.wrong_count,1);assert.equal(final.attempt.unanswered_count,started.items.length-2);
  const mistakes=check(await service.from('mistake_vault').select('question_id').eq('user_id',learner.id),'mistake vault');
  assert.ok(mistakes.some(q=>q.question_id===responses[1].question_id));
  assert.ok(mistakes.some(q=>q.question_id===responses[2].question_id));
  await request(learner,path,'POST',{...responses[0],elapsed_seconds:5},409);
  console.log('PASS live dynamic test, hidden answers, final snapshot, Option E, Mistake Vault, closed-attempt guard');
}finally{
  const failures=[];
  for(const id of ids){
    for(const table of ['question_syllabus_mappings','questions']){
      const result=await service.from(table).delete().eq(table==='questions'?'id':'question_id',id);
      if(result.error) failures.push(table+' '+id+': '+result.error.message);
    }
  }
  for(const id of users){
    const audit=await service.from('audit_logs').delete().eq('user_id',id);
    if(audit.error) failures.push('audit_logs '+id);
    const result=await service.auth.admin.deleteUser(id);
    if(result.error) failures.push('user '+id+': '+result.error.message);
  }
  if(failures.length)throw Error('Fixture cleanup failed: '+failures.join('; '));
  console.log('Cleanup complete: '+users.length+' disposable accounts, '+ids.length+' candidate draft IDs.');
}

