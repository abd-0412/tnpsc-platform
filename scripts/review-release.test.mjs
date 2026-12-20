import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,dirname} from 'node:path';
import ts from 'typescript';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
function load(file,mocks={}){
 const absolute=resolve(file), out={};
 const js=ts.transpileModule(readFileSync(absolute,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','exports',js)(name=>name in mocks?mocks[name]:name.startsWith('.')?load(resolve(dirname(absolute),name+'.ts'),mocks):name.startsWith('@/')?load('src/'+name.slice(2)+'.ts',mocks):require(name),out);
 return out;
}
const {prepareRelease,existingReleaseBlock,releaseToken}=load('src/lib/review-release.ts');
const candidate={record:{id:'q1',kind:'direct_mcq',syllabus:{subject_id:'general_tamil',unit_id:'std-10-i2',lesson_id:'std-10-i2-l1'},exam_mappings:['group_4'],texts:{ta:{question:'கேள்வி?',options:{A:'ஒன்று',B:'இரண்டு'}},en:{question:'Unverified'}},answer:{correct_key:'A'},source:{local_book:'10th Tamil.pdf',pdf_page:35,textbook_iyal:2,evidence:'பாடநூல்'},previous_year:{is_pyq:true},workflow:{status:'published'}},review:{state:'manual_answer_review',fingerprint:'a'.repeat(64),original_key:'B',proposed_key:'A'},blockers:[]};
const explanation='பாடநூல் விளக்கம்';
test('candidate remains draft until explicitly published; English and PYQ claims cleared',()=>{const q=prepareRelease(candidate,explanation);assert.equal(q.workflow.status,'draft');assert.equal(q.texts.en,undefined);assert.equal(q.previous_year.is_pyq,false);assert.equal(q.answer.correct_option_id,'A');assert.equal(q.syllabus.unit_id,'std-10-i2');});
test('held, stale key, mapping mismatch, missing evidence blocked',()=>{for(const change of [c=>c.blockers.push('hold'),c=>c.review.proposed_key='B',c=>c.record.source.textbook_iyal=3,c=>delete c.record.source.pdf_page,c=>c.review.state='insufficient_evidence']){const c=structuredClone(candidate);change(c);assert.throws(()=>prepareRelease(c,explanation));}});
test('protected statuses and missing timestamps blocked; digest stable and content-bound',()=>{for(const s of ['published','verified','rejected'])assert.ok(existingReleaseBlock({is_archived:false,updated_at:'x',workflow:{status:s}}));assert.ok(existingReleaseBlock({is_archived:true,workflow:{status:'draft'}}));assert.equal(existingReleaseBlock({is_archived:false,updated_at:'x',workflow:{status:'draft'}}),null);assert.equal(releaseToken({a:1,b:2}),releaseToken({b:2,a:1}));assert.notEqual(releaseToken({a:1}),releaseToken({a:2}));});
function mockRoute({role='admin',active=true,current=null,race=false}={}){
 const writes=[];const db={auth:{getUser:async()=>({data:{user:{id:'admin'}}})},from(table){let op='read',payload;const filters={};return {select(){return this},eq(k,v){filters[k]=v;return this},in(){return this},is(){return this},insert(v){op='insert';payload=v;return this},update(v){op='update';payload=v;return this},single(){if(table==='profiles')return {data:{role,is_active:active}};return this.maybeSingle()},maybeSingle(){if(op==='read')return {data:current};if(race)return {data:null,error:op==='insert'?{code:'23505'}:null};writes.push({op,payload,filters});return {data:{id:'q1'}}},then(r){return Promise.resolve(table==='exams'?{data:[{id:'group_4'}]}:{data:[{id:'std-10-i2',level:'unit'},{id:'std-10-i2-l1',level:'lesson',parent_id:'std-10-i2'}]}).then(r)}}}};
 const route=load('src/app/api/admin/questions/release/route.ts',{'@/lib/supabase/server':{createClient:async()=>db},'@/lib/audit':{logAuditEvent:async()=>{}}});return {writes,post:async(body)=>{const res=await route.POST({json:async()=>body});return {status:res.status,body:await res.json()}}};
}
const request={candidate,explanation};
test('preview no write, confirmation required, approval publishes, changed content refused',async()=>{const r=mockRoute();const p=await r.post({...request,mode:'preview'});assert.equal(p.status,200);assert.equal(r.writes.length,0);assert.equal((await r.post({...request,mode:'approve',token:p.body.token})).status,409);assert.equal((await r.post({...request,explanation:'மாற்றிய விளக்கம்',mode:'approve',token:p.body.token,attest:true})).status,409);assert.equal((await r.post({...request,mode:'approve',token:p.body.token,attest:true})).status,200);assert.equal(r.writes[0].payload.workflow.status,'published');});
test('inactive/learner, published and race cannot write',async()=>{for(const opt of [{role:'learner'},{active:false},{current:{is_archived:false,updated_at:'x',workflow:{status:'published'}}}]){const r=mockRoute(opt);assert.ok((await r.post({...request,mode:'preview'})).status>=400);assert.equal(r.writes.length,0);}const r=mockRoute({race:true});const p=await r.post({...request,mode:'preview'});assert.equal((await r.post({...request,mode:'approve',token:p.body.token,attest:true})).status,409);assert.equal(r.writes.length,0);});
test('existing unpublished record uses timestamp and status compare-and-set',async()=>{const r=mockRoute({current:{id:'q1',is_archived:false,deleted_at:null,updated_at:'timestamp',version:3,workflow:{status:'under_revision'}}});const p=await r.post({...request,mode:'preview'});assert.equal(p.status,200);assert.equal((await r.post({...request,mode:'approve',token:p.body.token,attest:true})).status,200);assert.equal(r.writes[0].filters.updated_at,'timestamp');assert.equal(r.writes[0].filters['workflow->>status'],'under_revision');assert.equal(r.writes[0].payload.version,4);});

// Optional offline packet check; generated textbook-derived data is not committed.
import {existsSync} from 'node:fs';
const packetPath='Prepared-Bank/deep-review/review-release/approval-candidates.json';
if(existsSync(packetPath)) test('generated packet has unique IDs, all ready candidates pass structural validation, and held cannot release',()=>{
 const packet=JSON.parse(readFileSync(packetPath,'utf8'));const errors=[];
 assert.equal(new Set(packet.candidates.map(c=>c.record.id)).size,packet.candidates.length);
 for(const c of packet.candidates){if(c.blockers.length){assert.throws(()=>prepareRelease(c,explanation));continue;}
 try{prepareRelease(c,c.record.texts.ta.explanation||explanation);}catch(e){errors.push([c.record.id,e.message]);}}
 assert.deepEqual(errors,[]);
});

if(existsSync(packetPath)&&existsSync('Prepared-Bank/deep-review/high-risk/correction-review.json')) test('high-risk decisions supersede old proposals, preserve every held ID, and repair duplicate choices',()=>{
 const priority=JSON.parse(readFileSync('Prepared-Bank/deep-review/high-risk/correction-review.json','utf8'));const merged=JSON.parse(readFileSync(packetPath,'utf8'));
 assert.equal(priority.candidates.length,56);const byId=new Map(merged.candidates.map(c=>[c.record.id,c]));
 for(const c of priority.candidates){const actual=byId.get(c.record.id);assert.ok(actual);assert.equal(actual.review.proposed_key,c.review.proposed_key);for(const b of c.blockers){if(actual.record.source?.mapping_review&&(b.startsWith('Textbook mapping: ')||b==='Textbook iyal differs from bank mapping'||b==='Iyal/unit mapping requires correction'))continue;assert.ok(actual.blockers.includes(b));}if(!c.blockers.length){const options=Object.values(c.record.texts.ta.options);assert.equal(new Set(options).size,options.length);}}
 const sparrow=byId.get('6th-t1-u2-038');assert.match(sparrow.record.texts.ta.question,/10 முதல் 13 ஆண்டுகள்/);assert.doesNotMatch(sparrow.record.texts.ta.question,/10 முதல் 14 ஆண்டுகள்/);
 const venpa=byId.get('10th-u8-q126');assert.equal(venpa.review.proposed_key,'A');assert.equal(venpa.record.syllabus.unit_id,'std-10-i7');assert.equal(venpa.record.syllabus.lesson_id,null);assert.equal(venpa.blockers.length,0);
 assert.ok(byId.get('11th_tamil_u5_q146-v-2d68f48aec28ae7cafdc').blockers.length);
});

if(existsSync(packetPath)&&existsSync('Prepared-Bank/deep-review/review-release/source-mapping-corrections.json')) test('source-based unit patches never invent lesson assignments or remove unrelated holds',()=>{
 const packet=JSON.parse(readFileSync(packetPath,'utf8'));const patches=JSON.parse(readFileSync('Prepared-Bank/deep-review/review-release/source-mapping-corrections.json','utf8'));const byId=new Map(packet.candidates.map(c=>[c.record.id,c]));
 assert.equal(new Set(patches.map(p=>p.id)).size,patches.length);
 for(const p of patches){const c=byId.get(p.id);assert.equal(c.record.syllabus.unit_id,p.new_unit_id);assert.equal(c.record.syllabus.lesson_id,null);assert.equal(c.record.workflow.status,'draft');assert.deepEqual(c.blockers,p.remaining_blockers);assert.ok(c.record.source.mapping_review);}
});
