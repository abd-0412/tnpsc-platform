const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.join(__dirname, '..', '.env.local') });
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Explicit, verified 1-to-1 mapping of all 252 questions in 6th Standard Term 1
const LESSON_MAP = {
  // ================= IYAL 1 (84 Qs) =================
  // Lesson 1: இன்பத்தமிழ் (17 Qs)
  '6th-t1-u1-001': 'std-6-t1-i1-l1',
  '6th-t1-u1-003': 'std-6-t1-i1-l1',
  '6th-t1-u1-005': 'std-6-t1-i1-l1',
  '6th-t1-u1-006': 'std-6-t1-i1-l1',
  '6th-t1-u1-007': 'std-6-t1-i1-l1',
  '6th-t1-u1-009': 'std-6-t1-i1-l1',
  '6th-t1-u1-011': 'std-6-t1-i1-l1',
  '6th-t1-u1-013': 'std-6-t1-i1-l1',
  '6th-t1-u1-014': 'std-6-t1-i1-l1',
  '6th-t1-u1-015': 'std-6-t1-i1-l1',
  '6th-t1-u1-016': 'std-6-t1-i1-l1',
  '6th-t1-u1-017': 'std-6-t1-i1-l1',
  '6th-t1-u1-019': 'std-6-t1-i1-l1',
  '6th-t1-u1-020': 'std-6-t1-i1-l1',
  '6th-t1-u1-021': 'std-6-t1-i1-l1',
  '6th-t1-u1-025': 'std-6-t1-i1-l1',
  '6th-t1-u1-065': 'std-6-t1-i1-l1',

  // Lesson 2: வளர்தமிழ் (37 Qs)
  '6th-t1-u1-002': 'std-6-t1-i1-l2',
  '6th-t1-u1-004': 'std-6-t1-i1-l2',
  '6th-t1-u1-008': 'std-6-t1-i1-l2',
  '6th-t1-u1-012': 'std-6-t1-i1-l2',
  '6th-t1-u1-018': 'std-6-t1-i1-l2',
  '6th-t1-u1-022': 'std-6-t1-i1-l2',
  '6th-t1-u1-023': 'std-6-t1-i1-l2',
  '6th-t1-u1-024': 'std-6-t1-i1-l2',
  '6th-t1-u1-026': 'std-6-t1-i1-l2',
  '6th-t1-u1-027': 'std-6-t1-i1-l2',
  '6th-t1-u1-028': 'std-6-t1-i1-l2',
  '6th-t1-u1-029': 'std-6-t1-i1-l2',
  '6th-t1-u1-030': 'std-6-t1-i1-l2',
  '6th-t1-u1-031': 'std-6-t1-i1-l2',
  '6th-t1-u1-032': 'std-6-t1-i1-l2',
  '6th-t1-u1-033': 'std-6-t1-i1-l2',
  '6th-t1-u1-034': 'std-6-t1-i1-l2',
  '6th-t1-u1-035': 'std-6-t1-i1-l2',
  '6th-t1-u1-037': 'std-6-t1-i1-l2',
  '6th-t1-u1-038': 'std-6-t1-i1-l2',
  '6th-t1-u1-040': 'std-6-t1-i1-l2',
  '6th-t1-u1-041': 'std-6-t1-i1-l2',
  '6th-t1-u1-042': 'std-6-t1-i1-l2',
  '6th-t1-u1-044': 'std-6-t1-i1-l2',
  '6th-t1-u1-048': 'std-6-t1-i1-l2',
  '6th-t1-u1-052': 'std-6-t1-i1-l2',
  '6th-t1-u1-061': 'std-6-t1-i1-l2',
  '6th-t1-u1-062': 'std-6-t1-i1-l2',
  '6th-t1-u1-063': 'std-6-t1-i1-l2',
  '6th-t1-u1-067': 'std-6-t1-i1-l2',
  '6th-t1-u1-069': 'std-6-t1-i1-l2',
  '6th-t1-u1-074': 'std-6-t1-i1-l2',
  '6th-t1-u1-076': 'std-6-t1-i1-l2',
  '6th-t1-u1-078': 'std-6-t1-i1-l2',
  '6th-t1-u1-079': 'std-6-t1-i1-l2',
  '6th-t1-u1-080': 'std-6-t1-i1-l2',
  '6th-t1-u1-084': 'std-6-t1-i1-l2',

  // Lesson 3: ஒளி பிறந்தது (16 Qs)
  '6th-t1-u1-039': 'std-6-t1-i1-l3',
  '6th-t1-u1-043': 'std-6-t1-i1-l3',
  '6th-t1-u1-045': 'std-6-t1-i1-l3',
  '6th-t1-u1-046': 'std-6-t1-i1-l3',
  '6th-t1-u1-047': 'std-6-t1-i1-l3',
  '6th-t1-u1-049': 'std-6-t1-i1-l3',
  '6th-t1-u1-050': 'std-6-t1-i1-l3',
  '6th-t1-u1-051': 'std-6-t1-i1-l3',
  '6th-t1-u1-053': 'std-6-t1-i1-l3',
  '6th-t1-u1-054': 'std-6-t1-i1-l3',
  '6th-t1-u1-055': 'std-6-t1-i1-l3',
  '6th-t1-u1-056': 'std-6-t1-i1-l3',
  '6th-t1-u1-057': 'std-6-t1-i1-l3',
  '6th-t1-u1-058': 'std-6-t1-i1-l3',
  '6th-t1-u1-059': 'std-6-t1-i1-l3',
  '6th-t1-u1-060': 'std-6-t1-i1-l3',

  // Lesson 4: தமிழ் எழுத்துகளின் வகையும் தொகையும் (14 Qs)
  '6th-t1-u1-010': 'std-6-t1-i1-l4',
  '6th-t1-u1-036': 'std-6-t1-i1-l4',
  '6th-t1-u1-064': 'std-6-t1-i1-l4',
  '6th-t1-u1-066': 'std-6-t1-i1-l4',
  '6th-t1-u1-068': 'std-6-t1-i1-l4',
  '6th-t1-u1-070': 'std-6-t1-i1-l4',
  '6th-t1-u1-071': 'std-6-t1-i1-l4',
  '6th-t1-u1-072': 'std-6-t1-i1-l4',
  '6th-t1-u1-073': 'std-6-t1-i1-l4',
  '6th-t1-u1-075': 'std-6-t1-i1-l4',
  '6th-t1-u1-077': 'std-6-t1-i1-l4',
  '6th-t1-u1-081': 'std-6-t1-i1-l4',
  '6th-t1-u1-082': 'std-6-t1-i1-l4',
  '6th-t1-u1-083': 'std-6-t1-i1-l4',

  // ================= IYAL 2 (84 Qs) =================
  // Lesson 1: ஏதிலிக்குருவிகள் (12 Qs)
  '6th-t1-u2-001': 'std-6-t1-i2-l1',
  '6th-t1-u2-002': 'std-6-t1-i2-l1',
  '6th-t1-u2-003': 'std-6-t1-i2-l1',
  '6th-t1-u2-004': 'std-6-t1-i2-l1',
  '6th-t1-u2-005': 'std-6-t1-i2-l1',
  '6th-t1-u2-006': 'std-6-t1-i2-l1',
  '6th-t1-u2-008': 'std-6-t1-i2-l1',
  '6th-t1-u2-009': 'std-6-t1-i2-l1',
  '6th-t1-u2-010': 'std-6-t1-i2-l1',
  '6th-t1-u2-012': 'std-6-t1-i2-l1',
  '6th-t1-u2-013': 'std-6-t1-i2-l1',
  '6th-t1-u2-014': 'std-6-t1-i2-l1',

  // Lesson 2: சிறகின் ஓசை (26 Qs)
  '6th-t1-u2-007': 'std-6-t1-i2-l2',
  '6th-t1-u2-011': 'std-6-t1-i2-l2',
  '6th-t1-u2-015': 'std-6-t1-i2-l2',
  '6th-t1-u2-016': 'std-6-t1-i2-l2',
  '6th-t1-u2-017': 'std-6-t1-i2-l2',
  '6th-t1-u2-018': 'std-6-t1-i2-l2',
  '6th-t1-u2-019': 'std-6-t1-i2-l2',
  '6th-t1-u2-020': 'std-6-t1-i2-l2',
  '6th-t1-u2-021': 'std-6-t1-i2-l2',
  '6th-t1-u2-022': 'std-6-t1-i2-l2',
  '6th-t1-u2-023': 'std-6-t1-i2-l2',
  '6th-t1-u2-024': 'std-6-t1-i2-l2',
  '6th-t1-u2-025': 'std-6-t1-i2-l2',
  '6th-t1-u2-026': 'std-6-t1-i2-l2',
  '6th-t1-u2-027': 'std-6-t1-i2-l2',
  '6th-t1-u2-028': 'std-6-t1-i2-l2',
  '6th-t1-u2-029': 'std-6-t1-i2-l2',
  '6th-t1-u2-030': 'std-6-t1-i2-l2',
  '6th-t1-u2-032': 'std-6-t1-i2-l2',
  '6th-t1-u2-033': 'std-6-t1-i2-l2',
  '6th-t1-u2-034': 'std-6-t1-i2-l2',
  '6th-t1-u2-036': 'std-6-t1-i2-l2',
  '6th-t1-u2-037': 'std-6-t1-i2-l2',
  '6th-t1-u2-038': 'std-6-t1-i2-l2',
  '6th-t1-u2-040': 'std-6-t1-i2-l2',
  '6th-t1-u2-041': 'std-6-t1-i2-l2',

  // Lesson 3: கிழவனும் கடலும் (14 Qs)
  '6th-t1-u2-031': 'std-6-t1-i2-l3',
  '6th-t1-u2-035': 'std-6-t1-i2-l3',
  '6th-t1-u2-039': 'std-6-t1-i2-l3',
  '6th-t1-u2-043': 'std-6-t1-i2-l3',
  '6th-t1-u2-044': 'std-6-t1-i2-l3',
  '6th-t1-u2-046': 'std-6-t1-i2-l3',
  '6th-t1-u2-047': 'std-6-t1-i2-l3',
  '6th-t1-u2-048': 'std-6-t1-i2-l3',
  '6th-t1-u2-049': 'std-6-t1-i2-l3',
  '6th-t1-u2-050': 'std-6-t1-i2-l3',
  '6th-t1-u2-052': 'std-6-t1-i2-l3',
  '6th-t1-u2-053': 'std-6-t1-i2-l3',
  '6th-t1-u2-055': 'std-6-t1-i2-l3',
  '6th-t1-u2-056': 'std-6-t1-i2-l3',

  // Lesson 4: முதலெழுத்தும் சார்பெழுத்தும் (15 Qs)
  '6th-t1-u2-042': 'std-6-t1-i2-l4',
  '6th-t1-u2-045': 'std-6-t1-i2-l4',
  '6th-t1-u2-051': 'std-6-t1-i2-l4',
  '6th-t1-u2-054': 'std-6-t1-i2-l4',
  '6th-t1-u2-057': 'std-6-t1-i2-l4',
  '6th-t1-u2-058': 'std-6-t1-i2-l4',
  '6th-t1-u2-059': 'std-6-t1-i2-l4',
  '6th-t1-u2-060': 'std-6-t1-i2-l4',
  '6th-t1-u2-061': 'std-6-t1-i2-l4',
  '6th-t1-u2-062': 'std-6-t1-i2-l4',
  '6th-t1-u2-063': 'std-6-t1-i2-l4',
  '6th-t1-u2-064': 'std-6-t1-i2-l4',
  '6th-t1-u2-066': 'std-6-t1-i2-l4',
  '6th-t1-u2-071': 'std-6-t1-i2-l4',
  '6th-t1-u2-075': 'std-6-t1-i2-l4',

  // Lesson 5: திருக்குறள் (17 Qs in Iyal 2 + 1 in Iyal 3)
  '6th-t1-u2-065': 'std-6-t1-i2-l5',
  '6th-t1-u2-067': 'std-6-t1-i2-l5',
  '6th-t1-u2-068': 'std-6-t1-i2-l5',
  '6th-t1-u2-069': 'std-6-t1-i2-l5',
  '6th-t1-u2-070': 'std-6-t1-i2-l5',
  '6th-t1-u2-072': 'std-6-t1-i2-l5',
  '6th-t1-u2-073': 'std-6-t1-i2-l5',
  '6th-t1-u2-074': 'std-6-t1-i2-l5',
  '6th-t1-u2-076': 'std-6-t1-i2-l5',
  '6th-t1-u2-077': 'std-6-t1-i2-l5',
  '6th-t1-u2-078': 'std-6-t1-i2-l5',
  '6th-t1-u2-079': 'std-6-t1-i2-l5',
  '6th-t1-u2-080': 'std-6-t1-i2-l5',
  '6th-t1-u2-081': 'std-6-t1-i2-l5',
  '6th-t1-u2-082': 'std-6-t1-i2-l5',
  '6th-t1-u2-083': 'std-6-t1-i2-l5',
  '6th-t1-u2-084': 'std-6-t1-i2-l5',

  // ================= IYAL 3 (84 Qs) =================
  // Lesson 1: கல்வியைப் போற்று (15 Qs)
  '6th-t1-u3-001': 'std-6-t1-i3-l1',
  '6th-t1-u3-002': 'std-6-t1-i3-l1',
  '6th-t1-u3-004': 'std-6-t1-i3-l1',
  '6th-t1-u3-005': 'std-6-t1-i3-l1',
  '6th-t1-u3-008': 'std-6-t1-i3-l1',
  '6th-t1-u3-009': 'std-6-t1-i3-l1',
  '6th-t1-u3-012': 'std-6-t1-i3-l1',
  '6th-t1-u3-013': 'std-6-t1-i3-l1',
  '6th-t1-u3-016': 'std-6-t1-i3-l1',
  '6th-t1-u3-017': 'std-6-t1-i3-l1',
  '6th-t1-u3-021': 'std-6-t1-i3-l1',
  '6th-t1-u3-025': 'std-6-t1-i3-l1',
  '6th-t1-u3-065': 'std-6-t1-i3-l1',
  '6th-t1-u3-071': 'std-6-t1-i3-l1',
  '6th-t1-u3-075': 'std-6-t1-i3-l1',

  // Lesson 2: துன்பத்தை வெல்லும் கல்வி (14 Qs)
  '6th-t1-u3-003': 'std-6-t1-i3-l2',
  '6th-t1-u3-006': 'std-6-t1-i3-l2',
  '6th-t1-u3-007': 'std-6-t1-i3-l2',
  '6th-t1-u3-010': 'std-6-t1-i3-l2',
  '6th-t1-u3-011': 'std-6-t1-i3-l2',
  '6th-t1-u3-014': 'std-6-t1-i3-l2',
  '6th-t1-u3-015': 'std-6-t1-i3-l2',
  '6th-t1-u3-018': 'std-6-t1-i3-l2',
  '6th-t1-u3-020': 'std-6-t1-i3-l2',
  '6th-t1-u3-022': 'std-6-t1-i3-l2',
  '6th-t1-u3-023': 'std-6-t1-i3-l2',
  '6th-t1-u3-024': 'std-6-t1-i3-l2',
  '6th-t1-u3-026': 'std-6-t1-i3-l2',
  '6th-t1-u3-028': 'std-6-t1-i3-l2',

  // Lesson 3: கல்விக்கண் திறந்தவர் (23 Qs)
  '6th-t1-u3-019': 'std-6-t1-i3-l3',
  '6th-t1-u3-027': 'std-6-t1-i3-l3',
  '6th-t1-u3-029': 'std-6-t1-i3-l3',
  '6th-t1-u3-030': 'std-6-t1-i3-l3',
  '6th-t1-u3-031': 'std-6-t1-i3-l3',
  '6th-t1-u3-032': 'std-6-t1-i3-l3',
  '6th-t1-u3-033': 'std-6-t1-i3-l3',
  '6th-t1-u3-034': 'std-6-t1-i3-l3',
  '6th-t1-u3-035': 'std-6-t1-i3-l3',
  '6th-t1-u3-036': 'std-6-t1-i3-l3',
  '6th-t1-u3-037': 'std-6-t1-i3-l3',
  '6th-t1-u3-038': 'std-6-t1-i3-l3',
  '6th-t1-u3-039': 'std-6-t1-i3-l3',
  '6th-t1-u3-040': 'std-6-t1-i3-l3',
  '6th-t1-u3-041': 'std-6-t1-i3-l3',
  '6th-t1-u3-042': 'std-6-t1-i3-l3',
  '6th-t1-u3-044': 'std-6-t1-i3-l3',
  '6th-t1-u3-045': 'std-6-t1-i3-l3',
  '6th-t1-u3-046': 'std-6-t1-i3-l3',
  '6th-t1-u3-050': 'std-6-t1-i3-l3',
  '6th-t1-u3-054': 'std-6-t1-i3-l3',
  '6th-t1-u3-056': 'std-6-t1-i3-l3',
  '6th-t1-u3-076': 'std-6-t1-i3-l3',

  // Lesson 4: நூலகம் நோக்கி... (22 Qs)
  '6th-t1-u3-043': 'std-6-t1-i3-l4',
  '6th-t1-u3-047': 'std-6-t1-i3-l4',
  '6th-t1-u3-048': 'std-6-t1-i3-l4',
  '6th-t1-u3-049': 'std-6-t1-i3-l4',
  '6th-t1-u3-051': 'std-6-t1-i3-l4',
  '6th-t1-u3-052': 'std-6-t1-i3-l4',
  '6th-t1-u3-053': 'std-6-t1-i3-l4',
  '6th-t1-u3-055': 'std-6-t1-i3-l4',
  '6th-t1-u3-057': 'std-6-t1-i3-l4',
  '6th-t1-u3-058': 'std-6-t1-i3-l4',
  '6th-t1-u3-059': 'std-6-t1-i3-l4',
  '6th-t1-u3-060': 'std-6-t1-i3-l4',
  '6th-t1-u3-061': 'std-6-t1-i3-l4',
  '6th-t1-u3-062': 'std-6-t1-i3-l4',
  '6th-t1-u3-063': 'std-6-t1-i3-l4',
  '6th-t1-u3-064': 'std-6-t1-i3-l4',
  '6th-t1-u3-066': 'std-6-t1-i3-l4',
  '6th-t1-u3-072': 'std-6-t1-i3-l4',
  '6th-t1-u3-074': 'std-6-t1-i3-l4',
  '6th-t1-u3-077': 'std-6-t1-i3-l4',
  '6th-t1-u3-082': 'std-6-t1-i3-l4',
  '6th-t1-u3-084': 'std-6-t1-i3-l4',

  // Lesson 5: மொழிமுதல் எழுத்துகள் (9 Qs)
  '6th-t1-u3-067': 'std-6-t1-i3-l5',
  '6th-t1-u3-068': 'std-6-t1-i3-l5',
  '6th-t1-u3-069': 'std-6-t1-i3-l5',
  '6th-t1-u3-070': 'std-6-t1-i3-l5',
  '6th-t1-u3-073': 'std-6-t1-i3-l5',
  '6th-t1-u3-078': 'std-6-t1-i3-l5',
  '6th-t1-u3-079': 'std-6-t1-i3-l5',
  '6th-t1-u3-080': 'std-6-t1-i3-l5',
  '6th-t1-u3-081': 'std-6-t1-i3-l5',

  // Term 1 Thirukkural (from Iyal 3 p.61-62 -> assigned to Term 1 Thirukkural lesson)
  '6th-t1-u3-083': 'std-6-t1-i2-l5',
};

