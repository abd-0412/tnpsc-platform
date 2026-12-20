import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const GAP_FILE = 'Prepared-Bank/1-Social_Science_10_polity_gap_drafts.jsonl';
const STAB_SUMMARY = 'Prepared-Bank/deep-review/syllabus-audit/gs-polity-stabilization-summary.json';

test('GS Phase 2 Polity gap drafts (60) have seeded balanced A/B/C/D options and draft/non-PYQ status', () => {
  const lines = fs.readFileSync(GAP_FILE, 'utf8').split('\n').filter((l) => l.trim());
  assert.equal(lines.length, 60, 'Expected 60 static Polity gap-fill drafts');

  const counts = { A: 0, B: 0, C: 0, D: 0 };
  const stems = new Set();
  const keySeq = [];

  for (const line of lines) {
    const q = JSON.parse(line);
    assert.equal(q.workflow?.status, 'draft', `${q.id} must remain draft`);
    assert.equal(q.previous_year?.is_previous_year, false, `${q.id} must not be marked PYQ`);
    assert.equal(q.syllabus?.subject_id, 'indian_polity');

    const taOpts = q.texts?.ta?.options || [];
    const enOpts = q.texts?.en?.options || [];
    assert.equal(taOpts.length, 4);
    assert.equal(enOpts.length, 4);
    assert.deepEqual(taOpts.map((o) => o.id), ['A', 'B', 'C', 'D']);
    assert.deepEqual(enOpts.map((o) => o.id), ['A', 'B', 'C', 'D']);

    const key = q.answer?.correct_option_id;
    assert.ok(key && key === q.answer?.correct_key);
    counts[key] += 1;
    keySeq.push(key);

    assert.equal(new Set(taOpts.map((o) => o.text.trim().toLowerCase())).size, 4);
    assert.ok(q.texts?.ta?.explanation && q.texts?.en?.explanation);
    assert.ok(q.source?.reference);

    const stem = q.texts.ta.question.trim();
    assert.ok(!stems.has(stem), `Duplicate stem: ${q.id}`);
    stems.add(stem);
  }

  for (const k of ['A', 'B', 'C', 'D']) {
    assert.equal(counts[k], 15, `Expected 15 for option ${k}, got ${counts[k]}`);
  }
  const cycleMatches = keySeq.filter((k, idx) => k === ['A', 'B', 'C', 'D'][idx % 4]).length;
  assert.ok(cycleMatches < 30, `Answer sequence must not be predictable ABCD cycle (${cycleMatches}/60)`);
});

test('Polity stabilization summary records 240 unverified PYQ claims separated and genuine PDF evidence counts', () => {
  const s = JSON.parse(fs.readFileSync(STAB_SUMMARY, 'utf8'));
  assert.equal(s.total_polity_questions, 400);
  assert.equal(s.unverified_pyq_claims_separated, 240);
  assert.equal(s.evidence_matched_pdf_page + s.evidence_needs_manual_source_check, 400);
});
