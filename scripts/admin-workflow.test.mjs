import test from 'node:test';
import assert from 'node:assert/strict';
import {planImportBatches} from '../src/lib/import-batches.ts';
import {collectMatchingIds, normalizeQuestionIds, searchQuestionFilter} from '../src/lib/admin-workflow.ts';

test('large files split into ordered batches with stable IDs and no loss', () => {
  const rows = Array.from({length: 501}, (_,i)=>({id:'q'+i,question:'தமிழ்'}));
  const batches = planImportBatches(JSON.stringify(rows),'json');
  assert.deepEqual(batches.map(b=>b.records),[250,250,1]);
  assert.deepEqual(batches.flatMap(b=>b.content.split('\n').map(JSON.parse)),rows);
});
test('large imports reject cross-batch duplicate or missing IDs', () => {
  assert.throws(()=>planImportBatches(JSON.stringify([{id:'x'},{id:'y'},{id:'x'}]),'json',2),/Duplicate/);
  assert.throws(()=>planImportBatches(JSON.stringify([{id:'x'},{question:'missing'}]),'json',1),/explicit/);
});
test('UTF-8 payload sizes respected; oversized CSV rejected', () => {
  const rows = [{id:'x',text:'தமிழ்'.repeat(5)},{id:'y',text:'தமிழ்'.repeat(5)}];
  const batches=planImportBatches(JSON.stringify(rows),'json',250,120);
  assert.equal(batches.length,2);
  assert.ok(batches.every(b=>Buffer.byteLength(b.content)<=120));
  assert.throws(()=>planImportBatches('a'.repeat(121),'csv',250,120),/Large CSV/);
});
test('global selection detects limit beyond first page and respects exclusions', async () => {
  const all = Array.from({length: 1300}, (_,i)=>({id:String(i)}));
  const fetch = async (a,b)=>({data:all.slice(a,b+1),error:null});
  assert.equal((await collectMatchingIds(fetch,[],200)).length,201);
  const result=await collectMatchingIds(fetch,all.slice(0,1150).map(r=>r.id));
  assert.equal(result.length,150);
  assert.equal(result[0],'1150');
  await assert.rejects(collectMatchingIds(async()=>({data:null,error:{message:'read failed'}}),[]),/read failed/);
});
test('explicit IDs deduplicated and search expression stays quoted',()=>{
  assert.deepEqual(normalizeQuestionIds(['x',' x ',null,42,'','y']),['x','y']);
  assert.ok(searchQuestionFilter('foo,bar').includes('ilike."%foo,bar%"'));
});
test('bank display and bulk matching share class and exact lesson constraints', async()=>{
  const {applyQuestionBankFilters} = await import('../src/lib/admin-workflow.ts');
  const calls=[];
  const query={eq(...v){calls.push(['eq',...v]);return this},is(...v){calls.push(['is',...v]);return this},neq(...v){calls.push(['neq',...v]);return this},or(...v){calls.push(['or',...v]);return this}};
  applyQuestionBankFilters(query,{tab:'active',subject:'sub-tamil',class:'std-9',term:'all',unit:'all',lesson:'all'});
  assert.ok(calls.some(c=>c[1]==='syllabus->>subject_id' && c[2]==='general_tamil'));
  assert.ok(calls.some(c=>c[1]==='syllabus->>class' && c[2]==='9'));
  assert.ok(calls.some(c=>c[1]==='syllabus->>lesson_scope.eq.all'));
  assert.ok(!calls.some(c=>String(c[1]).includes('lesson_scope.eq.all,')));
});
