const path = require('path');
const { Client } = require('pg');
require('dotenv').config({ path: path.join(__dirname, '..', '.env.local') });

const EXAM_IDS = ['group_4', 'group_2', 'group_2a', 'group_1'];

const SOCIAL_SCIENCE_TREE = [
  {
    id: 'ss-samacheer',
    level: 'subject',
    title_en: 'Samacheer Social Science (6th–12th)',
    title_ta: 'சமச்சீர் சமூக அறிவியல் (6 முதல் 12-ஆம் வகுப்பு)',
    order_index: 10,
    children: [
      // 1. HISTORY
      {
        id: 'ss-history',
        level: 'unit',
        title_en: 'History (6th–12th Samacheer)',
        title_ta: 'வரலாறு (6–12-ஆம் வகுப்பு)',
        order_index: 1,
        children: [
          {
            id: 'ss-hist-6',
            level: 'chapter',
            title_en: '6th Std History (Terms 1–3)',
            title_ta: '6-ஆம் வகுப்பு வரலாறு (பருவம் 1–3)',
            order_index: 1,
            children: [
              { id: 'ss-hist-6-1', level: 'lesson', title_en: 'What is History? & Human Evolution', title_ta: 'வரலாறு என்றால் என்ன? & மனிதர்களின் பரிணாம வளர்ச்சி', order_index: 1 },
              { id: 'ss-hist-6-2', level: 'lesson', title_en: 'Indus Valley Civilisation & Ancient Cities of Tamilagam', title_ta: 'சிந்து வெளி நாகரிகம் & தமிழ்நாட்டின் பண்டைய நகரங்கள்', order_index: 2 },
              { id: 'ss-hist-6-3', level: 'lesson', title_en: 'Vedic Culture, Jainism & Buddhism, Mahajanapadas & Mauryas', title_ta: 'வேதகாலப் பண்பாடு, சமணம் & பௌத்தம், மௌரியப் பேரரசு', order_index: 3 },
              { id: 'ss-hist-6-4', level: 'lesson', title_en: 'Society & Culture in Ancient Tamizhagam: The Sangam Age', title_ta: 'பண்டைக்காலத் தமிழகத்தில் சமூகமும் பண்பாடும்: சங்க காலம்', order_index: 4 },
              { id: 'ss-hist-6-5', level: 'lesson', title_en: 'The Age of Empires: Guptas, Vardhanas & South Indian Kingdoms', title_ta: 'பேரரசுகளின் காலம்: குப்தர், வர்த்தனர் & தென்னிந்திய அரசுகள்', order_index: 5 },
            ],
          },
          {
            id: 'ss-hist-7',
            level: 'chapter',
            title_en: '7th Std History (Terms 1–3)',
            title_ta: '7-ஆம் வகுப்பு வரலாறு (பருவம் 1–3)',
            order_index: 2,
            children: [
              { id: 'ss-hist-7-1', level: 'lesson', title_en: 'Sources of Medieval India & North Indian Kingdoms (Rajputs)', title_ta: 'இடைக்கால இந்திய வரலாற்று ஆதாரங்கள் & வட இந்திய அரசுகள்', order_index: 1 },
              { id: 'ss-hist-7-2', level: 'lesson', title_en: 'Later Cholas & Pandyas, Delhi Sultanate', title_ta: 'பிற்காலச் சோழர்களும் பாண்டியர்களும் & டெல்லி சுல்தானியம்', order_index: 2 },
              { id: 'ss-hist-7-3', level: 'lesson', title_en: 'Vijayanagar & Bahmani Kingdoms, The Mughal Empire & Marathas', title_ta: 'விஜயநகர, பாமினி அரசுகள், முகலாயப் பேரரசு & மராத்தியர்கள்', order_index: 3 },
              { id: 'ss-hist-7-4', level: 'lesson', title_en: 'New Religious Ideas & Movements (Bhakti, Sufi) & Art/Architecture of TN', title_ta: 'புதிய சமயக் கருத்துகளும் இயக்கங்களும் & தமிழ்நாட்டுக் கலை, கட்டடக்கலை', order_index: 4 },
            ],
          },
          {
            id: 'ss-hist-8',
            level: 'chapter',
            title_en: '8th Std History',
            title_ta: '8-ஆம் வகுப்பு வரலாறு',
            order_index: 3,
            children: [
              { id: 'ss-hist-8-1', level: 'lesson', title_en: 'Advent of the Europeans & From Trade to Territory', title_ta: 'ஐரோப்பியர்களின் வருகை & வர்த்தகத்திலிருந்து பேரரசு வரை', order_index: 1 },
              { id: 'ss-hist-8-2', level: 'lesson', title_en: 'Rural Life and Society & People’s Revolt (Vellore, Poligars, 1857)', title_ta: 'கிராம சமூகமும் வாழ்க்கை முறையும் & மக்களின் புரட்சி (1857)', order_index: 2 },
              { id: 'ss-hist-8-3', level: 'lesson', title_en: 'Educational & Industrial Development in India, Status of Women', title_ta: 'இந்தியாவில் கல்வி & தொழிலக வளர்ச்சி, பெண்களின் நிலை', order_index: 3 },
            ],
          },
          {
            id: 'ss-hist-9',
            level: 'chapter',
            title_en: '9th Std History',
            title_ta: '9-ஆம் வகுப்பு வரலாறு',
            order_index: 4,
            children: [
              { id: 'ss-hist-9-1', level: 'lesson', title_en: 'Early Tamil Society and Culture & Ancient Civilisations', title_ta: 'தொடக்ககாலத் தமிழ் சமூகமும் பண்பாடும் & பண்டைய நாகரிகங்கள்', order_index: 1 },
              { id: 'ss-hist-9-2', level: 'lesson', title_en: 'Intellectual Awakening, State and Society in Medieval India', title_ta: 'அறிவு மலர்ச்சியும் சமூக-அரசியல் மாற்றங்களும் & இடைக்கால இந்தியா', order_index: 2 },
              { id: 'ss-hist-9-3', level: 'lesson', title_en: 'The Modern Age, Age of Revolutions & Industrial Revolution', title_ta: 'நவீன யுகத்தின் தொடக்கம், புரட்சிகளின் காலம் & தொழிற்புரட்சி', order_index: 3 },
            ],
          },
          {
            id: 'ss-hist-10',
            level: 'chapter',
            title_en: '10th Std History (INM & TN Freedom Struggle)',
            title_ta: '10-ஆம் வகுப்பு வரலாறு (தேசிய இயக்கம் & தமிழ்நாடு)',
            order_index: 5,
            children: [
              { id: 'ss-hist-10-1', level: 'lesson', title_en: 'Social and Religious Reform Movements in the 19th Century', title_ta: '19-ஆம் நூற்றாண்டில் சமூக, சமய சீர்திருத்த இயக்கங்கள்', order_index: 1 },
              { id: 'ss-hist-10-2', level: 'lesson', title_en: 'Early Revolts against British Rule in Tamil Nadu', title_ta: 'ஆங்கிலேய ஆட்சிக்கு எதிராக தமிழகத்தில் நிகழ்ந்த தொடக்ககால கிளர்ச்சிகள்', order_index: 2 },
              { id: 'ss-hist-10-3', level: 'lesson', title_en: 'Anti-Colonial Movements and the Birth of Nationalism', title_ta: 'காலனியத்துக்கு எதிரான இயக்கங்களும் தேசியத்தின் தோற்றமும்', order_index: 3 },
              { id: 'ss-hist-10-4', level: 'lesson', title_en: 'Nationalism: Gandhian Phase (1919–1947)', title_ta: 'தேசியம்: காந்திய காலகட்டம் (1919–1947)', order_index: 4 },
              { id: 'ss-hist-10-5', level: 'lesson', title_en: 'Freedom Struggle in Tamil Nadu', title_ta: 'தமிழ்நாட்டில் விடுதலைப் போராட்டம்', order_index: 5 },
              { id: 'ss-hist-10-6', level: 'lesson', title_en: 'Social Transformation in Tamil Nadu (Justice Party, Periyar, Self-Respect)', title_ta: 'தமிழ்நாட்டில் சமூக மாற்றங்கள் (நீதிக்கட்சி, பெரியார், சுயமரியாதை)', order_index: 6 },
            ],
          },
          {
            id: 'ss-hist-11-12',
            level: 'chapter',
            title_en: '11th & 12th Std History',
            title_ta: '11 & 12-ஆம் வகுப்பு வரலாறு',
            order_index: 6,
            children: [
              { id: 'ss-hist-11-core', level: 'lesson', title_en: '11th History: Ancient to Marathas & Advent of Europeans', title_ta: '11-ஆம் வகுப்பு வரலாறு: பண்டைய இந்தியா முதல் ஐரோப்பியர் வருகை வரை', order_index: 1 },
              { id: 'ss-hist-12-core', level: 'lesson', title_en: '12th History: Rise of Nationalism, Gandhian Era, Partition & Reconstruction', title_ta: '12-ஆம் வகுப்பு வரலாறு: இந்திய தேசிய இயக்கம் & சுதந்திரத்திற்குப் பின் இந்தியா', order_index: 2 },
            ],
          },
        ],
      },

      // 2. INDIAN POLITY & CIVICS
      {
        id: 'ss-polity',
        level: 'unit',
        title_en: 'Indian Polity & Civics (6th–12th Samacheer)',
        title_ta: 'இந்திய ஆட்சியியல் & குடிமையியல் (6–12-ஆம் வகுப்பு)',
        order_index: 2,
        children: [
          {
            id: 'ss-pol-6-8',
            level: 'chapter',
            title_en: '6th, 7th & 8th Std Civics',
            title_ta: '6, 7 & 8-ஆம் வகுப்பு குடிமையியல்',
            order_index: 1,
            children: [
              { id: 'ss-pol-6-core', level: 'lesson', title_en: '6th Civics: Diversity, Equality, National Symbols, Constitution & Local Bodies', title_ta: '6-ஆம் வகுப்பு: பன்முகத்தன்மை, தேசிய சின்னங்கள், அரசியலமைப்பு & உள்ளாட்சி', order_index: 1 },
              { id: 'ss-pol-7-core', level: 'lesson', title_en: '7th Civics: Equality, Political Parties, State Government, Women Empowerment', title_ta: '7-ஆம் வகுப்பு: சமத்துவம், அரசியல் கட்சிகள், மாநில அரசு, பெண்கள் மேம்பாடு', order_index: 2 },
              { id: 'ss-pol-8-core', level: 'lesson', title_en: '8th Civics: State Government, Citizenship, Secularism, Human Rights & Judiciary', title_ta: '8-ஆம் வகுப்பு: மாநில அரசு, குடியுரிமை, சமயச்சார்பின்மை, மனித உரிமைகள் & நீதித்துறை', order_index: 3 },
            ],
          },
          {
            id: 'ss-pol-9-10',
            level: 'chapter',
            title_en: '9th & 10th Std Civics',
            title_ta: '9 & 10-ஆம் வகுப்பு குடிமையியல்',
            order_index: 2,
            children: [
              { id: 'ss-pol-9-core', level: 'lesson', title_en: '9th Civics: Forms of Government, Election, Human Rights, Local Self-Government', title_ta: '9-ஆம் வகுப்பு: அரசாங்க அமைப்புகள், தேர்தல், மனித உரிமைகள் & உள்ளாட்சி அமைப்புகள்', order_index: 1 },
              { id: 'ss-pol-10-1', level: 'lesson', title_en: '10th Civics: Indian Constitution (Preamble, FR, FD, DPSP, Amendments)', title_ta: '10-ஆம் வகுப்பு: இந்திய அரசியலமைப்பு (முகப்புரை, உரிமைகள், கடமைகள்)', order_index: 2 },
              { id: 'ss-pol-10-2', level: 'lesson', title_en: '10th Civics: Central Government & State Government', title_ta: '10-ஆம் வகுப்பு: நடுவண் அரசு & மாநில அரசு', order_index: 3 },
              { id: 'ss-pol-10-3', level: 'lesson', title_en: '10th Civics: India’s Foreign Policy & International Organisations', title_ta: '10-ஆம் வகுப்பு: இந்தியாவின் வெளியுறவுக் கொள்கை & பன்னாட்டு நிறுவனங்கள்', order_index: 4 },
            ],
          },
          {
            id: 'ss-pol-11-12',
            level: 'chapter',
            title_en: '11th & 12th Std Political Science',
            title_ta: '11 & 12-ஆம் வகுப்பு அரசியல் அறிவியல்',
            order_index: 3,
            children: [
              { id: 'ss-pol-11-core', level: 'lesson', title_en: '11th Political Science: Election, Local Governments, Social Justice, Political Thought in TN', title_ta: '11-ஆம் வகுப்பு: தேர்தல், உள்ளாட்சி, சமூக நீதி & தமிழக அரசியல் சிந்தனைகள்', order_index: 1 },
              { id: 'ss-pol-12-core', level: 'lesson', title_en: '12th Political Science: Constitution, Legislature, Executive, Judiciary, Federalism & Public Admin', title_ta: '12-ஆம் வகுப்பு: அரசியலமைப்பு, சட்டமன்றம், நிர்வாகம், நீதித்துறை & கூட்டாட்சி', order_index: 2 },
            ],
          },
        ],
      },

      // 3. GEOGRAPHY
      {
        id: 'ss-geography',
        level: 'unit',
        title_en: 'Geography (6th–12th Samacheer)',
        title_ta: 'புவியியல் (6–12-ஆம் வகுப்பு)',
        order_index: 3,
        children: [
          {
            id: 'ss-geo-6-9',
            level: 'chapter',
            title_en: '6th to 9th Std Geography',
            title_ta: '6 முதல் 9-ஆம் வகுப்பு புவியியல்',
            order_index: 1,
            children: [
              { id: 'ss-geo-6-core', level: 'lesson', title_en: '6th Geography: Universe & Solar System, Land & Oceans, Resources, Asia & Europe', title_ta: '6-ஆம் வகுப்பு: பேரண்டம் & சூரியக்குடும்பம், நிலப்பரப்பும் பெருங்கடல்களும், வளங்கள்', order_index: 1 },
              { id: 'ss-geo-7-core', level: 'lesson', title_en: '7th Geography: Interior of Earth, Landforms, Population, Tourism & Natural Hazards', title_ta: '7-ஆம் வகுப்பு: புவியின் உள்ளமைப்பு, நிலத்தோற்றங்கள், மக்கள் தொகை & பேரிடர்', order_index: 2 },
              { id: 'ss-geo-8-core', level: 'lesson', title_en: '8th Geography: Rocks & Soils, Weather & Climate, Hydrologic Cycle, Migration & Industries', title_ta: '8-ஆம் வகுப்பு: பாறைகள் & மண், வானிலை & காலநிலை, நீரியல் சுழற்சி & தொழிலகங்கள்', order_index: 3 },
              { id: 'ss-geo-9-core', level: 'lesson', title_en: '9th Geography: Lithosphere, Atmosphere, Hydrosphere, Biosphere & Disaster Management', title_ta: '9-ஆம் வகுப்பு: நிலக்கோளம், வளிமண்டலம், நீர்க்கோளம், உயிர்க்கோளம் & பேரிடர் மேலாண்மை', order_index: 4 },
            ],
          },
          {
            id: 'ss-geo-10-12',
            level: 'chapter',
            title_en: '10th, 11th & 12th Std Geography',
            title_ta: '10, 11 & 12-ஆம் வகுப்பு புவியியல்',
            order_index: 2,
            children: [
              { id: 'ss-geo-10-india', level: 'lesson', title_en: '10th Geography: India — Location, Relief, Drainage, Climate, Agriculture, Resources & Population', title_ta: '10-ஆம் வகுப்பு: இந்தியா — அமைவிடம், காலநிலை, வேளாண்மை, வளங்கள் & மக்கள் தொகை', order_index: 1 },
              { id: 'ss-geo-10-tn', level: 'lesson', title_en: '10th Geography: Tamil Nadu — Physical & Human Geography', title_ta: '10-ஆம் வகுப்பு: தமிழ்நாடு — இயற்கைப் பிரிவுகள் & மானுடப் புவியியல்', order_index: 2 },
              { id: 'ss-geo-11-12', level: 'lesson', title_en: '11th & 12th Geography: Physical Geography, Monsoon, Natural Disasters & Sustainable Development', title_ta: '11 & 12-ஆம் வகுப்பு புவியியல்: இயற்புவியியல், பருவமழை & நிலைத்த வளர்ச்சி', order_index: 3 },
            ],
          },
        ],
      },

      // 4. ECONOMICS
      {
        id: 'ss-economics',
        level: 'unit',
        title_en: 'Indian Economy (6th–12th Samacheer)',
        title_ta: 'பொருளாதாரம் (6–12-ஆம் வகுப்பு)',
        order_index: 4,
        children: [
          {
            id: 'ss-eco-6-10',
            level: 'chapter',
            title_en: '6th to 10th Std Economics',
            title_ta: '6 முதல் 10-ஆம் வகுப்பு பொருளியல்',
            order_index: 1,
            children: [
              { id: 'ss-eco-6-8', level: 'lesson', title_en: '6th–8th Economics: Production, Tax & Importance, Money, Savings & Investments', title_ta: '6–8-ஆம் வகுப்பு: உற்பத்தி, வரி & அதன் முக்கியத்துவம், பணம், சேமிப்பு & முதலீடுகள்', order_index: 1 },
              { id: 'ss-eco-9', level: 'lesson', title_en: '9th Economics: Understanding Development, Employment in India & TN, Money & Credit, Agriculture in TN', title_ta: '9-ஆம் வகுப்பு: மேம்பாட்டை அறிவோம், வேலைவாய்ப்பு, பணம் & கடன், தமிழக வேளாண்மை', order_index: 2 },
              { id: 'ss-eco-10', level: 'lesson', title_en: '10th Economics: GDP & Growth, Globalisation, Food Security, Government & Taxes, Industrial Clusters in TN', title_ta: '10-ஆம் வகுப்பு: மொத்த உள்நாட்டு உற்பத்தி, உலகமயமாக்கல், உணவுப் பாதுகாப்பு, வரிகள் & தமிழகத் தொழில்துறை', order_index: 3 },
            ],
          },
          {
            id: 'ss-eco-11-12',
            level: 'chapter',
            title_en: '11th & 12th Std Economics',
            title_ta: '11 & 12-ஆம் வகுப்பு பொருளியல்',
            order_index: 2,
            children: [
              { id: 'ss-eco-11', level: 'lesson', title_en: '11th Economics: Indian Economy, Five Year Plans, Rural Economy & Tamil Nadu Economy', title_ta: '11-ஆம் வகுப்பு: இந்தியப் பொருளாதாரம், ஐந்தாண்டு திட்டங்கள், ஊரக & தமிழ்நாட்டுப் பொருளாதாரம்', order_index: 1 },
              { id: 'ss-eco-12', level: 'lesson', title_en: '12th Economics: National Income, Banking & RBI, Monetary & Fiscal Policy, NITI Aayog & GST', title_ta: '12-ஆம் வகுப்பு: தேசிய வருவாய், வங்கியல் & RBI, நிதிக் கொள்கை, நிதி ஆயோக் & GST', order_index: 2 },
            ],
          },
        ],
      },

      // 5. ETHICS & INDIAN CULTURE (UNIT 8 GOLDMINE)
      {
        id: 'ss-ethics',
        level: 'unit',
        title_en: 'Ethics & Indian Culture (11th & 12th — Unit 8)',
        title_ta: 'அறவியலும் இந்தியப் பண்பாடும் (11 & 12-ஆம் வகுப்பு — அலகு 8)',
        order_index: 5,
        children: [
          {
            id: 'ss-eth-11',
            level: 'chapter',
            title_en: '11th Ethics & Indian Culture',
            title_ta: '11-ஆம் வகுப்பு அறவியலும் இந்தியப் பண்பாடும்',
            order_index: 1,
            children: [
              { id: 'ss-eth-11-1', level: 'lesson', title_en: 'Tamil Culture, Indus Valley, Tirukkural Ethics, Festivals, Temples & Fine Arts', title_ta: 'தமிழகப் பண்பாடு, சிந்து வெளி, திருக்குறள் அறவியல், திருவிழாக்கள் & நுண்கலைகள்', order_index: 1 },
            ],
          },
          {
            id: 'ss-eth-12',
            level: 'chapter',
            title_en: '12th Ethics & Indian Culture',
            title_ta: '12-ஆம் வகுப்பு அறவியலும் இந்தியப் பண்பாடும்',
            order_index: 2,
            children: [
              { id: 'ss-eth-12-1', level: 'lesson', title_en: 'Unity in Diversity, Bhakti Movement, Social Reformers, World Religions & Cultural Heritage', title_ta: 'வேற்றுமையில் ஒற்றுமை, பக்தி இயக்கம், சமூக சீர்திருத்தவாதிகள் & பண்பாட்டு மரபு', order_index: 1 },
            ],
          },
        ],
      },
    ],
  },
];

async function upsertNode(client, node, parentId) {
  await client.query(
    `INSERT INTO public.syllabus_nodes (id, parent_id, level, title_en, title_ta, order_index, exam_ids, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, true)
     ON CONFLICT (id) DO UPDATE SET
       parent_id = EXCLUDED.parent_id,
       level = EXCLUDED.level,
       title_en = EXCLUDED.title_en,
       title_ta = EXCLUDED.title_ta,
       order_index = EXCLUDED.order_index,
       exam_ids = EXCLUDED.exam_ids,
       is_active = true,
       updated_at = now()`,
    [node.id, parentId, node.level, node.title_en, node.title_ta, node.order_index, EXAM_IDS]
  );

  let count = 1;
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      count += await upsertNode(client, child, node.id);
    }
  }
  return count;
}

async function main() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    let total = 0;
    for (const root of SOCIAL_SCIENCE_TREE) {
      total += await upsertNode(client, root, null);
    }
    console.log(`Successfully seeded ${total} Social Science syllabus nodes (6th–12th)!`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

