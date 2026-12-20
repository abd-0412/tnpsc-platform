import ts from 'typescript';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const load = createRequire(import.meta.url);
// Run the real handlers against isolated data. Never load .env.local or connect to Supabase.
function handler(path, role, active = true, race = false) {
  const saved = [];
  const db = {
    auth: {getUser: async () => ({data:{user:{id:'fixture'}}})},
    from(table) {
      return {
        select(){return this},
        eq(){return table === 'exams' ? {data:[{id:'group_4'}]} : this},
        order(){return this},
        range(){return {data:[]}},
        single(){return {data:{role, is_active:active}}},
        in(_, ids){return {data:ids.filter(id=>id==='old').map(id=>({id}))}},
        insert(rows){
          assert.equal(table,'questions');
          if (race) return {error:{code:'23505'}};
          saved.push(...rows);
          return {};
        },
        upsert(row, options){
          assert.equal(table,'practice_seen');
          assert.equal(options.ignoreDuplicates,true);
          saved.push(row);
          return {};
        },
      };
    }
  };
  const source = readFileSync('src/app/api/'+path+'/route.ts','utf8');
  const {outputText} = ts.transpileModule(source,{compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022
  }});
  const routes = {};
  const resolve = name => {
    if(name === '@/lib/supabase/server') return {createClient:async()=>db};
    if(name === '@/lib/audit') return {logAuditEvent:async()=>{},logBulkAuditEvents:async()=>{}};
    if(name === '@/lib/syllabus-discovery') return {};
    return name.startsWith('@/') ? load('../src/'+name.slice(2)+'.ts') : load(name);
  };
  new Function('require','exports',outputText)(resolve,routes);
  return {saved, post: body=>routes.POST({json:async()=>body})};
}

const admin = 'admin/questions/import';
const learner = 'learner/practice';
const batch = {
  format:'json',
  content:JSON.stringify(['same','same','old','fresh'].map(id=>({
    id, kind:'direct_mcq', texts:{ta:{question:'Sample',options:{A:'One',B:'Two'}}},
    answer:{correct_key:'B'}, workflow:{status:'published'}
  })))
};
test('preview is read-only and commit skips both repeated rows and the existing ID',async()=>{
  const {post,saved}=handler(admin,'admin');
  const preview=await (await post(batch)).json();
  assert.equal(preview.summary.validCount,1);
  assert.equal(preview.summary.invalidCount,3);
  assert.equal(saved.length,0);
  const result=await (await post({...batch,mode:'commit'})).json();
  assert.equal(result.summary.importedCount,1);
  assert.deepEqual(saved.map(q=>q.id),['fresh']);
  assert.equal(saved[0].workflow.status,'draft');
  assert.equal(saved[0].workflow.verification_status,'pending');
});
test('a concurrent duplicate returns conflict without overwriting',async()=>{
  const {post,saved}=handler(admin,'admin',true,true);
  assert.equal((await post({...batch,mode:'commit'})).status,409);
  assert.equal(saved.length,0);
});
test('inactive and wrong-role accounts cannot import or record practice',async()=>{
  for(const [route,role,active] of [[admin,'learner',true],[admin,'admin',false],
    [learner,'admin',true],[learner,'learner',false]]) {
    const {post,saved}=handler(route,role,active);
    assert.equal((await post({})).status,403);
    assert.equal(saved.length,0);
  }
});
test('practice history uses the signed-in account and rejects empty IDs',async()=>{
  const {post,saved}=handler(learner,'learner');
  assert.equal((await post({questionId:' '})).status,400);
  assert.equal((await post({questionId:'fresh',user_id:'other'})).status,200);
  assert.deepEqual(saved,[{user_id:'fixture',question_id:'fresh'}]);
});
