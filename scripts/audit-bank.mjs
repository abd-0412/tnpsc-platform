import { mkdirSync, writeFileSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { importId, integrityErrors, normalizeQuestionRecord } from '../src/lib/question-import.ts';

import { QuestionSchema } from '../src/lib/schemas/question.ts';

const prepare = process.argv.includes('--prepare');
const planned = new Map();
const root = process.argv.includes('--prepared') ? 'Prepared-Bank' : 'Question Bank';
const files = readdirSync(root, {recursive: true}).filter(f => f.endsWith('.jsonl')).sort();
const ids = new Map();
const errors = [];
let records = 0;
for (const path of files) {
  const lines = readFileSync(join(root, path), 'utf8').split(/\r?\n/);
  for (const [i, line] of lines.entries()) {
    const text = line.trim();
    if (!text || /^(#|\/\/|\/\*)/.test(text)) continue;
    const location = path + ':' + (i + 1);
    try {
      const raw = JSON.parse(text);
      const id = importId(raw);
      const q = normalizeQuestionRecord(raw);
      const issues = integrityErrors(q);
      const parsed = QuestionSchema.safeParse({...q, id, workflow: {status:'draft'}, version:1});
      if (!parsed.success) issues.push(...parsed.error.issues.map(i => i.path.join('.') + ': ' + i.message));
      if (issues.length) errors.push({location, id, issues});
      const signature = JSON.stringify([q.texts.ta.question, q.texts.ta.options,
        q.texts.en?.question, q.texts.en?.options, raw.question_data, raw.media]);
      if (!ids.has(id)) ids.set(id, new Map());
      const variants = ids.get(id);
      if (!variants.has(signature)) variants.set(signature, new Map());
      const keys = variants.get(signature);
      const key = q.answer.correct_option_id ?? JSON.stringify(q.answer);
      if (!keys.has(key)) keys.set(key, []);
      keys.get(key).push(location);
      if (prepare && keys.get(key).length === 1) {
        // Standard-wise files precede master packs. Preserve their IDs and separate variants.
        const nextId = variants.size === 1 ? id : id + '-v-' + importId({texts:signature}).slice(-20);
        if (planned.has(nextId)) throw new Error('Generated ID collision ' + nextId);
        planned.set(nextId, {path, raw, locations: keys.get(key)});
      }
      records++;
    } catch (error) {
      errors.push({location, error: error.message});
    }
  }
}
const repeated = [];
let conflictingKeys = 0;
let variantIds = 0;
for (const [id, variants] of ids) {
  if (variants.size > 1) variantIds++;
  const groups = [...variants.values()];
  if (groups.some(keys => keys.size > 1)) conflictingKeys++;
  const count = groups.flatMap(keys => [...keys.values()].flat()).length;
  if (count > 1) repeated.push({id, variants: groups.map(keys => Object.fromEntries(keys))});
}
const summary = {files: files.length, records, distinctIds: ids.size, repeatedIds: repeated.length,
  variantIds, identicalContentWithDifferentKeys: conflictingKeys, invalidRows: errors.length};
console.log(JSON.stringify(process.argv.includes('--details') ? {summary, errors, repeated} : summary, null, 2));
if (errors.length || conflictingKeys || (!prepare && variantIds)) process.exitCode = 1;
else if (prepare) {
  const dest = 'Prepared-Bank';
  mkdirSync(dest, {recursive:true});
  const manifest = [];
  const batches = new Map();
  for (const [id, {path, raw, locations}] of planned) {
    if (!batches.has(path)) batches.set(path, []);
    batches.get(path).push(JSON.stringify({...raw, id, workflow:{status:'draft', verification_status:'pending'}}));
    manifest.push({id, originalId:raw.id, locations});
  }
  for (const [path, rows] of batches) {
    const name = path.replaceAll('\\','_').replaceAll('/','_');
    for (let start = 0; start < rows.length; start += 300) {
      writeFileSync(join(dest, (start / 300 + 1) + '-' + name), rows.slice(start,start+300).join('\n') + '\n');
    }
  }
  writeFileSync(join(dest,'manifest.json'), JSON.stringify(manifest,null,2));
  console.log('Prepared', planned.size, 'distinct ID/content combinations in', dest);
}
