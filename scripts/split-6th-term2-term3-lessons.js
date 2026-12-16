const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.join(__dirname, '..', '.env.local') });
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Explicit classification for Term 2 (224 Qs) + Term 3 (308 Qs) = 532 Qs
const LESSON_MAP = {
  // =========================================================================
  // 6TH TERM 2 - IYAL 1 (std-6-t2-i1) : 112 Qs
  // =========================================================================
  // l1: ஆசாரக்கோவை
  '6th-t2-u1-001': 'std-6-t2-i1-l1',
  '6th-t2-u1-002': 'std-6-t2-i1-l1',
  '6th-t2-u1-003': 'std-6-t2-i1-l1',
  '6th-t2-u1-004': 'std-6-t2-i1-l1',
  '6th-t2-u1-005': 'std-6-t2-i1-l1',
  '6th-t2-u1-006': 'std-6-t2-i1-l1',
  '6th-t2-u1-008': 'std-6-t2-i1-l1',
  '6th-t2-u1-009': 'std-6-t2-i1-l1',
  '6th-t2-u1-010': 'std-6-t2-i1-l1',
  '6th-t2-u1-011': 'std-6-t2-i1-l1',
  '6th-t2-u1-012': 'std-6-t2-i1-l1',
  '6th-t2-u1-088': 'std-6-t2-i1-l1',

  // l2: கண்மணியே கண்ணுறங்கு
  '6th-t2-u1-013': 'std-6-t2-i1-l2',
  '6th-t2-u1-014': 'std-6-t2-i1-l2',
  '6th-t2-u1-015': 'std-6-t2-i1-l2',
  '6th-t2-u1-017': 'std-6-t2-i1-l2',
  '6th-t2-u1-018': 'std-6-t2-i1-l2',
  '6th-t2-u1-019': 'std-6-t2-i1-l2',
  '6th-t2-u1-020': 'std-6-t2-i1-l2',
  '6th-t2-u1-021': 'std-6-t2-i1-l2',
  '6th-t2-u1-022': 'std-6-t2-i1-l2',
  '6th-t2-u1-023': 'std-6-t2-i1-l2',

  // l3: தமிழர் பெருவிழா
  '6th-t2-u1-024': 'std-6-t2-i1-l3',
  '6th-t2-u1-025': 'std-6-t2-i1-l3',
  '6th-t2-u1-026': 'std-6-t2-i1-l3',
  '6th-t2-u1-035': 'std-6-t2-i1-l3',
  '6th-t2-u1-036': 'std-6-t2-i1-l3',
  '6th-t2-u1-037': 'std-6-t2-i1-l3',
  '6th-t2-u1-038': 'std-6-t2-i1-l3',
  '6th-t2-u1-039': 'std-6-t2-i1-l3',
  '6th-t2-u1-040': 'std-6-t2-i1-l3',
  '6th-t2-u1-041': 'std-6-t2-i1-l3',
  '6th-t2-u1-042': 'std-6-t2-i1-l3',
  '6th-t2-u1-043': 'std-6-t2-i1-l3',
  '6th-t2-u1-044': 'std-6-t2-i1-l3',
  '6th-t2-u1-045': 'std-6-t2-i1-l3',
  '6th-t2-u1-046': 'std-6-t2-i1-l3',
  '6th-t2-u1-047': 'std-6-t2-i1-l3',
  '6th-t2-u1-048': 'std-6-t2-i1-l3',
  '6th-t2-u1-049': 'std-6-t2-i1-l3',
  '6th-t2-u1-051': 'std-6-t2-i1-l3',
  '6th-t2-u1-052': 'std-6-t2-i1-l3',
  '6th-t2-u1-053': 'std-6-t2-i1-l3',
  '6th-t2-u1-054': 'std-6-t2-i1-l3',
  '6th-t2-u1-055': 'std-6-t2-i1-l3',
  '6th-t2-u1-056': 'std-6-t2-i1-l3',
  '6th-t2-u1-057': 'std-6-t2-i1-l3',
  '6th-t2-u1-089': 'std-6-t2-i1-l3',
  '6th-t2-u1-090': 'std-6-t2-i1-l3',

  // l4: அறிவுசால் ஔவையார்
  '6th-t2-u1-007': 'std-6-t2-i1-l4',
  '6th-t2-u1-016': 'std-6-t2-i1-l4',
  '6th-t2-u1-058': 'std-6-t2-i1-l4',
  '6th-t2-u1-059': 'std-6-t2-i1-l4',
  '6th-t2-u1-060': 'std-6-t2-i1-l4',

  // l5: மொழி இறுதி எழுத்துகள் (மற்றும் கலைச்சொற்கள்)
  '6th-t2-u1-027': 'std-6-t2-i1-l5',
  '6th-t2-u1-034': 'std-6-t2-i1-l5',
  '6th-t2-u1-050': 'std-6-t2-i1-l5',
  '6th-t2-u1-061': 'std-6-t2-i1-l5',
  '6th-t2-u1-062': 'std-6-t2-i1-l5',
  '6th-t2-u1-063': 'std-6-t2-i1-l5',
  '6th-t2-u1-064': 'std-6-t2-i1-l5',
  '6th-t2-u1-065': 'std-6-t2-i1-l5',
  '6th-t2-u1-066': 'std-6-t2-i1-l5',
  '6th-t2-u1-067': 'std-6-t2-i1-l5',
  '6th-t2-u1-068': 'std-6-t2-i1-l5',
  '6th-t2-u1-069': 'std-6-t2-i1-l5',
  '6th-t2-u1-070': 'std-6-t2-i1-l5',
  '6th-t2-u1-071': 'std-6-t2-i1-l5',
  '6th-t2-u1-072': 'std-6-t2-i1-l5',
  '6th-t2-u1-073': 'std-6-t2-i1-l5',
  '6th-t2-u1-074': 'std-6-t2-i1-l5',
  '6th-t2-u1-075': 'std-6-t2-i1-l5',
  '6th-t2-u1-076': 'std-6-t2-i1-l5',
  '6th-t2-u1-077': 'std-6-t2-i1-l5',
  '6th-t2-u1-078': 'std-6-t2-i1-l5',
  '6th-t2-u1-079': 'std-6-t2-i1-l5',
  '6th-t2-u1-080': 'std-6-t2-i1-l5',
  '6th-t2-u1-081': 'std-6-t2-i1-l5',
  '6th-t2-u1-082': 'std-6-t2-i1-l5',
  '6th-t2-u1-083': 'std-6-t2-i1-l5',
  '6th-t2-u1-084': 'std-6-t2-i1-l5',
  '6th-t2-u1-085': 'std-6-t2-i1-l5',
  '6th-t2-u1-086': 'std-6-t2-i1-l5',
  '6th-t2-u1-087': 'std-6-t2-i1-l5',

  // l6: திருக்குறள்
  '6th-t2-u1-028': 'std-6-t2-i1-l6',
  '6th-t2-u1-029': 'std-6-t2-i1-l6',
  '6th-t2-u1-030': 'std-6-t2-i1-l6',
  '6th-t2-u1-031': 'std-6-t2-i1-l6',
  '6th-t2-u1-032': 'std-6-t2-i1-l6',
  '6th-t2-u1-033': 'std-6-t2-i1-l6',
  '6th-t2-u1-091': 'std-6-t2-i1-l6',
  '6th-t2-u1-092': 'std-6-t2-i1-l6',
  '6th-t2-u1-093': 'std-6-t2-i1-l6',
  '6th-t2-u1-094': 'std-6-t2-i1-l6',
  '6th-t2-u1-095': 'std-6-t2-i1-l6',
  '6th-t2-u1-096': 'std-6-t2-i1-l6',
  '6th-t2-u1-097': 'std-6-t2-i1-l6',
  '6th-t2-u1-098': 'std-6-t2-i1-l6',
  '6th-t2-u1-099': 'std-6-t2-i1-l6',
  '6th-t2-u1-100': 'std-6-t2-i1-l6',
  '6th-t2-u1-101': 'std-6-t2-i1-l6',
  '6th-t2-u1-102': 'std-6-t2-i1-l6',
  '6th-t2-u1-103': 'std-6-t2-i1-l6',
  '6th-t2-u1-104': 'std-6-t2-i1-l6',
  '6th-t2-u1-105': 'std-6-t2-i1-l6',
  '6th-t2-u1-106': 'std-6-t2-i1-l6',
  '6th-t2-u1-107': 'std-6-t2-i1-l6',
  '6th-t2-u1-108': 'std-6-t2-i1-l6',
  '6th-t2-u1-109': 'std-6-t2-i1-l6',
  '6th-t2-u1-110': 'std-6-t2-i1-l6',
  '6th-t2-u1-111': 'std-6-t2-i1-l6',
  '6th-t2-u1-112': 'std-6-t2-i1-l6',

  // =========================================================================
  // 6TH TERM 2 - IYAL 2 (std-6-t2-i2) : 112 Qs
  // =========================================================================
  // l1: நானிலம் படைத்தவன்
  '6th-t2-u2-001': 'std-6-t2-i2-l1',
  '6th-t2-u2-002': 'std-6-t2-i2-l1',
  '6th-t2-u2-003': 'std-6-t2-i2-l1',
  '6th-t2-u2-004': 'std-6-t2-i2-l1',
  '6th-t2-u2-005': 'std-6-t2-i2-l1',
  '6th-t2-u2-006': 'std-6-t2-i2-l1',
  '6th-t2-u2-007': 'std-6-t2-i2-l1',
  '6th-t2-u2-008': 'std-6-t2-i2-l1',
  '6th-t2-u2-009': 'std-6-t2-i2-l1',
  '6th-t2-u2-010': 'std-6-t2-i2-l1',
  '6th-t2-u2-011': 'std-6-t2-i2-l1',
  '6th-t2-u2-012': 'std-6-t2-i2-l1',
  '6th-t2-u2-013': 'std-6-t2-i2-l1',

  // l2: கடலோடு விளையாடு
  '6th-t2-u2-015': 'std-6-t2-i2-l2',
  '6th-t2-u2-016': 'std-6-t2-i2-l2',
  '6th-t2-u2-017': 'std-6-t2-i2-l2',
  '6th-t2-u2-018': 'std-6-t2-i2-l2',
  '6th-t2-u2-019': 'std-6-t2-i2-l2',
  '6th-t2-u2-020': 'std-6-t2-i2-l2',
  '6th-t2-u2-021': 'std-6-t2-i2-l2',
  '6th-t2-u2-022': 'std-6-t2-i2-l2',
  '6th-t2-u2-023': 'std-6-t2-i2-l2',
  '6th-t2-u2-024': 'std-6-t2-i2-l2',
  '6th-t2-u2-025': 'std-6-t2-i2-l2',
  '6th-t2-u2-026': 'std-6-t2-i2-l2',
  '6th-t2-u2-027': 'std-6-t2-i2-l2',
  '6th-t2-u2-028': 'std-6-t2-i2-l2',
  '6th-t2-u2-080': 'std-6-t2-i2-l2',

  // l3: வளரும் வணிகம்
  '6th-t2-u2-014': 'std-6-t2-i2-l3',
  '6th-t2-u2-029': 'std-6-t2-i2-l3',
  '6th-t2-u2-030': 'std-6-t2-i2-l3',
  '6th-t2-u2-031': 'std-6-t2-i2-l3',
  '6th-t2-u2-032': 'std-6-t2-i2-l3',
  '6th-t2-u2-033': 'std-6-t2-i2-l3',
  '6th-t2-u2-034': 'std-6-t2-i2-l3',
  '6th-t2-u2-035': 'std-6-t2-i2-l3',
  '6th-t2-u2-036': 'std-6-t2-i2-l3',
  '6th-t2-u2-037': 'std-6-t2-i2-l3',
  '6th-t2-u2-038': 'std-6-t2-i2-l3',
  '6th-t2-u2-039': 'std-6-t2-i2-l3',
  '6th-t2-u2-040': 'std-6-t2-i2-l3',
  '6th-t2-u2-041': 'std-6-t2-i2-l3',
  '6th-t2-u2-042': 'std-6-t2-i2-l3',
  '6th-t2-u2-043': 'std-6-t2-i2-l3',
  '6th-t2-u2-044': 'std-6-t2-i2-l3',
  '6th-t2-u2-045': 'std-6-t2-i2-l3',
  '6th-t2-u2-046': 'std-6-t2-i2-l3',
  '6th-t2-u2-047': 'std-6-t2-i2-l3',
  '6th-t2-u2-048': 'std-6-t2-i2-l3',
  '6th-t2-u2-049': 'std-6-t2-i2-l3',
  '6th-t2-u2-081': 'std-6-t2-i2-l3',
  '6th-t2-u2-082': 'std-6-t2-i2-l3',
  '6th-t2-u2-083': 'std-6-t2-i2-l3',

  // l4: உழைப்பே மூலதனம்
  '6th-t2-u2-050': 'std-6-t2-i2-l4',
  '6th-t2-u2-051': 'std-6-t2-i2-l4',
  '6th-t2-u2-052': 'std-6-t2-i2-l4',
  '6th-t2-u2-053': 'std-6-t2-i2-l4',

  // l5: இன எழுத்துகள்
  '6th-t2-u2-054': 'std-6-t2-i2-l5',
  '6th-t2-u2-055': 'std-6-t2-i2-l5',
  '6th-t2-u2-056': 'std-6-t2-i2-l5',
  '6th-t2-u2-057': 'std-6-t2-i2-l5',
  '6th-t2-u2-058': 'std-6-t2-i2-l5',
  '6th-t2-u2-059': 'std-6-t2-i2-l5',
  '6th-t2-u2-060': 'std-6-t2-i2-l5',
  '6th-t2-u2-061': 'std-6-t2-i2-l5',
  '6th-t2-u2-062': 'std-6-t2-i2-l5',
  '6th-t2-u2-063': 'std-6-t2-i2-l5',
  '6th-t2-u2-064': 'std-6-t2-i2-l5',
  '6th-t2-u2-065': 'std-6-t2-i2-l5',
  '6th-t2-u2-066': 'std-6-t2-i2-l5',
  '6th-t2-u2-067': 'std-6-t2-i2-l5',
  '6th-t2-u2-068': 'std-6-t2-i2-l5',
  '6th-t2-u2-069': 'std-6-t2-i2-l5',
  '6th-t2-u2-070': 'std-6-t2-i2-l5',
  '6th-t2-u2-071': 'std-6-t2-i2-l5',
  '6th-t2-u2-072': 'std-6-t2-i2-l5',
  '6th-t2-u2-073': 'std-6-t2-i2-l5',
  '6th-t2-u2-074': 'std-6-t2-i2-l5',
  '6th-t2-u2-075': 'std-6-t2-i2-l5',
  '6th-t2-u2-076': 'std-6-t2-i2-l5',
  '6th-t2-u2-077': 'std-6-t2-i2-l5',
  '6th-t2-u2-078': 'std-6-t2-i2-l5',
  '6th-t2-u2-079': 'std-6-t2-i2-l5',
  '6th-t2-u2-084': 'std-6-t2-i2-l5',

  // l6: திருக்குறள் (085..112)
};

