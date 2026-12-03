const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const IYAL_FILES = [
  { file: 'Question Bank/Tamil/Standard_8/8th_Tamil_Iyal_1.jsonl', unitId: 'std-8-i1', iyalNum: 1 },
  { file: 'Question Bank/Tamil/Standard_8/8th_Tamil_Iyal_2.jsonl', unitId: 'std-8-i2', iyalNum: 2 },
  { file: 'Question Bank/Tamil/Standard_8/8th_Tamil_Iyal_3.jsonl', unitId: 'std-8-i3', iyalNum: 3 },
  { file: 'Question Bank/Tamil/Standard_8/8th_Tamil_Iyal_4.jsonl', unitId: 'std-8-i4', iyalNum: 4 },
  { file: 'Question Bank/Tamil/Standard_8/8th_Tamil_Iyal_5.jsonl', unitId: 'std-8-i5', iyalNum: 5 },
  { file: 'Question Bank/Tamil/Standard_8/8th_Tamil_Iyal_6.jsonl', unitId: 'std-8-i6', iyalNum: 6 },
  { file: 'Question Bank/Tamil/Standard_8/8th_Tamil_Iyal_7.jsonl', unitId: 'std-8-i7', iyalNum: 7 },
  { file: 'Question Bank/Tamil/Standard_8/8th_Tamil_Iyal_8.jsonl', unitId: 'std-8-i8', iyalNum: 8 },
];

const LESSON_MAP = {
  // Iyal 1
  'lesson-01-tamilmozhi-vaazhthu': 'std-8-i1-l1',
  'lesson-02-aazhikku-inai': 'std-8-i1-l2',
  'lesson-03-varivadiva-valarchi': 'std-8-i1-l3',
  'lesson-04-sorpoonga': 'std-8-i1-l4',
  'lesson-05-eluthukalin-pirappu': 'std-8-i1-l5',
  'lesson-05b-iyal1-integration': 'std-8-i1-l5',

  // Iyal 2
  'lesson-06-iyarkaiyai-pottruvom': 'std-8-i2-l1',
  'lesson-07-pattamaram': 'std-8-i2-l2',
  'lesson-08-tamizhar-maruthuvam': 'std-8-i2-l3',
  'lesson-09-vettukkiliyum-sarukumaanum': 'std-8-i2-l4',
  'lesson-10-mayangoligal': 'std-8-i2-l5',
  'lesson-11-thirukkural': 'std-8-i2-l6',

  // Iyal 3
  'lesson-12-paadarinthu-ozhuguthal': 'std-8-i3-l1',
  'lesson-13-puthiyai-theettu': 'std-8-i3-l2',
  'lesson-14-palthuraikkalvi': 'std-8-i3-l3',
  'lesson-15-aandra-kudipirathal': 'std-8-i3-l4',
  'lesson-16-vinaimutru': 'std-8-i3-l5',
  '8th-u3-l6': 'std-8-i3-l5',

  // Iyal 4
  '8th-u4-l1': 'std-8-i4-l1',
  '8th-u4-l2': 'std-8-i4-l2',
  '8th-u4-l3': 'std-8-i4-l3',
  '8th-u4-l4': 'std-8-i4-l4',
  '8th-u4-l5': 'std-8-i4-l4',
  '8th-u4-l6': 'std-8-i4-l5',

  // Iyal 5
  '8th-u5-l1': 'std-8-i5-l1',
  '8th-u5-l2': 'std-8-i5-l2',
  '8th-u5-l3': 'std-8-i5-l3',
  '8th-u5-l4': 'std-8-i5-l4',
  '8th-u5-l5': 'std-8-i5-l5',
  '8th-u5-l6': 'std-8-i5-l5',

  // Iyal 6
  '8th-u6-l1': 'std-8-i6-l1',
  '8th-u6-l2': 'std-8-i6-l2',
  '8th-u6-l3': 'std-8-i6-l3',
  '8th-u6-l4': 'std-8-i6-l4',
  '8th-u6-l5': 'std-8-i6-l4',

  // Iyal 7
  '8th-u7-l1': 'std-8-i7-l1',
  '8th-u7-l2': 'std-8-i7-l2',
  '8th-u7-l3': 'std-8-i7-l3',
  '8th-u7-l4': 'std-8-i7-l4',
  '8th-u7-l5': 'std-8-i7-l5',

  // Iyal 8
  '8th-u8-l1': 'std-8-i8-l1',
  '8th-u8-l2': 'std-8-i8-l2',
  '8th-u8-l3': 'std-8-i8-l3',
  '8th-u8-l4': 'std-8-i8-l4',
};

