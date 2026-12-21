import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateGSBatchItem, normalizeAndBalanceGSBatch } from '../src/lib/gs-pipeline.ts';

function sampleItem(id, overrides = {}) {
  return {
    id,
    difficulty: 'medium',
    exam_profile: 'combined_all_groups',
    syllabus: {
      subject_id: 'history',
      unit_id: 'exam-gs-u3-history',
      topic_id: 'gs-u3-ancient-medieval',
    },
    texts: {
      ta: {
        question: `சோதனை வரலாற்று வினா ${id}`,
        options: ['சரியான விடை', 'தவறு 1', 'தவறு 2', 'தவறு 3'],
        explanation: 'விளக்கம்',
      },
      en: {
        question: `Sample history question ${id}`,
        options: ['Correct answer', 'Wrong 1', 'Wrong 2', 'Wrong 3'],
        explanation: 'Explanation',
      },
    },
    correct_index: 0,
    source: { book_name: '11th History.pdf', page_number: 12 },
    ...overrides,
  };
}

test('GS pipeline rejects missing bilingual text, missing source page, Group 1 topic in Group 4, and unverified PYQs', () => {
  assert.ok(validateGSBatchItem(sampleItem('x1', { source: {} })).length > 0);
  assert.ok(
    validateGSBatchItem(
      sampleItem('x2', {
        exam_profile: 'sslc_group4',
        syllabus: {
          subject_id: 'history',
          unit_id: 'exam-gs-u3-history',
          topic_id: 'gs-u3-gr1-symbols-sports-books',
        },
      })
    ).length > 0
  );
  assert.ok(
    validateGSBatchItem(
      sampleItem('x3', { previous_year: { is_previous_year: true, pyq_verification_status: 'unverified_claim' } })
    ).length > 0
  );
});

test('GS pipeline balances A/B/C/D with seeded shuffle, enforces draft status, and deduplicates stems', () => {
  const items = Array.from({ length: 16 }, (_, i) => sampleItem(`gs_test_${i + 1}`));
  // Add a duplicate stem
  items.push(sampleItem('gs_dup', { texts: items[0].texts }));

  const { normalized, rejected } = normalizeAndBalanceGSBatch(items, {
    existingStems: new Set(),
    seed: 20261222,
  });

  assert.equal(normalized.length, 16);
  assert.equal(rejected.length, 1);
  assert.ok(rejected[0].reasons.some((r) => r.includes('Duplicate')));

  const counts = { A: 0, B: 0, C: 0, D: 0 };
  for (const q of normalized) {
    assert.equal(q.workflow.status, 'draft');
    assert.equal(q.previous_year.is_previous_year, false);
    const k = q.answer.correct_key;
    counts[k] += 1;
    const taCorrect = q.texts.ta.options.find((o) => o.id === k)?.text;
    const enCorrect = q.texts.en.options.find((o) => o.id === k)?.text;
    assert.equal(taCorrect, 'சரியான விடை');
    assert.equal(enCorrect, 'Correct answer');
  }
  assert.deepEqual(counts, { A: 4, B: 4, C: 4, D: 4 });
});

test('GS controlled release packets separate passage-supported ready drafts from held drafts', () => {
  const summaryPath = 'Prepared-Bank/deep-review/syllabus-audit/gs-quality-audit-summary.json';
  const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  assert.ok(summary.audited_new_gs_drafts >= 1200);
  assert.equal(summary.db_version_verified_count, summary.audited_new_gs_drafts);
  assert.deepEqual(summary.db_version_mismatches, []);
  assert.equal(summary.manual_factual_verification_status, 'pending');

  for (const [subj, stats] of Object.entries(summary.subjects)) {
    assert.equal(stats.release_ready + stats.held_for_review, stats.total, `Mismatch for ${subj}`);
    const readyPath = `Prepared-Bank/deep-review/gs-release-packets/${subj}_release_ready.jsonl`;
    const heldPath = `Prepared-Bank/deep-review/gs-release-packets/${subj}_held_for_review.jsonl`;
    const readyRows = fs.readFileSync(readyPath, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
    const heldRows = fs.readFileSync(heldPath, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
    assert.equal(readyRows.length, stats.release_ready);
    assert.equal(heldRows.length, stats.held_for_review);

    for (const q of readyRows) {
      assert.equal(q.workflow?.status, 'draft');
      assert.equal(q.release_tier, 'release_ready');
      assert.equal(q.audit?.evidence_status, 'passage_supported');
      assert.equal(q.audit?.automated_evidence_only, true);
      assert.equal(q.audit?.manual_factual_verification, 'pending');
      assert.equal(q.version, q.audit?.db_version);
      assert.equal(q.audit?.flags?.length, 0);
    }
    for (const q of heldRows) {
      assert.equal(q.workflow?.status, 'draft');
      assert.equal(q.release_tier, 'held_for_review');
      assert.equal(q.audit?.manual_factual_verification, 'pending');
      assert.equal(q.version, q.audit?.db_version);
      assert.ok((q.audit?.flags?.length || 0) > 0);
    }
  }
});
