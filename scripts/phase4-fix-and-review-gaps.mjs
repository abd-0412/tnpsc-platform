/**
 * Phase 4 Stabilization:
 * 1. Audits all 200 Phase 3 draft questions for duplicates, option collisions,
 *    ambiguous phrasing, and passage consistency.
 * 2. Redistributes correct answer positions evenly across A, B, C, D (50 each)
 *    while keeping Tamil and English option arrays synchronized.
 * 3. Tags original practice passages clearly (origin_type: 'original_practice_passage').
 * 4. Updates Prepared-Bank/1-Tamil_Phase3_Gap_Fill_Drafts.jsonl and live DB draft rows
 *    (strictly workflow.status = 'draft' only).
 * 5. Writes Controlled Release Packet: Prepared-Bank/deep-review/review-release/phase4-tamil-gap-release-packet.json
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { Client } = require('pg');

function loadEnv() {
  const env = {};
  for (const line of fs.readFileSync('.env.local', 'utf8').split('\n')) {
    const t = line.trim();
    if (t && !t.startsWith('#') && t.includes('=')) {
      const i = t.indexOf('=');
      env[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^['"]|['"]$/g, '');
    }
  }
  return env;
}

const KEYS = ['A', 'B', 'C', 'D'];

// Deterministic rotation so A, B, C, D each get exactly 50 of 200 questions
function redistributeOptions(q, targetIndex) {
  const taOpts = [...(q.texts?.ta?.options || [])];
  const enOpts = [...(q.texts?.en?.options || [])];
  const currKey = q.answer?.correct_option_id || q.answer?.correct_key || 'A';
  const currIdx = taOpts.findIndex((o) => o.id === currKey);
  if (currIdx === -1 || taOpts.length !== 4 || enOpts.length !== 4) {
    return { ok: false, reason: 'Invalid 4-option structure' };
  }

  // Build deterministic permutation moving currIdx -> targetIndex and rotating others
  const perm = [0, 1, 2, 3];
  // Swap currIdx with targetIndex
  [perm[currIdx], perm[targetIndex]] = [perm[targetIndex], perm[currIdx]];
  // Also rotate the remaining 3 positions deterministically based on q.id hash
  const rot = q.id.charCodeAt(q.id.length - 1) % 2;
  if (rot === 1) {
    const others = [0, 1, 2, 3].filter((i) => i !== targetIndex);
    [perm[others[0]], perm[others[1]]] = [perm[others[1]], perm[others[0]]];
  }

  const newTa = perm.map((srcIdx, newIdx) => ({ id: KEYS[newIdx], text: taOpts[srcIdx].text }));
  const newEn = perm.map((srcIdx, newIdx) => ({ id: KEYS[newIdx], text: enOpts[srcIdx].text }));
  const newKey = KEYS[targetIndex];

  q.texts.ta.options = newTa;
  q.texts.en.options = newEn;
  q.answer = {
    correct_option_id: newKey,
    correct_key: newKey,
    accepted_keys: [newKey],
  };

  return { ok: true, newKey };
}

function reviewQuestion(q) {
  const reasons = [];
  const taOpts = (q.texts?.ta?.options || []).map((o) => String(o.text || '').trim());
  const enOpts = (q.texts?.en?.options || []).map((o) => String(o.text || '').trim());

  if (taOpts.length !== 4 || enOpts.length !== 4) {
    reasons.push('Option count != 4');
  }
  if (new Set(taOpts.map((s) => s.toLowerCase())).size !== 4) {
    reasons.push('Duplicate Tamil option text');
  }
  if (!q.texts?.ta?.explanation || !q.texts?.en?.explanation) {
    reasons.push('Missing bilingual explanation');
  }

  // Flag known awkward/ambiguous items for manual hold instead of auto-passing
  const qTa = q.texts?.ta?.question || '';
  if (qTa.includes('அஃது') && taOpts.some((o) => o.includes('உயிர் முன் அஃது'))) {
    reasons.push('Ambiguous distractor parenthetical hint; rewrite needed');
  }
  if (qTa.includes('கடிகாரம்') && qTa.includes('பிழையற்ற எழுத்து வடிவம் எது? மற்றும்')) {
    reasons.push('Compound double-question stem; split or simplify');
  }
  if (qTa.includes('இத்தனை பேர்') && qTa.includes('உயிரெழுத்து முன்')) {
    reasons.push('Prompt phrasing mismatches example option ("இலை"); clarify stem');
  }
  if (qTa.includes('மறுவீடு')) {
    reasons.push('Unrelated prefix "மறுவீடு" in "ஒரு ஊர்" stem; clean stem');
  }
  if (qTa.includes('புகையுமும்')) {
    reasons.push('Typo in distractor ("புகையுமும்")');
  }

  // Passage consistency check
  if (q.kind === 'passage_based') {
    const pTa = q.question_data?.passage?.text_ta || '';
    if (!pTa || pTa.length < 80) {
      reasons.push('Missing or too-short passage text');
    }
  }

  return reasons;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildSeededBalancedTargets(total, seed = 20261220) {
  const targets = [];
  for (let i = 0; i < total; i++) targets.push(i % 4);
  const rand = mulberry32(seed);
  for (let i = targets.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [targets[i], targets[j]] = [targets[j], targets[i]];
  }
  return targets;
}

async function main() {
  const filePath = 'Prepared-Bank/1-Tamil_Phase3_Gap_Fill_Drafts.jsonl';
  const lines = fs.readFileSync(filePath, 'utf8').split('\n').filter((l) => l.trim());
  const questions = lines.map((l) => JSON.parse(l));

  const targets = buildSeededBalancedTargets(questions.length, 20261220);
  const seenStems = new Set();
  const ready = [];
  const held = [];
  const keyCounts = { A: 0, B: 0, C: 0, D: 0 };

  questions.forEach((q, i) => {
    const targetIdx = targets[i]; // Seeded randomized, exact 50 A, 50 B, 50 C, 50 D
    const red = redistributeOptions(q, targetIdx);
    if (!red.ok) throw new Error(`${q.id}: ${red.reason}`);
    keyCounts[red.newKey] += 1;

    // Clearly distinguish original practice passages from sourced textbook content
    if (q.kind === 'passage_based') {
      q.source = {
        ...q.source,
        origin_type: 'original_practice_passage',
        origin_note: 'Original practice passage authored for TNPSC Unit V reading comprehension (not verbatim textbook quote).',
      };
    } else {
      q.source = {
        ...q.source,
        origin_type: 'syllabus_aligned_original_item',
      };
    }

    const stem = (q.texts?.ta?.question || '').trim();
    const reasons = reviewQuestion(q);
    if (seenStems.has(stem)) reasons.push('Duplicate stem');
    seenStems.add(stem);

    if (reasons.length === 0) {
      ready.push({
        id: q.id,
        topic_id: q.syllabus?.topic_id,
        subtopic_id: q._subtopic_id || q.syllabus?.subtopic_id,
        correct_key: q.answer.correct_key,
        origin_type: q.source.origin_type,
        status: 'ready_for_admin_approval',
      });
    } else {
      held.push({
        id: q.id,
        topic_id: q.syllabus?.topic_id,
        subtopic_id: q._subtopic_id || q.syllabus?.subtopic_id,
        reasons,
        status: 'held_for_correction',
      });
    }
  });

  // Save updated local JSONL
  fs.writeFileSync(filePath, questions.map((q) => JSON.stringify(q)).join('\n') + '\n', 'utf8');

  // Update ONLY draft rows in live DB (never touch published!)
  const env = loadEnv();
  const client = new Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  let updatedDb = 0;
  try {
    for (const q of questions) {
      const res = await client.query(
        `UPDATE public.questions
         SET texts = $1::jsonb, answer = $2::jsonb, source = $3::jsonb, updated_at = now()
         WHERE id = $4 AND (workflow->>'status') = 'draft'`,
        [JSON.stringify(q.texts), JSON.stringify(q.answer), JSON.stringify(q.source), q.id]
      );
      updatedDb += res.rowCount || 0;
    }
  } finally {
    await client.end();
  }

  const packet = {
    generated_at: new Date().toISOString(),
    total_reviewed: questions.length,
    option_distribution: keyCounts,
    ready_count: ready.length,
    held_count: held.length,
    ready_ids: ready.map((r) => r.id),
    held_items: held,
  };

  fs.mkdirSync('Prepared-Bank/deep-review/review-release', { recursive: true });
  fs.writeFileSync(
    'Prepared-Bank/deep-review/review-release/phase4-tamil-gap-release-packet.json',
    JSON.stringify(packet, null, 2),
    'utf8'
  );

  console.log(
    JSON.stringify(
      {
        total_reviewed: questions.length,
        db_drafts_updated: updatedDb,
        option_distribution: keyCounts,
        ready_count: ready.length,
        held_count: held.length,
        held_items: held,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
