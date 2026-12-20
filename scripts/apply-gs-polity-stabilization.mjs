/**
 * Applies the non-destructive source evidence & unverified PYQ claim separation
 * from gs-polity-stabilization-plan.json to the 400 existing indian_polity questions,
 * and inserts official Unit IV mapping proposals into question_syllabus_mappings.
 * Never alters texts, answer, workflow, or General Tamil questions.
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

async function main() {
  const env = loadEnv();
  const client = new Client({ connectionString: env.DATABASE_URL });
  await client.connect();

  const plan = JSON.parse(
    fs.readFileSync('Prepared-Bank/deep-review/syllabus-audit/gs-polity-stabilization-plan.json', 'utf8')
  );

  let updatedQ = 0;
  let insertedMap = 0;

  try {
    for (const r of plan) {
      const resQ = await client.query(
        `UPDATE public.questions
         SET source = $1::jsonb, previous_year = $2::jsonb, updated_at = now()
         WHERE id = $3 AND (syllabus->>'subject_id') = 'indian_polity'`,
        [JSON.stringify(r.source), JSON.stringify(r.previous_year), r.id]
      );
      updatedQ += resQ.rowCount || 0;

      if (r.mapped_topic_id) {
        const resM = await client.query(
          `INSERT INTO public.question_syllabus_mappings
            (question_id, syllabus_node_id, track, exam_ids, confidence, mapping_method, mapping_evidence, verification_status)
           VALUES ($1, $2, 'official_exam', $3, $4, 'gs_polity_deterministic', $5::jsonb, $6)
           ON CONFLICT (question_id, syllabus_node_id) DO NOTHING`,
          [
            r.id,
            r.mapped_topic_id,
            ['group_4', 'group_2', 'group_2a', 'group_1'],
            r.confidence,
            JSON.stringify({ matched_signals: r.signals || [] }),
            r.mapping_review_status === 'needs_manual_review' ? 'needs_manual_review' : 'auto_proposed',
          ]
        );
        insertedMap += resM.rowCount || 0;
      }
    }

    console.log(JSON.stringify({ questions_updated: updatedQ, official_u4_mappings_inserted: insertedMap }, null, 2));
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
