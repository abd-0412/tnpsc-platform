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
  { id: 'std-10-i8', parent_id: 'std-10th-full', level: 'unit', title_ta: 'இயல் 8: பெருவழி (சங்க இலக்கியத்தில் அறம்)', title_en: 'Iyal 8: Peruvazhi (Ethics in Sangam Literature)', order_index: 8, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i9', parent_id: 'std-10th-full', level: 'unit', title_ta: 'இயல் 9: அன்பின் மொழி (ஜெயகாந்தன் நினைவு)', title_en: 'Iyal 9: Anbin Mozhi (Jayakanthan & Humanity)', order_index: 9, exam_ids: EXAM_IDS, is_active: true },
];

const LESSON_NODES = [
  // Iyal 1
  { id: 'std-10-i1-l1', parent_id: 'std-10-i1', level: 'lesson', title_ta: 'அன்னை மொழியே (பாவலரேறு பெருஞ்சித்திரனார்)', title_en: 'Annai Mozhiye (Pavalareru Perunchithiranar)', order_index: 1, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i1-l2', parent_id: 'std-10-i1', level: 'lesson', title_ta: 'தமிழ்ச்சொல் வளம் (தேவநேயப் பாவாணர்)', title_en: 'Tamizhsol Valam (Devaneya Pavanar)', order_index: 2, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i1-l3', parent_id: 'std-10-i1', level: 'lesson', title_ta: 'இரட்டுற மொழிதல் (சந்தக்கவிமணி தமிழழகனார்)', title_en: 'Irattura Mozhithal (Tamilazhaganar)', order_index: 3, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i1-l4', parent_id: 'std-10-i1', level: 'lesson', title_ta: 'உரைநடையின் அணிநலன்கள் (எழில்முதல்வன்)', title_en: 'Urainadaiyin Aninalangal (Ezhilmudhalvan)', order_index: 4, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i1-l5', parent_id: 'std-10-i1', level: 'lesson', title_ta: 'எழுத்து, சொல் (இலக்கணம்)', title_en: 'Eluthu, Sol (Grammar)', order_index: 5, exam_ids: EXAM_IDS, is_active: true },

  // Iyal 2
  { id: 'std-10-i2-l1', parent_id: 'std-10-i2', level: 'lesson', title_ta: 'கேட்கிறதா என் குரல்! (காற்று உரைநடை)', title_en: 'Ketkiratha En Kural! (Air Prose)', order_index: 1, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i2-l2', parent_id: 'std-10-i2', level: 'lesson', title_ta: 'காற்றே வா! (பாரதியார்)', title_en: 'Kaatre Vaa! (Bharathiyar)', order_index: 2, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i2-l3', parent_id: 'std-10-i2', level: 'lesson', title_ta: 'முல்லைப்பாட்டு (நப்பூதனார்)', title_en: 'Mullaippaattu (Nappoothanar)', order_index: 3, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i2-l4', parent_id: 'std-10-i2', level: 'lesson', title_ta: 'புயலிலே ஒரு தோணி (ப. சிங்காரம்)', title_en: 'Puyalile Oru Thoni (P. Singaram)', order_index: 4, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i2-l5', parent_id: 'std-10-i2', level: 'lesson', title_ta: 'தொகைநிலைத் தொடர்கள் (இலக்கணம்)', title_en: 'Thogainilaith Thodargal (Grammar)', order_index: 5, exam_ids: EXAM_IDS, is_active: true },

  // Iyal 3
  { id: 'std-10-i3-l1', parent_id: 'std-10-i3', level: 'lesson', title_ta: 'விருந்து போற்றுதும்! (உரைநடை)', title_en: 'Virunthu Potruthum! (Prose)', order_index: 1, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i3-l2', parent_id: 'std-10-i3', level: 'lesson', title_ta: 'காசிக் காண்டம் (அதிவீரராம பாண்டியர்)', title_en: 'Kasi Kandam (Athiveerarama Pandiyar)', order_index: 2, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i3-l3', parent_id: 'std-10-i3', level: 'lesson', title_ta: 'மலைபடுகடாம் (பெருங்கௌசிகனார்)', title_en: 'Malaipadukadaam (Perunkausikanar)', order_index: 3, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i3-l4', parent_id: 'std-10-i3', level: 'lesson', title_ta: 'கோபல்லபுரத்து மக்கள் (கி. ராஜநாராயணன்)', title_en: 'Gopallapurathu Makkal (Ki. Rajanarayanan)', order_index: 4, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i3-l5', parent_id: 'std-10-i3', level: 'lesson', title_ta: 'தொகாநிலைத் தொடர்கள் (இலக்கணம்)', title_en: 'Thogaanilaith Thodargal (Grammar)', order_index: 5, exam_ids: EXAM_IDS, is_active: true },

  // Iyal 4
  { id: 'std-10-i4-l1', parent_id: 'std-10-i4', level: 'lesson', title_ta: 'செயற்கை நுண்ணறிவு (உரைநடை)', title_en: 'Seyarkai Nunnarivu (Artificial Intelligence)', order_index: 1, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i4-l2', parent_id: 'std-10-i4', level: 'lesson', title_ta: 'பெருமாள் திருமொழி (குலசேகராழ்வார்)', title_en: 'Perumal Thirumozhi (Kulasekara Azhwar)', order_index: 2, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i4-l3', parent_id: 'std-10-i4', level: 'lesson', title_ta: 'பரிபாடல் (கீரந்தையார்)', title_en: 'Paripaadal (Keeranthaiyar)', order_index: 3, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i4-l4', parent_id: 'std-10-i4', level: 'lesson', title_ta: 'விண்ணைத் தாண்டிய தன்னம்பிக்கை (ஸ்டீபன் ஹாக்கிங்)', title_en: 'Vinnaith Thaandiya Thannambikkai (Stephen Hawking)', order_index: 4, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i4-l5', parent_id: 'std-10-i4', level: 'lesson', title_ta: 'இலக்கணம் - பொது (இலக்கணம்)', title_en: 'Ilakkanam Pothu (Grammar)', order_index: 5, exam_ids: EXAM_IDS, is_active: true },

  // Iyal 5
  { id: 'std-10-i5-l1', parent_id: 'std-10-i5', level: 'lesson', title_ta: 'மொழிபெயர்ப்புக் கல்வி (உரைநடை)', title_en: 'Mozhipeyarppuk Kalvi (Translation Studies)', order_index: 1, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i5-l2', parent_id: 'std-10-i5', level: 'lesson', title_ta: 'நீதி வெண்பா (செய்குதம்பிப் பாவலர்)', title_en: 'Neethi Venba (Seikuthambi Pavalar)', order_index: 2, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i5-l3', parent_id: 'std-10-i5', level: 'lesson', title_ta: 'திருவிளையாடற் புராணம் (பரஞ்சோதி முனிவர்)', title_en: 'Thiruvilaiyadar Puranam (Paranjothi Munivar)', order_index: 3, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i5-l4', parent_id: 'std-10-i5', level: 'lesson', title_ta: 'புதிய நம்பிக்கை (மேரி மெக்லியோட் பெத்யூன்)', title_en: 'Puthiya Nambikkai (Mary McLeod Bethune)', order_index: 4, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i5-l5', parent_id: 'std-10-i5', level: 'lesson', title_ta: 'வினா, விடை வகைகள், பொருள்கோள் (இலக்கணம்)', title_en: 'Vina, Vidai Vagaigal, Porulkol (Grammar)', order_index: 5, exam_ids: EXAM_IDS, is_active: true },

  // Iyal 6
  { id: 'std-10-i6-l1', parent_id: 'std-10-i6', level: 'lesson', title_ta: 'நிகழ்கலை (உரைநடை)', title_en: 'Nigazhkalai (Performing Arts)', order_index: 1, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i6-l2', parent_id: 'std-10-i6', level: 'lesson', title_ta: 'பூத்தொடுத்தல் (உமா மகேஸ்வரி)', title_en: 'Poothodutthal (Uma Maheswari)', order_index: 2, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i6-l3', parent_id: 'std-10-i6', level: 'lesson', title_ta: 'முத்துக்குமாரசாமி பிள்ளைத்தமிழ் (குமரகுருபரர்)', title_en: 'Muthukumarasamy Pillaithamizh (Kumaraguruparar)', order_index: 3, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i6-l4', parent_id: 'std-10-i6', level: 'lesson', title_ta: 'கம்பராமாயணம் (கம்பர்)', title_en: 'Kambaramayanam (Kambar)', order_index: 4, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i6-l5', parent_id: 'std-10-i6', level: 'lesson', title_ta: 'பாய்ச்சல் (சா. கந்தசாமி சிறுகதை)', title_en: 'Paaichal (Sa. Kandasamy)', order_index: 5, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i6-l6', parent_id: 'std-10-i6', level: 'lesson', title_ta: 'அகப்பொருள் இலக்கணம் (இலக்கணம்)', title_en: 'Agapporul Ilakkanam (Grammar)', order_index: 6, exam_ids: EXAM_IDS, is_active: true },

  // Iyal 7
  { id: 'std-10-i7-l1', parent_id: 'std-10-i7', level: 'lesson', title_ta: 'சிற்றகல் ஒளி (ம.பொ. சிவஞானம் தன்வரலாறு)', title_en: 'Sitragal Oli (Ma.Po.Si Biography)', order_index: 1, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i7-l2', parent_id: 'std-10-i7', level: 'lesson', title_ta: 'ஏர் புதிதா? (கு.ப. ராஜகோபாலன்)', title_en: 'Aer Pudhithaa? (Ku.Pa. Rajagopalan)', order_index: 2, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i7-l3', parent_id: 'std-10-i7', level: 'lesson', title_ta: 'மெய்க்கீர்த்தி (இரண்டாம் இராசராச சோழன்)', title_en: 'Meikkeerthi (Rajaraja Chola II)', order_index: 3, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i7-l4', parent_id: 'std-10-i7', level: 'lesson', title_ta: 'சிலப்பதிகாரம் (இளங்கோவடிகள்)', title_en: 'Silappathikaram (Ilango Adigal)', order_index: 4, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i7-l5', parent_id: 'std-10-i7', level: 'lesson', title_ta: 'மங்கையராய்ப் பிறப்பதற்கே... (உரைநடை)', title_en: 'Mangaiyaraaip Pirappatharke... (Women Achievers)', order_index: 5, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i7-l6', parent_id: 'std-10-i7', level: 'lesson', title_ta: 'புறப்பொருள் இலக்கணம் (இலக்கணம்)', title_en: 'Purapporul Ilakkanam (Grammar)', order_index: 6, exam_ids: EXAM_IDS, is_active: true },

  // Iyal 8
  { id: 'std-10-i8-l1', parent_id: 'std-10-i8', level: 'lesson', title_ta: 'சங்க இலக்கியத்தில் அறம் (முனைவர் ஆ. சிவலிங்கனார்)', title_en: 'Sanga Ilakkiyathil Aram (Dr. A. Sivalinganar)', order_index: 1, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i8-l2', parent_id: 'std-10-i8', level: 'lesson', title_ta: 'ஞானம் (தி.சொ. வேணுகோபாலன்)', title_en: 'Gnanam (T.S. Venugopalan)', order_index: 2, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i8-l3', parent_id: 'std-10-i8', level: 'lesson', title_ta: 'காலக்கணிதம் (கண்ணதாசன்)', title_en: 'Kaalakkanitham (Kannadasan)', order_index: 3, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i8-l4', parent_id: 'std-10-i8', level: 'lesson', title_ta: 'இராமானுசர் (நாடகம்)', title_en: 'Ramanujar (Drama)', order_index: 4, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i8-l5', parent_id: 'std-10-i8', level: 'lesson', title_ta: 'பா வகை, அலகிடுதல் (இலக்கணம்)', title_en: 'Paa Vagai, Alagiduthal (Grammar)', order_index: 5, exam_ids: EXAM_IDS, is_active: true },

  // Iyal 9
  { id: 'std-10-i9-l1', parent_id: 'std-10-i9', level: 'lesson', title_ta: 'ஜெயகாந்தம் (நினைவுச் சிறப்பு - உரைநடை)', title_en: 'Jayakantham (Remembrance Prose)', order_index: 1, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i9-l2', parent_id: 'std-10-i9', level: 'lesson', title_ta: 'சித்தாளு (நாகூர் ரூமி)', title_en: 'Siddhaalu (Nagore Rumi)', order_index: 2, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i9-l3', parent_id: 'std-10-i9', level: 'lesson', title_ta: 'தேம்பாவணி (வீரமாமுனிவர்)', title_en: 'Thembavani (Veeramamunivar)', order_index: 3, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i9-l4', parent_id: 'std-10-i9', level: 'lesson', title_ta: 'ஒருவன் இருக்கிறான் (கு. அழகிரிசாமி)', title_en: 'Oruvan Irukkiraan (Ku. Azhagirisamy)', order_index: 4, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i9-l5', parent_id: 'std-10-i9', level: 'lesson', title_ta: 'அணிகள் (இலக்கணம்)', title_en: 'Anigal (Grammar - Figures of Speech)', order_index: 5, exam_ids: EXAM_IDS, is_active: true },
  { id: 'std-10-i9-l6', parent_id: 'std-10-i9', level: 'lesson', title_ta: 'திருக்குறள்', title_en: 'Thirukkural', order_index: 6, exam_ids: EXAM_IDS, is_active: true },
];

const IYAL_FILES = [
  { file: 'Question Bank/Tamil/Standard_10/10th_Tamil_Iyal_1.jsonl', unitId: 'std-10-i1' },
  { file: 'Question Bank/Tamil/Standard_10/10th_Tamil_Iyal_2.jsonl', unitId: 'std-10-i2' },
  { file: 'Question Bank/Tamil/Standard_10/10th_Tamil_Iyal_3.jsonl', unitId: 'std-10-i3' },
  { file: 'Question Bank/Tamil/Standard_10/10th_Tamil_Iyal_4.jsonl', unitId: 'std-10-i4' },
  { file: 'Question Bank/Tamil/Standard_10/10th_Tamil_Iyal_5.jsonl', unitId: 'std-10-i5' },
  { file: 'Question Bank/Tamil/Standard_10/10th_Tamil_Iyal_6.jsonl', unitId: 'std-10-i6' },
  { file: 'Question Bank/Tamil/Standard_10/10th_Tamil_Iyal_7.jsonl', unitId: 'std-10-i7' },
  { file: 'Question Bank/Tamil/Standard_10/10th_Tamil_Iyal_8.jsonl', unitId: 'std-10-i8' },
  { file: 'Question Bank/Tamil/Standard_10/10th_Tamil_Iyal_9.jsonl', unitId: 'std-10-i9' },
];

const LESSON_MAP_BY_UNIT = {
  'std-10-i1': {
    annai_mozhiye: 'std-10-i1-l1',
    tamil_sol_valam: 'std-10-i1-l2',
    irattura_mozhithal: 'std-10-i1-l3',
    urai_nadaiyin_aninangal: 'std-10-i1-l4',
    eluthu_sol: 'std-10-i1-l5',
    book_back: 'std-10-i1-l5',
    kalaichorkal: 'std-10-i1-l5',
    pyq_section: 'std-10-i1-l2',
  },
  'std-10-i2': {
    ketkiratha_en_kural: 'std-10-i2-l1',
    kaatre_vaa: 'std-10-i2-l2',
    mullaippaattu: 'std-10-i2-l3',
    puyalile_oru_thoni: 'std-10-i2-l4',
    thogainilai_thodargal: 'std-10-i2-l5',
    kalaichorkal: 'std-10-i2-l5',
    pyq_section: 'std-10-i2-l5',
  },
  'std-10-i3': {
    virunthu_potruthum: 'std-10-i3-l1',
    kaasi_kaandam: 'std-10-i3-l2',
    malaipadukadaam: 'std-10-i3-l3',
    gopallapurathu_makkal: 'std-10-i3-l4',
    thoganilai_thodargal: 'std-10-i3-l5',
    kalaichorkal: 'std-10-i3-l5',
    pyq_section: 'std-10-i3-l1',
  },
  'std-10-i4': {
    seyarkai_nunnarivu: 'std-10-i4-l1',
    perumal_thirumozhi: 'std-10-i4-l2',
    paripaadal: 'std-10-i4-l3',
    vinnaith_thaandiya_thannambikkai: 'std-10-i4-l4',
    ilakkanam_pothu: 'std-10-i4-l5',
    valukkal_valuvamaithi: 'std-10-i4-l5',
    kalaichol: 'std-10-i4-l5',
    arivai_virivu_sei: 'std-10-i4-l4',
    tnpsc_pyq: 'std-10-i4-l2',
  },
  'std-10-i5': {
    mozhipeyarppuk_kalvi: 'std-10-i5-l1',
    neethi_venba: 'std-10-i5-l2',
    thiruviyaiyadal_puranam: 'std-10-i5-l3',
    puthiya_nambikkai: 'std-10-i5-l4',
    vina_vagaigal: 'std-10-i5-l5',
    vidai_vagaigal: 'std-10-i5-l5',
    porulkol_vagaigal: 'std-10-i5-l5',
    kalaichol: 'std-10-i5-l5',
    arivai_virivu_sei: 'std-10-i5-l4',
    tnpsc_pyq: 'std-10-i5-l3',
  },
  'std-10-i6': {
    nigazhkalai: 'std-10-i6-l1',
    poothodutthal: 'std-10-i6-l2',
    muthukumarasami_pillaithamizh: 'std-10-i6-l3',
    kambaramayanam: 'std-10-i6-l4',
    paaichal: 'std-10-i6-l5',
    agapporul_ilakkanam: 'std-10-i6-l6',
    karupporul_uripporul: 'std-10-i6-l6',
    kalaichol: 'std-10-i6-l6',
    arivai_virivu_sei: 'std-10-i6-l1',
    tnpsc_pyq: 'std-10-i6-l3',
  },
  'std-10-i7': {
    sitragal_oli: 'std-10-i7-l1',
    aer_pudhithaa: 'std-10-i7-l2',
    meikkeerthi: 'std-10-i7-l3',
    silappathikaram: 'std-10-i7-l4',
    mangaiyaraai_pirappadharkae: 'std-10-i7-l5',
    purapporul_ilakkanam: 'std-10-i7-l6',
    kalaichol: 'std-10-i7-l6',
    arivai_virivu_sei: 'std-10-i7-l1',
    tnpsc_pyq: 'std-10-i7-l6',
  },
  'std-10-i8': {
    sanga_ilakkiyatthil_aram: 'std-10-i8-l1',
    gnanam: 'std-10-i8-l2',
    kaalakkanitham: 'std-10-i8-l3',
    ramanujar: 'std-10-i8-l4',
    paa_vagai: 'std-10-i8-l5',
    kalaichol: 'std-10-i8-l5',
  },
  'std-10-i9': {
    jayakanthan: 'std-10-i9-l1',
    siddhaalu: 'std-10-i9-l2',
    thembavani: 'std-10-i9-l3',
    oruvan_irukkiran: 'std-10-i9-l4',
    anigal: 'std-10-i9-l5',
    thirukkural: 'std-10-i9-l6',
    kalaichol: 'std-10-i9-l5',
    unit9_overall: 'std-10-i9-l1',
  },
};

async function main() {
  const { error: uErr } = await supabase.from('syllabus_nodes').upsert(UNIT_UPDATES, { onConflict: 'id' });
  if (uErr) throw uErr;

  const { error: delErr } = await supabase
    .from('syllabus_nodes')
    .delete()
    .ilike('id', 'std-10-i%')
    .eq('level', 'lesson');
  if (delErr) throw delErr;

  const { error: insErr } = await supabase.from('syllabus_nodes').upsert(LESSON_NODES, { onConflict: 'id' });
  if (insErr) throw insErr;
  console.log('Synced syllabus_nodes for Standard 10 Iyals 1-9.');

  const nodeMap = new Map(LESSON_NODES.map((n) => [n.id, n]));
  const allUpdates = [];
  const lessonQIds = new Map();

  for (const { file, unitId } of IYAL_FILES) {
    const abs = path.resolve(file);
    const rawLines = fs.readFileSync(abs, 'utf8').split('\n');
    const outLines = [];
    const unitMap = LESSON_MAP_BY_UNIT[unitId];

    for (const raw of rawLines) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      if (!trimmed.startsWith('{')) {
        outLines.push(raw);
        continue;
      }
      const q = JSON.parse(trimmed);
      const oldLessonId = q.syllabus?.lesson_id;
      const targetLessonId = unitMap[oldLessonId] || (nodeMap.has(oldLessonId) ? oldLessonId : null);

      if (!targetLessonId || !nodeMap.has(targetLessonId)) {
        throw new Error(`Unmapped lesson_id "${oldLessonId}" for question ${q.id} in ${file}`);
      }

      const newSyllabus = {
        ...(q.syllabus || {}),
        class: '10',
        class_id: 'std-10th',
        subject_id: 'general_tamil',
        term: 'full_year',
        term_id: 'std-10th-full',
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
    const iyalMatch = lessonId.match(/std-10-i(\d+)-l\d+/);
    const iyalNum = iyalMatch ? iyalMatch[1] : '?';
    templates.push({
      id: `TEST-${node.id.toUpperCase()}`,
      title_en: `10th Std (Unit ${iyalNum}) - ${node.title_en} (${qIds.length} Qs)`,
      title_ta: `10-ஆம் வகுப்பு (இயல் ${iyalNum}): ${node.title_ta} (${qIds.length} வினாக்கள்)`,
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

