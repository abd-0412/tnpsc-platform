const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.join(__dirname, '..', '.env.local') });
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const SLUG_TO_LESSON = {
  // Term 1 - Iyal 1
  'ta-l1-engal-tamil': 'std-7-t1-i1-l1',
  'ta-l2-ondralla-irandalla': 'std-7-t1-i1-l2',
  'ta-l3-pechu-ezhuthu': 'std-7-t1-i1-l3',
  'ta-l4-aalukku-oru-velai': 'std-7-t1-i1-l4',
  'ta-l5-kutriyalugaram': 'std-7-t1-i1-l5',

  // Term 1 - Iyal 2
  'ta-l1-kaadu': 'std-7-t1-i2-l1',
  'ta-l2-maram': 'std-7-t1-i2-l2',
  'ta-l3-kapparkalai': 'std-7-t1-i2-l3',
  'ta-l4-vilangugal-ulagam': 'std-7-t1-i2-l4',
  'ta-l5-indhiya-vanamagan': 'std-7-t1-i2-l4',
  'ta-l6-kurukkangal': 'std-7-t1-i2-l5',
  'ta-l7-thirukkural': 'std-7-t1-i2-l6',

  // Term 1 - Iyal 3
  'ta-l1-vidudhalai-thirunaal': 'std-7-t1-i3-l1',
  'ta-l2-thevar': 'std-7-t1-i3-l2',
  'ta-l3-kappalottiya-tamizhan': 'std-7-t1-i3-l3',
  'ta-l4-orezhuthu-oru-mozhi': 'std-7-t1-i3-l4',
  'ta-l4-thodar-ilakkanam': 'std-7-t1-i3-l4',
  'ta-l6-kalaisorkal': 'std-7-t1-i3-l4',
  'ta-l5-thirukkural-iraimaatchi': 'std-7-t1-i3-l5',

  // Term 2 - Iyal 1 (Iyal 4)
  'lesson-01-naladiyar': 'std-7-t2-i1-l1',
  'lesson-02-thottapattu': 'std-7-t2-i1-l2',
  'lesson-03-vaazhvikkum-kalvi': 'std-7-t2-i1-l3',
  'lesson-04-palli-maruthirappu': 'std-7-t2-i1-l4',
  'lesson-05-ilakkiya-vagai-sorkal': 'std-7-t2-i1-l5',
  'lesson-06-mozhi-thiran': 'std-7-t2-i1-l5',

  // Term 2 - Iyal 2 (Iyal 5)
  'lesson-07-poothoduthal': 'std-7-t2-i2-l1',
  'lesson-08-pesum-oviyangal': 'std-7-t2-i2-l2',
  'lesson-09-tamil-olir-idangal': 'std-7-t2-i2-l3',
  'lesson-10-thozhirpeyar': 'std-7-t2-i2-l4',
  'lesson-11-thirukkural': 'std-7-t2-i2-l5',

  // Term 3 - Iyal 1 (Iyal 6)
  'lesson-01-virundhombal': 'std-7-t3-i1-l1',
  'lesson-02-tirunelveli': 'std-7-t3-i1-l2',
  'lesson-03-tirunelveli-seemaiyum-kavigalum': 'std-7-t3-i1-l3',
  'lesson-04-vazhakku': 'std-7-t3-i1-l4',

  // Term 3 - Iyal 2 (Iyal 7)
  'lesson-05-pudhumai-vilakku': 'std-7-t3-i2-l1',
  'lesson-06-aram-ennum-kadhir': 'std-7-t3-i2-l2',
  'lesson-07-oppuravu-neri': 'std-7-t3-i2-l3',
  'lesson-07-unmai-oli': 'std-7-t3-i2-l4',
  'lesson-08-ilakkanam-pothu': 'std-7-t3-i2-l5',
  'lesson-09-thirukkural': 'std-7-t3-i2-l6',

  // Term 3 - Iyal 3 (Iyal 8)
  'lesson-10-malaippozhivu': 'std-7-t3-i3-l1',
  'lesson-11-thannai-arithal': 'std-7-t3-i3-l2',
  'lesson-12-kayithe-millath': 'std-7-t3-i3-l3',
  'lesson-13-payanam': 'std-7-t3-i3-l4',
  'lesson-14-vina-vidai': 'std-7-t3-i3-l5',
  'lesson-16-thee-paadhugaapu': 'std-7-t3-i3-l5',
  'lesson-15-thirukkural-part2': 'std-7-t3-i3-l6',
};

const ID_TO_LESSON = {};

function processJsonl(filePath, termNum) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);
  let count = 0;

  const updated = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) return line;
    const q = JSON.parse(trimmed);
    const oldLid = q.syllabus?.lesson_id;
    const newLid = SLUG_TO_LESSON[oldLid] || (oldLid?.startsWith('std-7-') ? oldLid : null);
    if (!newLid) return line;

    const unitMatch = newLid.match(/^(std-7-t\d+-i\d+)/);
    const unitId = unitMatch ? unitMatch[1] : q.syllabus?.unit_id;

    q.syllabus = {
      ...(q.syllabus || {}),
      class: '7',
      class_id: 'std-7th',
      subject_id: 'general_tamil',
      term: String(termNum),
      term_id: `std-7th-term-${termNum}`,
      unit_id: unitId,
      lesson_id: newLid,
    };
    ID_TO_LESSON[q.id] = { lessonId: newLid, unitId, term: String(termNum) };
    count++;
    return JSON.stringify(q);
  });

  fs.writeFileSync(filePath, updated.join('\n'), 'utf8');
  return count;
}