const UNIT_MAP = {
  '6th-t1-u1': 'std-6-t1-i1',
  '6th-t1-u2': 'std-6-t1-i2',
  '6th-t1-u3': 'std-6-t1-i3',
};

function updateJsonlFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);
  let updatedCount = 0;

  const newLines = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) return line;
    const q = JSON.parse(trimmed);
    const mappedLesson = LESSON_MAP[q.id];
    if (mappedLesson) {
      q.syllabus = {
        ...(q.syllabus || {}),
        class: '6',
        class_id: 'std-6th',
        subject_id: 'general_tamil',
        term: '1',
        term_id: 'std-6th-term-1',
        unit_id: UNIT_MAP[q.id.slice(0, 9)] || q.syllabus?.unit_id,
        lesson_id: mappedLesson,
      };
      updatedCount++;
      return JSON.stringify(q);
    }
    return line;
  });

  fs.writeFileSync(filePath, newLines.join('\n'), 'utf8');
  return updatedCount;
}

async function run() {
  const dir = path.join(__dirname, '..', 'Question Bank', 'Tamil', 'Standard_6', 'Term_1');
  const files = [
    '6th_Tamil_Term_1_Iyal_1.jsonl',
    '6th_Tamil_Term_1_Iyal_2.jsonl',
    '6th_Tamil_Term_1_Iyal_3.jsonl',
    '6th_Tamil_Term_1_Complete.jsonl',
  ];

  // Verify total keys = 252
  const keys = Object.keys(LESSON_MAP);
  console.log('Total mapped 6th Term 1 IDs:', keys.length);
  const counts = {};
  for (const lid of Object.values(LESSON_MAP)) {
    counts[lid] = (counts[lid] || 0) + 1;
  }
  console.log('Distribution per lesson:', counts);

  for (const f of files) {
    const c = updateJsonlFile(path.join(dir, f));
    console.log(`Updated ${c} questions in ${f}`);
  }

  // Update Supabase questions table for all 252 IDs
  console.log('\nUpdating Supabase questions table for 6th Term 1...');
  const { data: dbQs, error: fetchErr } = await supabase
    .from('questions')
    .select('id, syllabus')
    .in('id', keys);

  if (fetchErr) {
    console.error('Error fetching 6th Term 1 questions from DB:', fetchErr);
    process.exit(1);
  }

  console.log(`Found ${dbQs.length} questions in Supabase.`);

  let dbUpdated = 0;
  // Batch updates concurrently in groups of 20
  for (let i = 0; i < dbQs.length; i += 20) {
    const chunk = dbQs.slice(i, i + 20);
    await Promise.all(
      chunk.map(async (row) => {
        const mappedLesson = LESSON_MAP[row.id];
        if (!mappedLesson) return;
        const nextSyllabus = {
          ...(row.syllabus || {}),
          class: '6',
          class_id: 'std-6th',
          subject_id: 'general_tamil',
          term: '1',
          term_id: 'std-6th-term-1',
          unit_id: UNIT_MAP[row.id.slice(0, 9)] || row.syllabus?.unit_id,
          lesson_id: mappedLesson,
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
}

run();

