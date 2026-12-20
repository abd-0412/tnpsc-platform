import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const DRAFT_FILE = 'Prepared-Bank/1-Tamil_Phase3_Gap_Fill_Drafts.jsonl';
const PACKET_FILE = 'Prepared-Bank/deep-review/review-release/phase4-tamil-gap-release-packet.json';

test('Phase 3/4 gap drafts have balanced A/B/C/D answer distribution and synchronized bilingual options', () => {
  const lines = fs.readFileSync(DRAFT_FILE, 'utf8').split('\n').filter((l) => l.trim());
  assert.equal(lines.length, 200, 'Expected 200 gap-fill draft questions');

  const counts = { A: 0, B: 0, C: 0, D: 0 };
  const stems = new Set();
  const keySeq = [];

  for (const line of lines) {
    const q = JSON.parse(line);
    assert.equal(q.workflow?.status, 'draft', `${q.id} must remain draft`);
    assert.equal(q.previous_year?.is_previous_year, false, `${q.id} must not be marked PYQ`);

    const taOpts = q.texts?.ta?.options || [];
    const enOpts = q.texts?.en?.options || [];
    assert.equal(taOpts.length, 4, `${q.id} must have 4 Tamil options`);
    assert.equal(enOpts.length, 4, `${q.id} must have 4 English options`);
    assert.deepEqual(
      taOpts.map((o) => o.id),
      ['A', 'B', 'C', 'D'],
      `${q.id} Tamil option IDs must be A,B,C,D`
    );
    assert.deepEqual(
      enOpts.map((o) => o.id),
      ['A', 'B', 'C', 'D'],
      `${q.id} English option IDs must be A,B,C,D`
    );

    const key = q.answer?.correct_option_id;
    assert.ok(key && key === q.answer?.correct_key, `${q.id} answer keys must match`);
    assert.ok(['A', 'B', 'C', 'D'].includes(key), `${q.id} key must be A/B/C/D`);
    counts[key] += 1;
    keySeq.push(key);

    const taTexts = taOpts.map((o) => o.text.trim().toLowerCase());
    assert.equal(new Set(taTexts).size, 4, `${q.id} Tamil options must be distinct`);
    assert.ok(q.texts?.ta?.explanation && q.texts?.en?.explanation, `${q.id} must have bilingual explanations`);

    const stem = q.texts.ta.question.trim();
    assert.ok(!stems.has(stem), `Duplicate stem detected: ${q.id}`);
    stems.add(stem);

    if (q.kind === 'passage_based') {
      assert.equal(q.source?.origin_type, 'original_practice_passage', `${q.id} must be tagged original_practice_passage`);
      assert.ok((q.question_data?.passage?.text_ta || '').length >= 80, `${q.id} must include passage text`);
    }
  }

  for (const k of ['A', 'B', 'C', 'D']) {
    assert.equal(counts[k], 50, `Expected 50 questions for option ${k}, got ${counts[k]}`);
  }

  // Ensure answer positions are not a predictable repeating A,B,C,D cycle
  const cycleMatches = keySeq.filter((k, idx) => k === ['A', 'B', 'C', 'D'][idx % 4]).length;
  assert.ok(cycleMatches < 100, `Expected non-predictable answer sequence, got ${cycleMatches}/200 ABCD cycle matches`);
});

test('Controlled release packet separates ready (196) and held (4) questions cleanly', () => {
  const packet = JSON.parse(fs.readFileSync(PACKET_FILE, 'utf8'));
  assert.equal(packet.total_reviewed, 200);
  assert.equal(packet.ready_count, 196);
  assert.equal(packet.held_count, 4);
  const heldSet = new Set(packet.held_items.map((h) => h.id));
  for (const rid of packet.ready_ids) {
    assert.ok(!heldSet.has(rid), `Held question ${rid} must not be in ready_ids`);
  }
});
