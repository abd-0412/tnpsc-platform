import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {reviewBank} from '../src/lib/bank-quality.ts';
import {normalizeQuestionRecord} from '../src/lib/question-import.ts';

const read=name=>readFileSync('Prepared-Bank/'+name,'utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line));
const evidence=new Map(read('textbook-review.ndjson').map(row=>[row.id,row]));
const items=readdirSync('Prepared-Bank').filter(n=>n.endsWith('.jsonl')).flatMap(n=>read(n).map(q=>normalizeQuestionRecord(q)));
if(items.length!==evidence.size || items.some(q=>!evidence.has(q.id))) throw new Error('Refresh textbook evidence first');
// Do not infer actual coverage from the subset of nodes found in imported data.
const nodes=new Map();
for(const q of items) for(const [field,id] of Object.entries(q.syllabus)) {
  if(field.endsWith('_id') && id) nodes.set(id,{id,level:field.slice(0,-3)});
}
const {questions}=reviewBank(items,[...nodes.values()]);
const totals={};
const rows=questions.map(row=>{
  const ref=evidence.get(row.id);
  for(const issue of row.issues) totals[issue]=(totals[issue]||0)+1;
  return {...row,...ref};
});
writeFileSync('Prepared-Bank/quality-review.ndjson',rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
console.log({records:rows.length,totals});