for (let i = 85; i <= 112; i++) {
  LESSON_MAP[`6th-t2-u2-${String(i).padStart(3, '0')}`] = 'std-6-t2-i2-l6';
}

// =========================================================================
// 6TH TERM 3 (308 Qs) - classified deterministically via source.reference
// =========================================================================
function classifyTerm3(q) {
  const ref = q.source?.reference || '';
  if (q.id.startsWith('6th-t3-u1-')) {
    if (ref.includes('பாரதம் அன்றைய நாற்றங்கால்')) return 'std-6-t3-i1-l1';
    if (ref.includes('பாஞ்சை வளம்')) return 'std-6-t3-i1-l2';
    if (ref.includes('தமிழ்நாட்டில் காந்தி')) return 'std-6-t3-i1-l3';
    if (ref.includes('வேலுநாச்சியார்')) return 'std-6-t3-i1-l4';
    if (q.id === '6th-t3-u1-110') return 'std-6-t3-i1-l3';
    if (q.id === '6th-t3-u1-111') return 'std-6-t3-i1-l4';
    return 'std-6-t3-i1-l5'; // சுட்டு & வினா எழுத்துகள் + கலைச்சொற்கள்
  }
  if (q.id.startsWith('6th-t3-u2-')) {
    if (ref.includes('பராபரக் கண்ணி')) return 'std-6-t3-i2-l1';
    if (ref.includes('நிலம் பொது')) return 'std-6-t3-i2-l2';
    if (ref.includes('பாதம்')) return 'std-6-t3-i2-l3';
    if (ref.includes('திருக்குறள்')) return 'std-6-t3-i2-l5';
    return 'std-6-t3-i2-l4'; // நால்வகைச் சொற்கள் & மொழியை ஆள்வோம்
  }
  if (q.id.startsWith('6th-t3-u3-')) {
    if (ref.includes('ஆசிய ஜோதி')) return 'std-6-t3-i3-l1';
    if (ref.includes('இளைய தோழனுக்கு')) return 'std-6-t3-i3-l2';
    if (ref.includes('மனிதநேயம்')) return 'std-6-t3-i3-l3';
    if (ref.includes('முடிவில் ஒரு தொடக்கம்')) return 'std-6-t3-i3-l4';
    if (ref.includes('திருக்குறள்')) return 'std-6-t3-i3-l6';
    return 'std-6-t3-i3-l5'; // பெயர்ச்சொல் & கலைச்சொற்கள்
  }
  return null;
}