async function run() {
  const base7 = path.join(__dirname, '..', 'Question Bank', 'Tamil', 'Standard_7');
  const files = [
    { path: path.join(base7, 'Term_1', '7th_Tamil_Term_1_Iyal_1.jsonl'), term: 1 },
    { path: path.join(base7, 'Term_1', '7th_Tamil_Term_1_Iyal_2.jsonl'), term: 1 },
    { path: path.join(base7, 'Term_1', '7th_Tamil_Term_1_Iyal_3.jsonl'), term: 1 },
    { path: path.join(base7, 'Term_1', '7th_Tamil_Term_1_Complete.jsonl'), term: 1 },
    { path: path.join(base7, 'Term_2', '7th_Tamil_Term_2_Iyal_1.jsonl'), term: 2 },
    { path: path.join(base7, 'Term_2', '7th_Tamil_Term_2_Iyal_2.jsonl'), term: 2 },
    { path: path.join(base7, 'Term_2', '7th_Tamil_Term_2_Complete.jsonl'), term: 2 },
    { path: path.join(base7, 'Term_3', '7th_Tamil_Term_3_Iyal_1.jsonl'), term: 3 },
    { path: path.join(base7, 'Term_3', '7th_Tamil_Term_3_Iyal_2.jsonl'), term: 3 },
    { path: path.join(base7, 'Term_3', '7th_Tamil_Term_3_Iyal_3.jsonl'), term: 3 },
    { path: path.join(base7, 'Term_3', '7th_Tamil_Term_3_Complete.jsonl'), term: 3 },
  ];

  for (const f of files) {
    const c = processJsonl(f.path, f.term);
    console.log(`Updated ${c} questions in ${path.basename(f.path)}`);
  }

  const allIds = Object.keys(ID_TO_LESSON);
  console.log(`\nTotal mapped 7th Std IDs (Term 1+2+3): ${allIds.length}`);

  // Update Supabase questions table in batches
  console.log('Updating Supabase questions table...');
  const dbRows = [];
  for (let i = 0; i < allIds.length; i += 100) {
    const slice = allIds.slice(i, i + 100);
    const { data, error } = await supabase.from('questions').select('id, syllabus').in('id', slice);
    if (error) {
      console.error('Fetch error:', error);
      process.exit(1);
    }
    if (data) dbRows.push(...data);
  }

  console.log(`Found ${dbRows.length} questions in Supabase.`);
  let dbUpdated = 0;
  for (let i = 0; i < dbRows.length; i += 30) {
    const chunk = dbRows.slice(i, i + 30);
    await Promise.all(
      chunk.map(async (row) => {
        const info = ID_TO_LESSON[row.id];
        if (!info) return;
        const nextSyllabus = {
          ...(row.syllabus || {}),
          class: '7',
          class_id: 'std-7th',
          subject_id: 'general_tamil',
          term: info.term,
          term_id: `std-7th-term-${info.term}`,
          unit_id: info.unitId,
          lesson_id: info.lessonId,
        };
        const { error } = await supabase
          .from('questions')
          .update({ syllabus: nextSyllabus })
          .eq('id', row.id);
        if (error) console.error('Update error for', row.id, error);
        else dbUpdated++;
      })
    );
  }
  console.log(`✔ Updated ${dbUpdated} questions in Supabase.`);

  // Generate Lesson-wise chapter_quiz templates for all 7th Std lessons
  const { data: lessonNodes } = await supabase
    .from('syllabus_nodes')
    .select('id, parent_id, title_ta, title_en')
    .eq('level', 'lesson')
    .ilike('id', 'std-7-%')
    .order('id');

  const qByLesson = new Map();
  for (const id of allIds.sort()) {
    const lid = ID_TO_LESSON[id].lessonId;
    if (!qByLesson.has(lid)) qByLesson.set(lid, []);
    qByLesson.get(lid).push(id);
  }

  const templates = [];
  for (const node of lessonNodes || []) {
    const qIds = qByLesson.get(node.id) || [];
    if (qIds.length === 0) {
      console.warn(`⚠ No questions for ${node.id}`);
      continue;
    }
    const tMatch = node.id.match(/t(\d+)-i(\d+)/i);
    const termNum = tMatch ? parseInt(tMatch[1], 10) : 1;
    const iyalLocal = tMatch ? parseInt(tMatch[2], 10) : 1;
    const iyalDisplay = termNum === 1 ? iyalLocal : termNum === 2 ? iyalLocal + 3 : iyalLocal + 5;

    templates.push({
      id: `TEST-${node.id.toUpperCase()}`,
      title_en: `7th Std Term ${termNum} (Unit ${iyalDisplay}) - ${node.title_en} (${qIds.length} Qs)`,
      title_ta: `7-ஆம் வகுப்பு (பருவம் ${termNum} - இயல் ${iyalDisplay}): ${node.title_ta} (${qIds.length} வினாக்கள்)`,
      category: 'chapter_quiz',
      exam_id: 'group_4',
      exam_scope: 'all_groups',
      exam_ids: ['group_4', 'group_2', 'group_2a', 'group_1'],
      duration_minutes: Math.max(15, Math.ceil(qIds.length * 1.0)),
      total_marks: qIds.length * 1.5,
      question_count: qIds.length,
      question_ids: qIds,
      rules: { randomize_options: false, randomize_questions: false, allow_language_toggle: true },
      is_published: true,
    });
  }

  const { error: tErr } = await supabase.from('test_templates').upsert(templates);
  if (tErr) {
    console.error('Error upserting test templates:', tErr);
    process.exit(1);
  }
  console.log(`✔ Successfully created/updated ${templates.length} Lesson-wise Test Templates for Standard 7!`);
}

run();

