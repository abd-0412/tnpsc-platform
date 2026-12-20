/**
 * Idempotent sync of Part A (General Studies) and Part B (Aptitude) taxonomy
 * from src/data/general_studies_syllabus_master.json into public.syllabus_nodes.
 * Preserves all existing Tamil, Samacheer, and legacy gs-* nodes.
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

  const master = JSON.parse(fs.readFileSync('src/data/general_studies_syllabus_master.json', 'utf8'));
  const nodes = [];

  const gs = master.part_a_general_studies;
  nodes.push({
    id: gs.id,
    parent_id: null,
    level: 'subject',
    title_ta: gs.title_ta,
    title_en: gs.title_en,
    order_index: 1,
    exam_ids: gs.applicable_exams,
    node_origin: 'official',
    syllabus_version: '2024-12-12',
    source_reference: 'TNPSC Codes 495, 496 (12.12.2024) & 497 (16.12.2024)',
  });

  for (const u of gs.units) {
    nodes.push({
      id: u.id,
      parent_id: gs.id,
      level: 'unit',
      title_ta: u.title_ta,
      title_en: u.title_en,
      order_index: u.unit_number,
      exam_ids: u.applicable_exams,
      node_origin: 'official',
      syllabus_version: '2024-12-12',
      source_reference: `Part A Unit ${u.unit_number} (Gr IV/II/IIA: ${u.weights_by_exam.group_4} Qs; Gr I: ${u.weights_by_exam.group_1} Qs)`,
    });
    u.topics.forEach((t, idx) => {
      nodes.push({
        id: t.id,
        parent_id: u.id,
        level: 'topic',
        title_ta: t.title_ta,
        title_en: t.title_en,
        order_index: idx + 1,
        exam_ids: t.applicable_exams,
        node_origin: 'official',
        syllabus_version: t.applicable_exams.includes('group_4') ? '2024-12-12' : '2024-12-16',
        source_reference: `Part A Unit ${u.unit_number} Topic ${idx + 1}`,
      });
    });
  }

  const apt = master.part_b_aptitude;
  nodes.push({
    id: apt.id,
    parent_id: null,
    level: 'subject',
    title_ta: apt.title_ta,
    title_en: apt.title_en,
    order_index: 2,
    exam_ids: apt.applicable_exams,
    node_origin: 'official',
    syllabus_version: '2024-12-12',
    source_reference: 'TNPSC Codes 495, 496 & 497 Part B (25 Qs, SSLC Std)',
  });

  for (const u of apt.units) {
    nodes.push({
      id: u.id,
      parent_id: apt.id,
      level: 'unit',
      title_ta: u.title_ta,
      title_en: u.title_en,
      order_index: u.unit_number,
      exam_ids: apt.applicable_exams,
      node_origin: 'official',
      syllabus_version: '2024-12-12',
      source_reference: `Part B Unit ${u.unit_number} (${u.question_weight} Qs)`,
    });
    u.topics.forEach((t, idx) => {
      nodes.push({
        id: t.id,
        parent_id: u.id,
        level: 'topic',
        title_ta: t.title_ta,
        title_en: t.title_en,
        order_index: idx + 1,
        exam_ids: apt.applicable_exams,
        node_origin: 'official',
        syllabus_version: '2024-12-12',
        source_reference: `Part B Unit ${u.unit_number} Topic ${idx + 1}`,
      });
    });
  }

  try {
    for (const n of nodes) {
      await client.query(
        `INSERT INTO public.syllabus_nodes
          (id, parent_id, level, title_ta, title_en, order_index, exam_ids, node_origin, syllabus_version, source_reference, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true)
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
          is_active = true,
          updated_at = now()`,
        [
          n.id,
          n.parent_id,
          n.level,
          n.title_ta,
          n.title_en,
          n.order_index,
          n.exam_ids,
          n.node_origin,
          n.syllabus_version,
          n.source_reference,
        ]
      );
    }
    console.log(JSON.stringify({ gs_and_aptitude_nodes_upserted: nodes.length }, null, 2));
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
