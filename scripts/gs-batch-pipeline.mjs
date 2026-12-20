/**
 * Reusable CLI for validating, balancing, deduplicating, and draft-importing
 * General Studies & Aptitude question batches.
 *
 * Usage:
 *   node scripts/gs-batch-pipeline.mjs --validate --input <file.jsonl>
 *   node scripts/gs-batch-pipeline.mjs --import-drafts --input <file.jsonl>
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';
import { normalizeAndBalanceGSBatch, normalizeStem } from '../src/lib/gs-pipeline.ts';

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

function parseArgs(argv) {
  const args = { validate: false, importDrafts: false, input: '' };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--validate') args.validate = true;
    else if (argv[i] === '--import-drafts') args.importDrafts = true;
    else if (argv[i] === '--input' && argv[i + 1]) args.input = argv[++i];
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.input) {
    console.error('Usage: node scripts/gs-batch-pipeline.mjs (--validate | --import-drafts) --input <file.jsonl>');
    process.exit(1);
  }

  const rawLines = fs.readFileSync(args.input, 'utf8').split('\n').filter((l) => l.trim());
  const items = rawLines.map((l) => JSON.parse(l));

  const env = loadEnv();
  const existingStems = new Set();
  const client = new Client({ connectionString: env.DATABASE_URL });
  await client.connect();

  try {
    const { rows: dbStems } = await client.query(`
      SELECT COALESCE(texts->'ta'->>'question', texts->'ta'->'blocks'->0->>'content', '') AS stem_ta
      FROM public.questions
    `);
    for (const r of dbStems) {
      if (r.stem_ta) existingStems.add(normalizeStem(r.stem_ta));
    }

    const { normalized, rejected } = normalizeAndBalanceGSBatch(items, { existingStems });
    const dist = { A: 0, B: 0, C: 0, D: 0 };
    for (const q of normalized) dist[q.answer.correct_key] += 1;

    let qInserted = 0;
    let mInserted = 0;

    if (args.importDrafts && normalized.length > 0) {
      for (const q of normalized) {
        const resQ = await client.query(
          `INSERT INTO public.questions
            (id, schema_version, kind, level, difficulty, exam_mappings, syllabus, texts, question_data, answer, question_settings, source, previous_year, media, tags, language_status, workflow, version, is_archived)
           VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8::jsonb,$9::jsonb,$10::jsonb,$11::jsonb,$12::jsonb,$13::jsonb,$14::jsonb,$15,$16,$17::jsonb,$18,$19)
           ON CONFLICT (id) DO NOTHING`,
          [
            q.id, q.schema_version, q.kind, q.level, q.difficulty,
            JSON.stringify(q.exam_mappings), JSON.stringify(q.syllabus),
            JSON.stringify(q.texts), JSON.stringify(q.question_data),
            JSON.stringify(q.answer), JSON.stringify(q.question_settings),
            JSON.stringify(q.source), JSON.stringify(q.previous_year),
            JSON.stringify(q.media), q.tags, q.language_status,
            JSON.stringify(q.workflow), q.version, q.is_archived,
          ]
        );
        qInserted += resQ.rowCount || 0;

        const resM = await client.query(
          `INSERT INTO public.question_syllabus_mappings
            (question_id, syllabus_node_id, track, exam_ids, confidence, mapping_method, mapping_evidence, verification_status)
           VALUES ($1, $2, 'official_exam', $3, 'high', 'gs_batch_pipeline', $4::jsonb, 'auto_proposed')
           ON CONFLICT (question_id, syllabus_node_id) DO NOTHING`,
          [q.id, q.syllabus.topic_id, q.exam_mappings, JSON.stringify({ source: q.source })]
        );
        mInserted += resM.rowCount || 0;
      }
    }

    console.log(JSON.stringify({
      mode: args.importDrafts ? 'import-drafts' : 'validate-only',
      input_count: items.length,
      valid_count: normalized.length,
      rejected_count: rejected.length,
      rejected_sample: rejected.slice(0, 10),
      option_distribution: dist,
      db_drafts_inserted: qInserted,
      db_mappings_inserted: mInserted,
    }, null, 2));
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
