require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL,
  ssl: { rejectUnauthorized: false },
});

const polityTopics = [
  {
    id: 'gs-indian-constitution',
    parent_id: 'exam-gs-u4-polity',
    level: 'topic',
    title_en: '1. Constitution of India, Preamble, FR, DPSP & Fundamental Duties (80 Qs)',
    title_ta: '1. இந்திய அரசியலமைப்பு, முகப்புரை, அடிப்படை உரிமைகள் & கடமைகள் (80 Qs)',
    order_index: 1,
  },
  {
    id: 'gs-union-state-judiciary',
    parent_id: 'exam-gs-u4-polity',
    level: 'topic',
    title_en: '2. Union & State Executive, Parliament, Legislature & Judiciary (75 Qs)',
    title_ta: '2. ஒன்றிய & மாநில நிர்வாகம், நாடாளுமன்றம், சட்டமன்றம் & நீதித்துறை (75 Qs)',
    order_index: 2,
  },
  {
    id: 'gs-local-govt-elections-bodies',
    parent_id: 'exam-gs-u4-polity',
    level: 'topic',
    title_en: '3. Local Governments, Panchayat Raj, Elections & Constitutional Bodies (60 Qs)',
    title_ta: '3. உள்ளாட்சி அமைப்புகள், பஞ்சாயத்து ராஜ், தேர்தல் & அமைப்புகள் (60 Qs)',
    order_index: 3,
  },
  {
    id: 'gs-women-consumer-rule-of-law-tn-polity',
    parent_id: 'exam-gs-u4-polity',
    level: 'topic',
    title_en: '4. Empowerment of Women, Consumer Protection, Rule of Law & RTI (35 Qs)',
    title_ta: '4. பெண்களுக்கு அதிகாரமளித்தல், நுகர்வோர் பாதுகாப்பு, சட்டத்தின் ஆட்சி & RTI (35 Qs)',
    order_index: 4,
  },
  {
    id: 'gs-scert-diversity-equality-symbols',
    parent_id: 'exam-gs-u4-polity',
    level: 'topic',
    title_en: '5. Diversity, Achieving Equality & National Symbols (30 Qs)',
    title_ta: '5. பன்முகத்தன்மை, சமத்துவம் & தேசியச் சின்னங்கள் (30 Qs)',
    order_index: 5,
  },
  {
    id: 'gs-scert-democracy-forms-pressure-groups',
    parent_id: 'exam-gs-u4-polity',
    level: 'topic',
    title_en: '6. Democracy, Forms of Government, Political Parties & Pressure Groups (25 Qs)',
    title_ta: '6. மக்களாட்சி, ஆட்சியல் முறைகள், அரசியல் கட்சிகள் & அழுத்தக் குழுக்கள் (25 Qs)',
    order_index: 6,
  },
  {
    id: 'gs-scert-citizenship-secularism-social-justice-hr',
    parent_id: 'exam-gs-u4-polity',
    level: 'topic',
    title_en: '7. Citizenship, Secularism, Social Justice & Human Rights Charter (35 Qs)',
    title_ta: '7. குடியுரிமை, சமயச்சார்பின்மை, சமூக நீதி & மனித உரிமைகள் சாசனம் (35 Qs)',
    order_index: 7,
  },
  {
    id: 'gs-scert-tn-politics-environment-foreign-policy',
    parent_id: 'exam-gs-u4-polity',
    level: 'topic',
    title_en: '8. Political Developments in TN, Environmental Governance & Foreign Policy (30 Qs)',
    title_ta: '8. தமிழக அரசியல் வளர்ச்சி, சுற்றுச்சூழல் & வெளியுறவுக் கொள்கை (30 Qs)',
    order_index: 8,
  },
  {
    id: 'gs-polity-landmark-cases-amendments-current',
    parent_id: 'exam-gs-u4-polity',
    level: 'topic',
    title_en: '9. Landmark Supreme Court Cases, Amendments & Current Polity (30 Qs)',
    title_ta: '9. முக்கிய உச்ச நீதிமன்றத் தீர்ப்புகள், திருத்தங்கள் & நடப்பு நிகழ்வுகள் (30 Qs)',
    order_index: 9,
  },
];

async function run() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `UPDATE syllabus_nodes SET is_active = false WHERE id IN ('exam-gs-u4-constitution', 'exam-gs-u4-governance')`
    );

    for (const node of polityTopics) {
      await client.query(
        `INSERT INTO syllabus_nodes (id, parent_id, level, title_en, title_ta, order_index, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, true)
         ON CONFLICT (id) DO UPDATE SET
           parent_id = EXCLUDED.parent_id,
           level = EXCLUDED.level,
           title_en = EXCLUDED.title_en,
           title_ta = EXCLUDED.title_ta,
           order_index = EXCLUDED.order_index,
           is_active = true`,
        [node.id, node.parent_id, node.level, node.title_en, node.title_ta, node.order_index]
      );
    }
    await client.query('COMMIT');
    console.log('Updated 9 clean Polity syllabus topics!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error seeding Polity topics:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

run();
