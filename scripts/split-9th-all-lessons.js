const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const EXAM_IDS = ['group_4', 'group_2', 'group_2a'];

const UNIT_UPDATES = [
  { id: 'std-9-i6', parent_id: 'std-9th-full', level: 'unit', title_ta: 'இயல் 6: வாழிய நிலனே (நாடு, சமூகம், அரசு)', title_en: 'Iyal 6: Vaazhiya Nilane (Science & Society)', order_index: 6, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i7', parent_id: 'std-9th-full', level: 'unit', title_ta: 'இயல் 7: என்றலைக் கடனே (அறம், தத்துவம்)', title_en: 'Iyal 7: Endralai Kadane (Nation & Literature)', order_index: 7, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i8', parent_id: 'std-9th-full', level: 'unit', title_ta: 'இயல் 8: அறம், தத்துவம் (பெரியாரின் சிந்தனைகள்)', title_en: 'Iyal 8: Ethics & Philosophy (Periyar)', order_index: 8, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i9', parent_id: 'std-9th-full', level: 'unit', title_ta: 'இயல் 9: மனிதம், ஆளுமை (தனிநாயக அடிகள்)', title_en: 'Iyal 9: Humanity & Personality (Thaninayagam)', order_index: 9, exam_ids: EXAM_IDS, is_active: true },
];

const LESSON_NODES_6_TO_9 = [
  // Iyal 6
  { id: 'std-9-i6-l1', parent_id: 'std-9-i6', level: 'lesson', title_ta: 'இயந்திரங்களும் இணையவழிப் பயன்பாடும் (உரைநடை)', title_en: 'Iyandhirangalum Inaiyavazhi Payanpaadum', order_index: 1, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i6-l2', parent_id: 'std-9-i6', level: 'lesson', title_ta: 'ஓ, என் சமகாலத் தோழர்களே! (வைரமுத்து)', title_en: 'O, En Samakaala Thozhargale! (Vairamuthu)', order_index: 2, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i6-l3', parent_id: 'std-9-i6', level: 'lesson', title_ta: 'நாச்சியார் திருமொழி (ஆண்டாள்)', title_en: 'Naachiyar Thirumozhi (Aandaal)', order_index: 3, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i6-l4', parent_id: 'std-9-i6', level: 'lesson', title_ta: 'விண்ணையும் சாடுவோம் (மயில்சாமி அண்ணாதுரை)', title_en: 'Vinnaiyum Saaduvom (Mayilsamy Annadurai)', order_index: 4, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i6-l5', parent_id: 'std-9-i6', level: 'lesson', title_ta: 'புணர்ச்சி (இலக்கணம்)', title_en: 'Punarchi (Grammar)', order_index: 5, exam_ids: EXAM_IDS, is_active: true },

  // Iyal 7
  { id: 'std-9-i7-l1', parent_id: 'std-9-i7', level: 'lesson', title_ta: 'இந்திய தேசிய இராணுவத்தில் தமிழர் பங்கு (உரைநடை)', title_en: 'Indian National Army Tamil Role', order_index: 1, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i7-l2', parent_id: 'std-9-i7', level: 'lesson', title_ta: 'சீவக சிந்தாமணி (திருத்தக்கதேவர்)', title_en: 'Seevaka Chinthamani (Thirutakkadevar)', order_index: 2, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i7-l3', parent_id: 'std-9-i7', level: 'lesson', title_ta: 'முத்தொள்ளாயிரம்', title_en: 'Muthollayiram', order_index: 3, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i7-l4', parent_id: 'std-9-i7', level: 'lesson', title_ta: 'ஆகுபெயர் (இலக்கணம்)', title_en: 'Aagupeyar (Grammar)', order_index: 4, exam_ids: EXAM_IDS, is_active: true },

  // Iyal 8
  { id: 'std-9-i8-l1', parent_id: 'std-9-i8', level: 'lesson', title_ta: 'பெரியாரின் சிந்தனைகள் (உரைநடை)', title_en: 'Periyarin Sinthanaigal', order_index: 1, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i8-l2', parent_id: 'std-9-i8', level: 'lesson', title_ta: 'ஒளியின் அழைப்பு (ந. பிச்சமூர்த்தி)', title_en: 'Oliyin Azhaippu (Na. Pitchamurthi)', order_index: 2, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i8-l3', parent_id: 'std-9-i8', level: 'lesson', title_ta: 'யசோதர காவியம்', title_en: 'Yasodhara Kaviyam', order_index: 3, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i8-l4', parent_id: 'std-9-i8', level: 'lesson', title_ta: 'மகனுக்கு எழுதிய கடிதம் (நா. முத்துக்குமார்)', title_en: 'Maganukku Ezhuthiya Kaditham (Na. Muthukumar)', order_index: 4, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i8-l5', parent_id: 'std-9-i8', level: 'lesson', title_ta: 'யாப்பிலக்கணம் (யாப்பின் உறுப்புகள் - இலக்கணம்)', title_en: 'Yappilakkanam (Grammar - Prosody)', order_index: 5, exam_ids: EXAM_IDS, is_active: true },

  // Iyal 9
  { id: 'std-9-i9-l1', parent_id: 'std-9-i9', level: 'lesson', title_ta: 'விரிவாகும் ஆளுமை (தனிநாயக அடிகள்)', title_en: 'Virivaagum Aalumai (Thaninayagam Adigal)', order_index: 1, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i9-l2', parent_id: 'std-9-i9', level: 'lesson', title_ta: 'அக்கறை (கல்யாண்ஜி)', title_en: 'Akkarai (Kalyanji)', order_index: 2, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i9-l3', parent_id: 'std-9-i9', level: 'lesson', title_ta: 'குறுந்தொகை (பாலைத் திணை)', title_en: 'Kurunthogai', order_index: 3, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i9-l4', parent_id: 'std-9-i9', level: 'lesson', title_ta: 'புயலிலே ஒரு தோணி (ப. சிங்காரம்)', title_en: 'Puyalile Oru Thoni (P. Singaram)', order_index: 4, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i9-l5', parent_id: 'std-9-i9', level: 'lesson', title_ta: 'அணியிலக்கணம் (இலக்கணம்)', title_en: 'Aniyilakkanam (Grammar - Figures of Speech)', order_index: 5, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-9-i9-l6', parent_id: 'std-9-i9', level: 'lesson', title_ta: 'திருக்குறள்', title_en: 'Thirukkural', order_index: 6, exam_ids: EXAM_IDS, is_active: true },
];

const IYAL_FILES = [
  { file: 'Question Bank/Tamil/Standard_9/9th_Tamil_Iyal_1.jsonl', unitId: 'std-9-i1', iyalNum: 1 },
  { file: 'Question Bank/Tamil/Standard_9/9th_Tamil_Iyal_2.jsonl', unitId: 'std-9-i2', iyalNum: 2 },
  { file: 'Question Bank/Tamil/Standard_9/9th_Tamil_Iyal_3.jsonl', unitId: 'std-9-i3', iyalNum: 3 },
  { file: 'Question Bank/Tamil/Standard_9/9th_Tamil_Iyal_4.jsonl', unitId: 'std-9-i4', iyalNum: 4 },
  { file: 'Question Bank/Tamil/Standard_9/9th_Tamil_Iyal_5.jsonl', unitId: 'std-9-i5', iyalNum: 5 },
  { file: 'Question Bank/Tamil/Standard_9/9th_Tamil_Iyal_6.jsonl', unitId: 'std-9-i6', iyalNum: 6 },
  { file: 'Question Bank/Tamil/Standard_9/9th_Tamil_Iyal_7.jsonl', unitId: 'std-9-i7', iyalNum: 7 },
  { file: 'Question Bank/Tamil/Standard_9/9th_Tamil_Iyal_8.jsonl', unitId: 'std-9-i8', iyalNum: 8 },
  { file: 'Question Bank/Tamil/Standard_9/9th_Tamil_Iyal_9.jsonl', unitId: 'std-9-i9', iyalNum: 9 },
];

const THANNEER_IDS = new Set([
  '9th-u2-q097', '9th-u2-q098', '9th-u2-q099', '9th-u2-q100',
  '9th-u2-q101', '9th-u2-q102', '9th-u2-q103', '9th-u2-q104', '9th-u2-q107',
]);

const LESSON_MAP = {
  // Iyal 1 (note: syllabus_nodes has l1=Tamilvidu Thoothu, l2=Dravida Mozhi)
  'lesson-01-dravida-mozhi-kudumbam': 'std-9-i1-l2',
  'lesson-02-tamilvidu-thoothu': 'std-9-i1-l1',
  'lesson-03-tamiloviyam': 'std-9-i1-l3',
  'lesson-04-aaram-thinai': 'std-9-i1-l4',
  'lesson-05-eluthu-alapedai': 'std-9-i1-l5',
  'lesson-06-iyal1-eval-pyq': 'std-9-i1-l5',

  // Iyal 2
  'lesson-01-neerindri-amaiyaadhu-ulagu': 'std-9-i2-l1',
  'lesson-02-periyapuranam': 'std-9-i2-l2',
  'lesson-04-pagupadha-uruppilakkanam': 'std-9-i2-l5',
  'lesson-05-evaluation-and-pyq': 'std-9-i2-l5',

  // Iyal 3
  'lesson-01-eru-thazhuvuthal': 'std-9-i3-l1',
  'lesson-02-manimekalai': 'std-9-i3-l2',
  'lesson-03-thiruppavai-thiruvempavai': 'std-9-i3-l3',
  'lesson-04-thodar-aagupeyar': 'std-9-i3-l5',
  'lesson-05-thirukkural-pyq': 'std-9-i3-l6',

  // Iyal 4
  'lesson-01-kalviyil-sirantha-pengal': 'std-9-i4-l1',
  '9th-tamil-u4-l2': 'std-9-i4-l2',
  '9th-tamil-u4-l3': 'std-9-i4-l3',
  '9th-tamil-u4-l4': 'std-9-i4-l4',
  '9th-tamil-u4-l5': 'std-9-i4-l5',
  '9th-tamil-u4-l6': 'std-9-i4-l5',

  // Iyal 5
  '9th-tamil-u5-l1': 'std-9-i5-l1',
  '9th-tamil-u5-l2': 'std-9-i5-l2',
  '9th-tamil-u5-l3': 'std-9-i5-l3',
  '9th-tamil-u5-l4': 'std-9-i5-l4',
  '9th-tamil-u5-l5': 'std-9-i5-l5',
  '9th-tamil-u5-l6': 'std-9-i5-l4',

  // Iyal 6
  '9th-tamil-u6-l1': 'std-9-i6-l1',
  '9th-tamil-u6-l2': 'std-9-i6-l2',
  '9th-tamil-u6-l3': 'std-9-i6-l3',
  '9th-tamil-u6-l4': 'std-9-i6-l4',
  '9th-tamil-u6-l5': 'std-9-i6-l5',
  '9th-tamil-u6-l6': 'std-9-i6-l5',

  // Iyal 7
  '9th-tamil-u7-l1': 'std-9-i7-l1',
  '9th-tamil-u7-l2': 'std-9-i7-l2',
  '9th-tamil-u7-l3': 'std-9-i7-l3',
  '9th-tamil-u7-l4': 'std-9-i7-l4',
  '9th-tamil-u7-l5': 'std-9-i7-l4',

  // Iyal 8
  '9th-tamil-u8-l1': 'std-9-i8-l1',
  '9th-tamil-u8-l2': 'std-9-i8-l2',
  '9th-tamil-u8-l3': 'std-9-i8-l3',
  '9th-tamil-u8-l4': 'std-9-i8-l4',
  '9th-tamil-u8-l4b': 'std-9-i8-l4',
  '9th-tamil-u8-l5': 'std-9-i8-l5',
  '9th-tamil-u8-l6': 'std-9-i8-l5',

  // Iyal 9
  '9th-tamil-u9-l1': 'std-9-i9-l1',
  '9th-tamil-u9-l2': 'std-9-i9-l2',
  '9th-tamil-u9-l3': 'std-9-i9-l3',
  '9th-tamil-u9-l4': 'std-9-i9-l4',
  '9th-tamil-u9-l5': 'std-9-i9-l5',
  '9th-tamil-u9-l6': 'std-9-i9-l5',
  '9th-tamil-u9-l7': 'std-9-i9-l6',
};

async function main() {
  // 1. Fix unit order_index and replace/upsert lesson nodes for Iyals 6..9
  const { error: uErr } = await supabase.from('syllabus_nodes').upsert(UNIT_UPDATES, { onConflict: 'id' });
  if (uErr) throw uErr;

  // Delete stale lesson nodes under i6..i9 before upserting clean ones
  const { error: delErr } = await supabase
    .from('syllabus_nodes')
    .delete()
    .in('parent_id', ['std-9-i6', 'std-9-i7', 'std-9-i8', 'std-9-i9'])
    .eq('level', 'lesson');
  if (delErr) throw delErr;

  const { error: insErr } = await supabase.from('syllabus_nodes').upsert(LESSON_NODES_6_TO_9, { onConflict: 'id' });
  if (insErr) throw insErr;
  console.log('Synced syllabus_nodes for Standard 9 Iyals 6-9.');

  const { data: lessonNodes, error: nodeErr } = await supabase
    .from('syllabus_nodes')
    .select('id, parent_id, level, title_ta, title_en, order_index')
    .ilike('id', 'std-9-%')
    .eq('level', 'lesson')
    .order('parent_id')
    .order('order_index');
  if (nodeErr) throw nodeErr;
  const nodeMap = new Map(lessonNodes.map((n) => [n.id, n]));

  const allUpdates = [];
  const lessonQIds = new Map();

  for (const { file, unitId } of IYAL_FILES) {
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
      let targetLessonId = null;

      if (oldLessonId === 'lesson-03-purananuru-thanneer') {
        targetLessonId = THANNEER_IDS.has(q.id) ? 'std-9-i2-l4' : 'std-9-i2-l3';
      } else {
        targetLessonId = LESSON_MAP[oldLessonId] || (nodeMap.has(oldLessonId) ? oldLessonId : null);
      }

      if (!targetLessonId || !nodeMap.has(targetLessonId)) {
        throw new Error(`Unmapped lesson_id "${oldLessonId}" for question ${q.id} in ${file}`);
      }

      const newSyllabus = {
        ...(q.syllabus || {}),
        class: '9',
        class_id: 'std-9th',
        subject_id: 'general_tamil',
        term: 'full_year',
        term_id: 'std-9th-full',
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

  const CHUNK = 25;
  let updated = 0;
  for (let i = 0; i < allUpdates.length; i += CHUNK) {
    const slice = allUpdates.slice(i, i + CHUNK);
    const results = await Promise.all(
      slice.map((item) =>
        supabase.from('questions').update({ syllabus: item.syllabus }).eq('id', item.id)
      )
    );
    for (const r of results) {
      if (r.error) throw r.error;
    }
    updated += slice.length;
    if (updated % 300 === 0 || updated === allUpdates.length) {
      console.log(`  Supabase questions updated: ${updated}/${allUpdates.length}`);
    }
  }

  const templates = [];
  for (const [lessonId, qIds] of lessonQIds.entries()) {
    const node = nodeMap.get(lessonId);
    const iyalMatch = lessonId.match(/std-9-i(\d+)-l\d+/);
    const iyalNum = iyalMatch ? iyalMatch[1] : '?';
    templates.push({
      id: `TEST-${node.id.toUpperCase()}`,
      title_en: `9th Std (Unit ${iyalNum}) - ${node.title_en} (${qIds.length} Qs)`,
      title_ta: `9-ஆம் வகுப்பு (இயல் ${iyalNum}): ${node.title_ta} (${qIds.length} வினாக்கள்)`,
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