const UNIT_MAP = {
  '6th-t2-u1': 'std-6-t2-i1',
  '6th-t2-u2': 'std-6-t2-i2',
  '6th-t3-u1': 'std-6-t3-i1',
  '6th-t3-u2': 'std-6-t3-i2',
  '6th-t3-u3': 'std-6-t3-i3',
};

function processJsonlFile(filePath, termNum) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);
  let count = 0;

  const updated = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) return line;
    const q = JSON.parse(trimmed);
    const lessonId = LESSON_MAP[q.id] || classifyTerm3(q);
    if (!lessonId) return line;

    const unitPrefix = q.id.slice(0, 9);
    q.syllabus = {
      ...(q.syllabus || {}),
      class: '6',
      class_id: 'std-6th',
      subject_id: 'general_tamil',
      term: String(termNum),
      term_id: `std-6th-term-${termNum}`,
      unit_id: UNIT_MAP[unitPrefix] || q.syllabus?.unit_id,
      lesson_id: lessonId,
    };
    LESSON_MAP[q.id] = lessonId; // Record for DB sync
    count++;
    return JSON.stringify(q);
  });

  fs.writeFileSync(filePath, updated.join('\n'), 'utf8');
  return count;
}

async function run() {
  const base6 = path.join(__dirname, '..', 'Question Bank', 'Tamil', 'Standard_6');

  const files = [
    { path: path.join(base6, 'Term_2', '6th_Tamil_Term_2_Iyal_1.jsonl'), term: 2 },
    { path: path.join(base6, 'Term_2', '6th_Tamil_Term_2_Iyal_2.jsonl'), term: 2 },
    { path: path.join(base6, 'Term_2', '6th_Tamil_Term_2_Complete.jsonl'), term: 2 },
    { path: path.join(base6, 'Term_3', '6th_Tamil_Term_3_Iyal_1.jsonl'), term: 3 },
    { path: path.join(base6, 'Term_3', '6th_Tamil_Term_3_Iyal_2.jsonl'), term: 3 },
    { path: path.join(base6, 'Term_3', '6th_Tamil_Term_3_Iyal_3.jsonl'), term: 3 },
    { path: path.join(base6, 'Term_3', '6th_Tamil_Term_3_Complete.jsonl'), term: 3 },
  ];

  for (const f of files) {
    const c = processJsonlFile(f.path, f.term);
    console.log(`Updated ${c} questions in ${path.basename(f.path)}`);
  }

  const allIds = Object.keys(LESSON_MAP);
  console.log(`\nTotal mapped IDs (Term 2 + Term 3): ${allIds.length}`);

  const dist = {};
  for (const lid of Object.values(LESSON_MAP)) {
    dist[lid] = (dist[lid] || 0) + 1;
  }
  console.log('Distribution per lesson:', dist);

  // Update Supabase questions table in chunks of 100 fetch / 25 concurrent updates
  console.log('\nUpdating Supabase questions table...');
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
  for (let i = 0; i < dbRows.length; i += 25) {
    const chunk = dbRows.slice(i, i + 25);
    await Promise.all(
      chunk.map(async (row) => {
        const lid = LESSON_MAP[row.id];
        if (!lid) return;
        const termNum = row.id.startsWith('6th-t2-') ? '2' : '3';
        const nextSyllabus = {
          ...(row.syllabus || {}),
          class: '6',
          class_id: 'std-6th',
          subject_id: 'general_tamil',
          term: termNum,
          term_id: `std-6th-term-${termNum}`,
          unit_id: UNIT_MAP[row.id.slice(0, 9)] || row.syllabus?.unit_id,
          lesson_id: lid,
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

  // Generate 28 Lesson-wise chapter_quiz templates for Term 2 & Term 3
  console.log('\nCreating Lesson-wise Test Templates for Term 2 & Term 3...');
  const { data: lessonNodes } = await supabase
    .from('syllabus_nodes')
    .select('id, parent_id, title_ta, title_en')
    .eq('level', 'lesson')
    .or('id.ilike.std-6-t2-%,id.ilike.std-6-t3-%')
    .order('id');

  const qByLesson = new Map();
  for (const id of allIds.sort()) {
    const lid = LESSON_MAP[id];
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
    const isT2 = node.id.startsWith('std-6-t2-');
    const termNum = isT2 ? 2 : 3;
    const iyalMatch = node.parent_id?.match(/i(\d+)/i);
    const iyalLocal = iyalMatch ? parseInt(iyalMatch[1], 10) : 1;
    const iyalDisplay = isT2 ? iyalLocal + 3 : iyalLocal + 5;

    templates.push({
      id: `TEST-${node.id.toUpperCase()}`,
      title_en: `6th Std Term ${termNum} (Unit ${iyalDisplay}) - ${node.title_en} (${qIds.length} Qs)`,
      title_ta: `6-ஆம் வகுப்பு (பருவம் ${termNum} - இயல் ${iyalDisplay}): ${node.title_ta} (${qIds.length} வினாக்கள்)`,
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
  console.log(`✔ Successfully created/updated ${templates.length} Lesson-wise Test Templates for Term 2 & Term 3!`);
}

run();

