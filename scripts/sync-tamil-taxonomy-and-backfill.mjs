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

  try {
    const master = JSON.parse(fs.readFileSync('src/data/general_tamil_syllabus_master.json', 'utf8'));
    const version = master.syllabus_version;

    // 1. Mark existing std-* nodes as node_origin='textbook' (additive, non-destructive)
    await client.query(`
      UPDATE public.syllabus_nodes
      SET node_origin = 'textbook'
      WHERE (id LIKE 'std-%' OR id LIKE 'ss-%') AND node_origin <> 'textbook'
    `);

    // 2. Upsert General Tamil Master Taxonomy (root -> units -> topics -> subtopics)
    const nodesToUpsert = [];
    const r = master.root;
    nodesToUpsert.push({
      id: r.id,
      parent_id: r.parent_id,
      level: r.level,
      title_ta: r.title_ta,
      title_en: r.title_en,
      order_index: r.display_order,
      exam_ids: r.applicable_exams,
      node_origin: r.node_origin,
      syllabus_version: r.syllabus_version,
      source_reference: r.source_reference,
      is_active: r.is_active,
    });

    for (const unit of master.units) {
      nodesToUpsert.push({
        id: unit.id,
        parent_id: unit.parent_id,
        level: unit.level,
        title_ta: unit.title_ta,
        title_en: unit.title_en,
        order_index: unit.display_order,
        exam_ids: unit.applicable_exams,
        node_origin: unit.node_origin,
        syllabus_version: unit.syllabus_version,
        source_reference: unit.source_reference,
        is_active: unit.is_active,
      });

      for (const topic of unit.topics) {
        nodesToUpsert.push({
          id: topic.id,
          parent_id: topic.parent_id,
          level: topic.level,
          title_ta: topic.title_ta,
          title_en: topic.title_en,
          order_index: topic.display_order,
          exam_ids: topic.applicable_exams,
          node_origin: topic.node_origin,
          syllabus_version: topic.syllabus_version,
          source_reference: topic.source_reference,
          is_active: topic.is_active,
        });

        for (const st of topic.subtopics || []) {
          nodesToUpsert.push({
            id: st.id,
            parent_id: st.parent_id,
            level: st.level,
            title_ta: st.title_ta,
            title_en: st.title_en,
            order_index: st.display_order,
            exam_ids: st.applicable_exams,
            node_origin: st.node_origin,
            syllabus_version: st.syllabus_version,
            source_reference: st.source_reference,
            is_active: st.is_active,
          });
        }
      }
    }

    for (const n of nodesToUpsert) {
      await client.query(
        `INSERT INTO public.syllabus_nodes
          (id, parent_id, level, title_ta, title_en, order_index, exam_ids, node_origin, syllabus_version, source_reference, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (id) DO UPDATE SET
          parent_id = EXCLUDED.parent_id,
          level = EXCLUDED.level,
          title_ta = EXCLUDED.title_ta,
          title_en = EXCLUDED.title_en,
          order_index = EXCLUDED.order_index,
          exam_ids = EXCLUDED.exam_ids,
          node_origin = EXCLUDED.node_origin,
          syllabus_version = EXCLUDED.syllabus_version,
          source_reference = EXCLUDED.source_reference,
          is_active = EXCLUDED.is_active,
          updated_at = now()`,
        [
          n.id, n.parent_id, n.level, n.title_ta, n.title_en,
          n.order_index, n.exam_ids, n.node_origin, n.syllabus_version, n.source_reference, n.is_active,
        ]
      );
    }

    // 3. Load valid syllabus_node IDs & live DB questions (never import local-only!)
    const { rows: nodeRows } = await client.query('SELECT id FROM public.syllabus_nodes');
    const validNodeIds = new Set(nodeRows.map((x) => x.id));

    const { rows: dbQuestions } = await client.query(
      'SELECT id, syllabus, exam_mappings FROM public.questions'
    );
    const dbQuestionIds = new Set(dbQuestions.map((x) => x.id));

    // 4. Backfill existing textbook mappings (non-destructive, idempotent)
    let textbookInserted = 0;
    const tbBatch = [];
    for (const q of dbQuestions) {
      const syl = q.syllabus || {};
      const candidateNodeId =
        (syl.lesson_id && validNodeIds.has(syl.lesson_id) && syl.lesson_id) ||
        (syl.unit_id && validNodeIds.has(syl.unit_id) && syl.unit_id) ||
        null;

      if (candidateNodeId) {
        const exams = Array.isArray(q.exam_mappings)
          ? q.exam_mappings.map((e) => (typeof e === 'string' ? e : e?.exam_id)).filter(Boolean)
          : ['group_4', 'group_2', 'group_2a'];
        tbBatch.push([
          q.id,
          candidateNodeId,
          'textbook',
          exams.length ? exams : ['group_4', 'group_2', 'group_2a'],
          'high',
          'backfill_existing_textbook_syllabus',
          JSON.stringify({ source_syllabus: syl }),
          'reviewed',
        ]);
      }
    }

    for (let i = 0; i < tbBatch.length; i += 500) {
      const chunk = tbBatch.slice(i, i + 500);
      const values = [];
      const params = [];
      chunk.forEach((row, idx) => {
        const b = idx * 8;
        values.push(`($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7}::jsonb, $${b + 8})`);
        params.push(...row);
      });
      const res = await client.query(
        `INSERT INTO public.question_syllabus_mappings
          (question_id, syllabus_node_id, track, exam_ids, confidence, mapping_method, mapping_evidence, verification_status)
         VALUES ${values.join(',')}
         ON CONFLICT (question_id, syllabus_node_id) DO NOTHING`,
        params
      );
      textbookInserted += res.rowCount || 0;
    }

    // 5. Backfill official syllabus proposals ONLY for existing DB questions (never auto-approve!)
    const mapLines = fs
      .readFileSync('Prepared-Bank/deep-review/syllabus-audit/tamil-topic-mappings.ndjson', 'utf8')
      .split('\n')
      .filter((l) => l.trim())
      .map((l) => JSON.parse(l));

    let officialInserted = 0;
    let skippedLocalOnly = 0;
    let skippedUnmappedOrLow = 0;
    const offBatch = [];

    for (const m of mapLines) {
      if (!dbQuestionIds.has(m.id)) {
        skippedLocalOnly++;
        continue;
      }
      if (!m.mapped_topic_id || m.confidence === 'unmapped' || m.confidence === 'low') {
        skippedUnmappedOrLow++;
        continue;
      }

      const targetNodeId =
        m.mapped_subtopic_id && validNodeIds.has(m.mapped_subtopic_id)
          ? m.mapped_subtopic_id
          : validNodeIds.has(m.mapped_topic_id)
            ? m.mapped_topic_id
            : null;
      if (!targetNodeId) continue;

      const isEditorial = m.mapped_topic_id.includes('editorial');
      const track = isEditorial ? 'editorial_practice' : 'official_exam';
      const status =
        m.mapping_review_status === 'needs_manual_review' ? 'needs_manual_review' : 'auto_proposed';

      offBatch.push([
        m.id,
        targetNodeId,
        track,
        m.applicable_exams || ['group_4', 'group_2', 'group_2a'],
        m.confidence,
        m.mapping_method || 'deterministic_keyword_and_meta',
        JSON.stringify({
          matched_signals: m.matched_signals || [],
          secondary_topic_ids: m.secondary_topic_ids || [],
          taxonomy_version: version,
          content_sig: m.content_sig,
        }),
        status,
      ]);
    }

    for (let i = 0; i < offBatch.length; i += 500) {
      const chunk = offBatch.slice(i, i + 500);
      const values = [];
      const params = [];
      chunk.forEach((row, idx) => {
        const b = idx * 8;
        values.push(`($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7}::jsonb, $${b + 8})`);
        params.push(...row);
      });
      const res = await client.query(
        `INSERT INTO public.question_syllabus_mappings
          (question_id, syllabus_node_id, track, exam_ids, confidence, mapping_method, mapping_evidence, verification_status)
         VALUES ${values.join(',')}
         ON CONFLICT (question_id, syllabus_node_id) DO NOTHING`,
        params
      );
      officialInserted += res.rowCount || 0;
    }

    const { rows: counts } = await client.query(`
      SELECT track, verification_status, COUNT(*)::int AS cnt
      FROM public.question_syllabus_mappings
      GROUP BY track, verification_status
      ORDER BY track, verification_status
    `);

    console.log(
      JSON.stringify(
        {
          taxonomy_nodes_upserted: nodesToUpsert.length,
          textbook_mappings_inserted: textbookInserted,
          official_proposals_inserted: officialInserted,
          skipped_local_only_questions: skippedLocalOnly,
          skipped_unmapped_or_low: skippedUnmappedOrLow,
          current_mapping_table_counts: counts,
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
