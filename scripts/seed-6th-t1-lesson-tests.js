const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.join(__dirname, '..', '.env.local') });
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function run() {
  console.log('Generating Lesson-wise Test Templates for 6th Standard Term 1...');

  const { data: lessonNodes, error: nErr } = await supabase
    .from('syllabus_nodes')
    .select('id, parent_id, title_ta, title_en, order_index')
    .eq('level', 'lesson')
    .ilike('id', 'std-6-t1-%')
    .order('id');

  if (nErr || !lessonNodes) {
    console.error('Failed to fetch lesson nodes:', nErr);
    process.exit(1);
  }

  const { data: qs, error: qErr } = await supabase
    .from('questions')
    .select('id, syllabus')
    .eq('syllabus->>class', '6')
    .eq('syllabus->>term', '1')
    .order('id');

  if (qErr || !qs) {
    console.error('Failed to fetch 6th Term 1 questions:', qErr);
    process.exit(1);
  }

  const byLesson = new Map();
  for (const q of qs) {
    const lid = q.syllabus?.lesson_id;
    if (!lid) continue;
    if (!byLesson.has(lid)) byLesson.set(lid, []);
    byLesson.get(lid).push(q.id);
  }

  const templates = [];
  for (const node of lessonNodes) {
    const qIds = byLesson.get(node.id) || [];
    if (qIds.length === 0) {
      console.warn(`⚠ No questions found for lesson ${node.id} (${node.title_ta})`);
      continue;
    }

    const iyalMatch = node.parent_id?.match(/i(\d+)/i);
    const iyalNum = iyalMatch ? iyalMatch[1] : '';

    templates.push({
      id: `TEST-${node.id.toUpperCase()}`,
      title_en: `6th Std Term 1 (Unit ${iyalNum}) - ${node.title_en} (${qIds.length} Qs)`,
      title_ta: `6-ஆம் வகுப்பு (பருவம் 1 - இயல் ${iyalNum}): ${node.title_ta} (${qIds.length} வினாக்கள்)`,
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

  const { error: upErr } = await supabase.from('test_templates').upsert(templates);
  if (upErr) {
    console.error('Error upserting lesson tests:', upErr);
    process.exit(1);
  }

  console.log(`✔ Successfully created/updated ${templates.length} Lesson-wise Test Templates for 6th Term 1!`);
  templates.forEach((t) => console.log(`  - ${t.id}: ${t.question_count} Qs | ${t.title_ta}`));
}

run();

