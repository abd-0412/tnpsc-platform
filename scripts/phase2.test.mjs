import test from 'node:test';
import assert from 'node:assert/strict';
import {difficultySignals,answerIssues,reviewBank} from '../src/lib/bank-quality.ts';
const nodes=[{id:'u',level:'unit'},{id:'l',level:'lesson',parent_id:'u'},{id:'empty',level:'lesson',parent_id:'u'}];
const q={id:'one',texts:{ta:{question:'Prompt',options:{A:'First',B:'Second'},explanation:'Reasoning with textbook evidence.'}},
  source:{book:'Tamil',page:5,evidence:'Passage'},answer:{correct_option_id:'A'},workflow:{status:'published'},
  syllabus:{unit_id:'u',lesson_id:'l'},exam_mappings:['group_4']};
test('rolls up once per node and keeps gaps, drafts and exam filters separate',()=>{
  const bank=[q,{...q,id:'two',workflow:{status:'draft'}},{...q,is_archived:true},{...q,deleted_at:'today'},
    {...q,workflow:{status:'rejected'}}];
  const {coverage,questions}=reviewBank(bank,nodes,'group_4');
  assert.deepEqual(coverage.map(n=>[n.published,n.pending]),[[1,1],[1,1],[0,0]]);
  assert.equal(questions.length,2);
  assert.equal(reviewBank(bank,nodes,'group_1').questions.length,0);
});
test('translation mismatch, missing choice and conflicting keys block validation',()=>{
  assert.deepEqual(answerIssues(q),[]);
  assert.ok(answerIssues({...q,answer:{correct_option_id:'E'}}).length);
  assert.ok(answerIssues({...q,answer:{correct_option_id:'A',correct_key:'B'}}).length);
  assert.ok(answerIssues({...q,texts:{...q.texts,en:{question:'translated',options:{A:'x',C:'y'}}}}).length);
});
test('duplicate check follows answer text across reordered options',()=>{
  const other={...q,id:'other',texts:{ta:{...q.texts.ta,options:{A:'Second',B:'First'}}}};
  assert.ok(reviewBank([q,other],nodes).questions.every(r=>r.issues.includes('Possible answer conflict')));
  other.answer={correct_option_id:'B'};
  assert.ok(reviewBank([q,other],nodes).questions.every(r=>r.issues.includes('Possible duplicate')));
});
test('checks official citation metadata and flags unconfigured topics',()=>{
  const item={...q,previous_year:{is_pyq:true,exam_name:'Group IV',year:2024,question_number:4,official_url:'https://tnpsc.gov.in.example.org/x'},
    syllabus:{...q.syllabus,topic_id:'missing'}};
  const issues=reviewBank([item],nodes).questions[0].issues;
  assert.ok(issues.includes('Incomplete PYQ citation'));
  assert.ok(issues.includes('Unknown topic'));
  item.previous_year.official_url='https://www.tnpsc.gov.in/paper.pdf';
  assert.deepEqual(reviewBank([item],nodes).questions[0].issues,['Unknown topic']);
});

test('difficulty ignores small cohorts and uses first-answer aggregates',()=>{
  const sample={question_id:'x',samples:20,correct:16};
  assert.equal(difficultySignals([{...sample,samples:19}]).size,0);
  assert.equal(difficultySignals([sample]).get('x'),'16/20 first attempts correct (easy)');
});

test('detects reordered bilingual answers even if both languages have the same IDs',()=>{
  const english={question:'Year?', options:{A:'2011',B:'2015'}};
  const item={...q,texts:{ta:{...english,options:{A:'2015',B:'2011'}},en:english}};
  assert.ok(answerIssues(item).includes('Bilingual option order mismatch'));
  const other={...item,id:'other',texts:{ta:english,en:english},answer:{correct_option_id:'B'}};
  assert.ok(reviewBank([item,other],nodes).questions.every(r=>r.issues.includes('Possible answer conflict')));
});
