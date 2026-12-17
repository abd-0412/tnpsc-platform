const path = require('path');
require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const NODES_TO_UPSERT = [
  // Update term titles to reflect 8 Iyals
  {
    id: 'std-11th-full',
    parent_id: 'std-11th',
    level: 'term',
    title_en: '11th Tamil - Complete Book (8 Iyals)',
    title_ta: '11-ஆம் வகுப்பு தமிழ் - முழுப் புத்தகம் (8 இயல்கள்)',
    order_index: 1,
  },
  {
    id: 'std-12th-full',
    parent_id: 'std-12th',
    level: 'term',
    title_en: '12th Tamil - Complete Book (8 Iyals)',
    title_ta: '12-ஆம் வகுப்பு தமிழ் - முழுப் புத்தகம் (8 இயல்கள்)',
    order_index: 1,
  },

  // 11th Unit 7 lessons
  { id: 'std-11-i7-l1', parent_id: 'std-11-i7', level: 'lesson', title_en: 'Thozhar Jeeva (Leadership & Society)', title_ta: 'தோழர் ஜீவா (உரைநடை)', order_index: 1 },
  { id: 'std-11-i7-l2', parent_id: 'std-11-i7', level: 'lesson', title_en: 'Puratchikkavi (Bharathidasan)', title_ta: 'புரட்சிக்கவி (பாரதிதாசன்)', order_index: 2 },
  { id: 'std-11-i7-l3', parent_id: 'std-11-i7', level: 'lesson', title_en: 'Pathitruppathu', title_ta: 'பதிற்றுப்பத்து', order_index: 3 },
  { id: 'std-11-i7-l4', parent_id: 'std-11-i7', level: 'lesson', title_en: 'Natakakkalai (Theatre Art)', title_ta: 'நாடகக்கலை (துணைப்பாடம்)', order_index: 4 },
  { id: 'std-11-i7-l5', parent_id: 'std-11-i7', level: 'lesson', title_en: 'Aakkappeyargal (Grammar)', title_ta: 'ஆக்கப்பெயர்கள் (இலக்கணம்)', order_index: 5 },
  { id: 'std-11-i7-l6', parent_id: 'std-11-i7', level: 'lesson', title_en: 'Thirukkural & Unit 7 PYQ', title_ta: 'திருக்குறள் & அலகு 7 வினாக்கள்', order_index: 6 },

  // 11th Unit 8 lessons
  { id: 'std-11-i8-l1', parent_id: 'std-11-i8', level: 'lesson', title_en: 'Tagore Letters (Thagoor Kadithangal)', title_ta: 'தாகூர் கடிதங்கள் (உரைநடை)', order_index: 1 },
  { id: 'std-11-i8-l2', parent_id: 'std-11-i8', level: 'lesson', title_en: 'Manonmaniyam (Sundaranar)', title_ta: 'மனோன்மணீயம் (செய்யுள்)', order_index: 2 },
  { id: 'std-11-i8-l3', parent_id: 'std-11-i8', level: 'lesson', title_en: 'Modern Poetry (Inkulab & Muthukumar)', title_ta: 'புதுக்கவிதை (இன்குலாப் & முத்துக்குமார்)', order_index: 3 },
  { id: 'std-11-i8-l4', parent_id: 'std-11-i8', level: 'lesson', title_en: 'Narthaki Nataraj (Supplementary)', title_ta: 'நர்த்தகி நடராஜ் (துணைப்பாடம்)', order_index: 4 },
  { id: 'std-11-i8-l5', parent_id: 'std-11-i8', level: 'lesson', title_en: 'Proofreading Symbols (Grammar)', title_ta: 'மெய்ப்புத் திருத்தக் குறியீடுகள் (இலக்கணம்)', order_index: 5 },
  { id: 'std-11-i8-l6', parent_id: 'std-11-i8', level: 'lesson', title_en: 'Thirukkural & Unit 8 PYQ', title_ta: 'திருக்குறள் & அலகு 8 வினாக்கள்', order_index: 6 },

  // 12th Unit 7 lessons
  { id: 'std-12-i7-l1', parent_id: 'std-12-i7', level: 'lesson', title_en: 'Ilakkiyathil Melaanmai (V. Irai Anbu)', title_ta: 'இலக்கியத்தில் மேலாண்மை (உரைநடை)', order_index: 1 },
  { id: 'std-12-i7-l2', parent_id: 'std-12-i7', level: 'lesson', title_en: 'Purananooru (Pisiranthaiyar) & Theyilai Paattu', title_ta: 'புறநானூறு & தேயிலைத் தோட்டப் பாட்டு', order_index: 2 },
  { id: 'std-12-i7-l3', parent_id: 'std-12-i7', level: 'lesson', title_en: 'Athisaya Malar & Sangam Inscriptions', title_ta: 'அதிசய மலர் & சங்ககாலக் கல்வெட்டு', order_index: 3 },
  { id: 'std-12-i7-l4', parent_id: 'std-12-i7', level: 'lesson', title_en: 'Thonmam (Grammar - Myth)', title_ta: 'தொன்மம் (இலக்கணம்)', order_index: 4 },
  { id: 'std-12-i7-l5', parent_id: 'std-12-i7', level: 'lesson', title_en: 'Language Exercises & Model Test (Iyal 7)', title_ta: 'மொழிப்பயிற்சி & மாதிரி வினாக்கள்', order_index: 5 },

  // 12th Unit 8 lessons
  { id: 'std-12-i8-l1', parent_id: 'std-12-i8', level: 'lesson', title_en: 'Mayilai Seeni Venkatasamy', title_ta: 'மயிலை சீனி. வேங்கடசாமி (உரைநடை)', order_index: 1 },
  { id: 'std-12-i8-l2', parent_id: 'std-12-i8', level: 'lesson', title_en: 'Ratchaniya Yaathirigam & Sirubanaatruppadai', title_ta: 'இரட்சணிய யாத்திரிகம் & சிறுபாணாற்றுப்படை', order_index: 2 },
  { id: 'std-12-i8-l3', parent_id: 'std-12-i8', level: 'lesson', title_en: 'Kodaimazhai & Mugam (Sukandhi)', title_ta: 'கொடைமழை & முகம்', order_index: 3 },
  { id: 'std-12-i8-l4', parent_id: 'std-12-i8', level: 'lesson', title_en: 'Kuriyeedu (Grammar - Symbolism)', title_ta: 'குறியீடு (இலக்கணம்)', order_index: 4 },
  { id: 'std-12-i8-l5', parent_id: 'std-12-i8', level: 'lesson', title_en: 'Language Exercises & Model Test (Iyal 8)', title_ta: 'மொழிப்பயிற்சி & மாதிரி வினாக்கள்', order_index: 5 },
];

(async () => {
  for (const n of NODES_TO_UPSERT) {
    await pool.query(
      `INSERT INTO syllabus_nodes (id, parent_id, level, title_en, title_ta, order_index, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, true)
       ON CONFLICT (id) DO UPDATE SET
         parent_id = EXCLUDED.parent_id,
         level = EXCLUDED.level,
         title_en = EXCLUDED.title_en,
         title_ta = EXCLUDED.title_ta,
         order_index = EXCLUDED.order_index,
         is_active = true`,
      [n.id, n.parent_id, n.level, n.title_en, n.title_ta, n.order_index]
    );
  }
  console.log('Upserted', NODES_TO_UPSERT.length, 'syllabus_nodes for 11th & 12th Tamil.');
  await pool.end();
})();
