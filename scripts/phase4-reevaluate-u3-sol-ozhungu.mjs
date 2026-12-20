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

  const mapById = new Map();
  for (const line of fs.readFileSync('Prepared-Bank/deep-review/syllabus-audit/tamil-topic-mappings.ndjson', 'utf8').split('\n')) {
    if (line.trim()) {
      const obj = JSON.parse(line);
      mapById.set(obj.id, obj);
    }
  }

  let removedStale = 0;
  let updatedReassigned = 0;
  let kept = 0;

  try {
    const { rows: staleRows } = await client.query(`
      SELECT id, question_id, syllabus_node_id, verification_status
      FROM public.question_syllabus_mappings
      WHERE syllabus_node_id = 'ta-u3-sol-ozhungu'
        AND verification_status IN ('auto_proposed', 'needs_manual_review')
    `);

    for (const r of staleRows) {
      const m = mapById.get(r.question_id);
      if (!m || m.mapped_subtopic_id === 'ta-u3-sol-ozhungu') {
        kept++;
        continue;
      }

      if (!m.mapped_topic_id || m.confidence === 'unmapped' || m.confidence === 'low') {
        await client.query('DELETE FROM public.question_syllabus_mappings WHERE id = $1', [r.id]);
        removedStale++;
      } else {
        const newNode = m.mapped_subtopic_id || m.mapped_topic_id;
        const newTrack = m.mapped_topic_id.includes('editorial') ? 'editorial_practice' : 'official_exam';
        const newStatus = m.mapping_review_status === 'needs_manual_review' ? 'needs_manual_review' : 'auto_proposed';
        const { rows: dupCheck } = await client.query(
          'SELECT id FROM public.question_syllabus_mappings WHERE question_id = $1 AND syllabus_node_id = $2',
          [r.question_id, newNode]
        );
        if (dupCheck.length > 0) {
          await client.query('DELETE FROM public.question_syllabus_mappings WHERE id = $1', [r.id]);
          removedStale++;
        } else {
          await client.query(
            `UPDATE public.question_syllabus_mappings
             SET syllabus_node_id = $1, track = $2, confidence = $3, verification_status = $4,
                 mapping_evidence = $5::jsonb, updated_at = now()
             WHERE id = $6`,
            [
              newNode,
              newTrack,
              m.confidence,
              newStatus,
              JSON.stringify({
                matched_signals: m.matched_signals || [],
                secondary_topic_ids: m.secondary_topic_ids || [],
                rule_version: m.rule_version,
              }),
              r.id,
            ]
          );
          updatedReassigned++;
        }
      }
    }

    const { rows: batches } = await client.query(`
      SELECT qsm.syllabus_node_id, sn.title_ta, qsm.track, qsm.confidence, qsm.verification_status, COUNT(*)::int AS cnt
      FROM public.question_syllabus_mappings qsm
      JOIN public.syllabus_nodes sn ON sn.id = qsm.syllabus_node_id
      WHERE qsm.track = 'official_exam'
        AND qsm.verification_status IN ('auto_proposed', 'needs_manual_review')
      GROUP BY qsm.syllabus_node_id, sn.title_ta, qsm.track, qsm.confidence, qsm.verification_status
      ORDER BY cnt DESC
    `);

    console.log(
      JSON.stringify(
        {
          stale_checked: staleRows.length,
          kept_valid_sol_ozhungu: kept,
          removed_stale_unmapped_or_low: removedStale,
          reassigned_to_correct_node: updatedReassigned,
          q1407_new_mapping: mapById.get('12th_tamil_u8_q1407'),
          official_review_batches: batches,
        },
        null,
        2
      )
    );
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