async function main() {
  const { data: lessonNodes, error: nodeErr } = await supabase
    .from('syllabus_nodes')
    .select('id, parent_id, level, title_ta, title_en, order_index')
    .ilike('id', 'std-8-%')
    .eq('level', 'lesson')
    .order('order_index');

  if (nodeErr) throw nodeErr;
  const nodeMap = new Map(lessonNodes.map((n) => [n.id, n]));

  const allUpdates = []; // { id, syllabus }
  const lessonQIds = new Map(); // targetLessonId -> [qId...]

  for (const { file, unitId, iyalNum } of IYAL_FILES) {
    const abs = path.resolve(file);
    const rawLines = fs.readFileSync(abs, 'utf8').split('\n');
    const outLines = [];

    for (const raw of rawLines) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      if (!trimmed.startsWith('{')) {
        outLines.push(raw);
        continue;
      }
      const q = JSON.parse(trimmed);
      const oldLessonId = q.syllabus?.lesson_id;
      const targetLessonId = LESSON_MAP[oldLessonId] || (nodeMap.has(oldLessonId) ? oldLessonId : null);
      if (!targetLessonId || !nodeMap.has(targetLessonId)) {
        throw new Error(`Unmapped lesson_id "${oldLessonId}" for question ${q.id} in ${file}`);
      }

      const newSyllabus = {
        ...(q.syllabus || {}),
        class: '8',
        class_id: 'std-8th',
        subject_id: 'general_tamil',
        term: 'full_year',
        term_id: 'std-8th-full',
        unit_id: unitId,
        lesson_id: targetLessonId,
      };

      q.syllabus = newSyllabus;
      outLines.push(JSON.stringify(q));
      allUpdates.push({ id: q.id, syllabus: newSyllabus });

      if (!lessonQIds.has(targetLessonId)) lessonQIds.set(targetLessonId, []);
      lessonQIds.get(targetLessonId).push(q.id);
    }

    fs.writeFileSync(abs, outLines.join('\n') + '\n', 'utf8');
    console.log(`Updated JSONL: ${file} (${outLines.length} lines)`);
  }

  console.log(`Total questions to update in Supabase: ${allUpdates.length}`);

  // Batch update questions in Supabase (concurrent chunks of 25)
  const CHUNK = 25;
  let updated = 0;
  for (let i = 0; i < allUpdates.length; i += CHUNK) {
    const slice = allUpdates.slice(i, i + CHUNK);
    const results = await Promise.all(
      slice.map((item) =>
        supabase
          .from('questions')
          .update({ syllabus: item.syllabus })
          .eq('id', item.id)
      )
    );
    for (const r of results) {
      if (r.error) throw r.error;
    }
    updated += slice.length;
    if (updated % 200 === 0 || updated === allUpdates.length) {
      console.log(`  Supabase questions updated: ${updated}/${allUpdates.length}`);
    }
  }

  // Upsert chapter_quiz templates for all lessons with questions
  const templates = [];
  for (const [lessonId, qIds] of lessonQIds.entries()) {
    const node = nodeMap.get(lessonId);
    const iyalMatch = lessonId.match(/std-8-i(\d+)-l\d+/);
    const iyalNum = iyalMatch ? iyalMatch[1] : '?';
    templates.push({
      id: `TEST-${node.id.toUpperCase()}`,
      title_en: `8th Std (Unit ${iyalNum}) - ${node.title_en} (${qIds.length} Qs)`,
      title_ta: `8-ஆம் வகுப்பு (இயல் ${iyalNum}): ${node.title_ta} (${qIds.length} வினாக்கள்)`,
      category: 'chapter_quiz',
      exam_id: 'group_4',
      exam_scope: 'all_groups',
      exam_ids: ['group_4', 'group_2', 'group_2a', 'group_1'],
      duration_minutes: Math.max(15, Math.ceil(qIds.length * 1.0)),
      total_marks: qIds.length * 1.5,
      question_count: qIds.length,
      question_ids: qIds,
      rules: {
        randomize_options: false,
        randomize_questions: false,
        allow_language_toggle: true,
      },
      is_published: true,
    });
  }

  const { error: tmplErr } = await supabase
    .from('test_templates')
    .upsert(templates, { onConflict: 'id' });
  if (tmplErr) throw tmplErr;

  console.log(`Upserted ${templates.length} chapter_quiz templates into test_templates.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

