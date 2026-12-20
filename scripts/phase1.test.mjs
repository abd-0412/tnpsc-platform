import test from 'node:test';
import assert from 'node:assert/strict';
import { importId, integrityErrors, normalizeQuestionRecord } from '../src/lib/question-import.ts';

const texts = {ta: {blocks: [{content: 'Question'}], options: {A:'One', B:'Two'}}};
const question = () => normalizeQuestionRecord({texts, answer: {correct_key:'A'}});
test('legacy blocks and keyed options normalize consistently', () => {
  const q = question();
  assert.equal(q.texts.ta.question, 'Question');
  assert.equal(q.answer.correct_option_id, 'A');
  assert.deepEqual(integrityErrors(q), []);
});
test('retry IDs are stable and supplied IDs are trimmed', () => {
  assert.equal(importId({texts}), importId({texts: structuredClone(texts)}));
  assert.equal(importId({id:' q1 '}), 'q1');
  assert.throws(() => importId({id:42}));
});
test('invalid, missing and contradictory keys fail', () => {
  for (const answer of [{}, {correct_option_id:'C'}, {correct_option_id:'A', correct_key:'B'}, {match_pairs:{}}])
    assert.ok(integrityErrors({...question(), answer}).length);
});
test('option collisions and translation mismatches fail', () => {
  const q = question();
  q.texts.en = structuredClone(q.texts.ta);
  q.texts.en.options[1].id = 'C';
  assert.ok(integrityErrors(q).length);
  q.texts.en.options[1].id = 'A';
  assert.ok(integrityErrors(q).length);
});

test('legacy option arrays, kinds and levels are converted without losing labels', () => {
  const q = normalizeQuestionRecord({kind:'single_choice', level:'standard',
    texts:{ta:{question:'Q', options:['First','Second']}}, answer:{correct_key:'B'}});
  assert.equal(q.level, 'prelims');
  assert.equal(q.kind, 'direct_mcq');
  assert.equal(q.question_data.original_level, 'standard');
  assert.deepEqual(q.texts.ta.options[1], {id:'B', text:'Second'});
  assert.deepEqual(integrityErrors(q), []);
});

test('practice pool excludes history before limiting and isolates learners', async () => {
  // Exercise the SELECT from the migration locally. PostgreSQL grants/RLS require Supabase.
  const {DatabaseSync} = await import('node:sqlite');
  const {readFileSync} = await import('node:fs');
  const sql = readFileSync(new URL('../supabase/migrations/006_practice_history.sql', import.meta.url),'utf8');
  const select = sql.slice(sql.indexOf('select q.id'), sql.indexOf(';', sql.indexOf('select q.id')))
    .replaceAll('public.', '').replaceAll('auth.uid()', 'learner_id()');
  const db = new DatabaseSync(':memory:');
  db.function('learner_id', () => 'one');
  db.exec(`
    create table questions(id integer, kind, level, difficulty, syllabus, texts, answer,
        question_data, source, previous_year, tags, is_archived, workflow);
    create table test_attempt_items(user_id, question_id, is_answered);
    create table practice_seen(user_id, question_id);
    create table mistake_vault(user_id, question_id, is_resolved);
    with recursive series(n) as (select 1 union all select n+1 from series where n<1250)
      insert into questions(id, is_archived, workflow) select n, 0, '{"status":"published"}' from series;
    insert into test_attempt_items select 'one', id, 1 from questions where id <= 1100;
    insert into practice_seen values ('one',1101), ('two',1102);
    insert into test_attempt_items values ('one',1103,0);
    insert into mistake_vault select 'one', id, 0 from questions where id <= 175;
    insert into mistake_vault values ('one', 1102, 1);
    update questions set is_archived=1 where id=1250;
    update questions set workflow='{"status":"draft"}' where id=1249;
    create view pool as ${select};`);
  const rows = db.prepare('select id, is_in_vault from pool where unseen order by shuffle_key limit 200').all();
  assert.equal(rows.length, 147);
  assert.ok(rows.every(q => q.id >= 1102 && q.id <= 1248));
  assert.equal(rows.find(q => q.id === 1102).is_in_vault, 1);
  assert.equal(db.prepare('select count(*) as n from pool where unresolved').get().n, 175);
  db.close();
});

