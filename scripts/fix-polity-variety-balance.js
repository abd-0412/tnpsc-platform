const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const KEYS = ['A', 'B', 'C', 'D'];

// Bilingual patches for Assertion-Reason (31 items -> overall AR becomes A=12, B=11, C=10, D=10)
// and Statement-Analysis (33 items -> all-correct drops from 53/124 to 20/124)
const PATCHES = {
  // ===== 01_indian_constitution.jsonl AR (9: keep 058,059,060 as A; 061,062->B; 063,064->C; 065,079->D) =====
  'gs-pol-const-062': {
    kind: 'assertion_reason',
    ansKey: 'B',
    taQ: 'கூற்று (A): இந்தியாவில் அடிப்படை உரிமைகள் முழுமையானவை (Absolute) அல்ல; நியாயமான கட்டுப்பாடுகளுக்கு உட்பட்டவை.\nகாரணம் (R): அடிப்படைக் கடமைகள் 1976-ஆம் ஆண்டு 42-வது அரசியலமைப்புத் திருத்தத்தால் சேர்க்கப்பட்டன.',
    enQ: 'Assertion (A): Fundamental Rights in India are not absolute; they are subject to reasonable restrictions.\nReason (R): Fundamental Duties were added to the Constitution by the 42nd Amendment Act, 1976.',
    taExp: 'இரு கூற்றுகளும் தனித்தனியே சரியானவை; ஆனால் 42-வது திருத்தத்தால் அடிப்படைக் கடமைகள் சேர்க்கப்பட்டது அடிப்படை உரிமைகளின் கட்டுப்பாடுகளுக்குக் காரணமல்ல.',
    enExp: 'Both statements are individually true, but the insertion of Fundamental Duties in 1976 is not the reason why Fundamental Rights are qualified.',
  },
  'gs-pol-const-063': {
    kind: 'assertion_reason',
    ansKey: 'C',
    taQ: 'கூற்று (A): இந்திய அரசியலமைப்பு \'கூட்டாட்சி ஆனால் ஒற்றையாட்சி சாயல் கொண்டது\' (Quasi-Federal) என கே.சி. வியர் குறிப்பிட்டார்.\nகாரணம் (R): இந்தியாவில் இரட்டைக் குடியுரிமை மற்றும் மாநிலங்களுக்குத் தனித்தனி அரசியலமைப்புகள் வழங்கப்பட்டுள்ளன.',
    enQ: 'Assertion (A): K.C. Wheare described the Indian Constitution as \'Quasi-Federal\'.\nReason (R): India provides dual citizenship and separate constitutions for each state.',
    taExp: 'கூற்று (A) சரி; காரணம் (R) தவறு — இந்தியாவில் ஒற்றைக் குடியுரிமையும் ஒரே அரசியலமைப்புமே உள்ளன.',
    enExp: 'Assertion (A) is true, but Reason (R) is false — India has single citizenship and a single Constitution.',
  },
  'gs-pol-const-064': {
    kind: 'assertion_reason',
    ansKey: 'C',
    taQ: 'கூற்று (A): நாடாளுமன்றம் அரசியலமைப்பின் \'அடிப்படைக் கட்டமைப்பை\' (Basic Structure) மாற்ற முடியாது.\nகாரணம் (R): 1951-ஆம் ஆண்டு கோலக்நாத் வழக்கில் உச்சநீதிமன்றம் இக்கோட்பாட்டை முதலில் வகுத்தது.',
    enQ: 'Assertion (A): Parliament cannot alter the \'Basic Structure\' of the Indian Constitution.\nReason (R): The Supreme Court laid down the Basic Structure doctrine in the Golaknath case in 1951.',
    taExp: 'கூற்று (A) சரி; காரணம் (R) தவறு — அடிப்படைக் கட்டமைப்புக் கோட்பாடு 1973 கேசவானந்த பாரதி வழக்கில் வகுக்கப்பட்டது.',
    enExp: 'Assertion (A) is true, but Reason (R) is false — the Basic Structure doctrine was laid down in Kesavananda Bharati (1973).',
  },
  'gs-pol-const-065': {
    kind: 'assertion_reason',
    ansKey: 'D',
    taQ: 'கூற்று (A): புதிய மாநிலத்தை உருவாக்கவோ மாநில எல்லைகளை மாற்றவோ நாடாளுமன்றத்திற்குச் சட்டப்பிரிவு 368-இன் கீழ் சிறப்புப் பெரும்பான்மை கட்டாயம் தேவை.\nகாரணம் (R): சட்டப்பிரிவு 4-இன் படி சட்டப்பிரிவு 2 மற்றும் 3-இன் கீழான மாற்றங்களைச் சாதாரணப் பெரும்பான்மையால் செய்யலாம்.',
    enQ: 'Assertion (A): Parliament compulsorily requires a special majority under Article 368 to form a new state or alter state boundaries.\nReason (R): Under Article 4, laws made under Articles 2 and 3 are passed by a simple majority and are not deemed amendments under Article 368.',
    taExp: 'கூற்று (A) தவறு (சாதாரணப் பெரும்பான்மை போதுமானது); காரணம் (R) சரி.',
    enExp: 'Assertion (A) is false (simple majority suffices); Reason (R) is true.',
  },
  'gs-pol-const-079': {
    kind: 'assertion_reason',
    ansKey: 'D',
    taQ: 'கூற்று (A): \'ஆயுதக் கிளர்ச்சி\' அடிப்படையில் தேசிய அவசரநிலை அறிவிக்கப்படும்போது, சட்டப்பிரிவு 19-இன் கீழான அடிப்படை உரிமைகள் தானாகவே நிறுத்தி வைக்கப்படும்.\nகாரணம் (R): 1978-ஆம் ஆண்டு 44-வது திருத்தத்தின்படி, \'போர் அல்லது வெளிநாட்டு ஆக்கிரமிப்பு\' அடிப்படையிலான அவசரநிலையில் மட்டுமே சட்டப்பிரிவு 19 தானாக நிறுத்தி வைக்கப்படும்.',
    enQ: 'Assertion (A): When National Emergency is declared on the ground of \'Armed Rebellion\', Fundamental Rights under Article 19 are automatically suspended.\nReason (R): Under the 44th Amendment Act (1978), Article 19 is automatically suspended only on grounds of War or External Aggression.',
    taExp: 'கூற்று (A) தவறு; காரணம் (R) சரி.',
    enExp: 'Assertion (A) is false; Reason (R) is true.',
  },

  // ===== 02_union_state_judiciary.jsonl AR (8: keep 058,059 as A; 060,061->B; 062,063->C; 064,065->D) =====
  'gs-pol-gov-060': {
    kind: 'assertion_reason',
    ansKey: 'B',
    taQ: 'கூற்று (A): இந்தியாவில் பிரதமர் மற்றும் மத்திய அமைச்சரவை கூட்டாக மக்களவைக்குப் பொறுப்பானது.\nகாரணம் (R): இந்தியக் குடியரசுத் தலைவர் 5 ஆண்டுகள் பதவிக்காலம் கொண்டவர்.',
    enQ: 'Assertion (A): The Prime Minister and Council of Ministers are collectively responsible to the Lok Sabha.\nReason (R): The President of India holds office for a term of 5 years.',
    taExp: 'இரண்டு கூற்றுகளும் தனித்தனியே சரியானவை; ஆனால் குடியரசுத் தலைவரின் பதவிக்காலம் அமைச்சரவையின் கூட்டுப் பொறுப்புக்குக் காரணமல்ல.',
    enExp: 'Both statements are individually true, but the President\'s tenure is not the reason for collective responsibility.',
  },
  'gs-pol-gov-062': {
    kind: 'assertion_reason',
    ansKey: 'C',
    taQ: 'கூற்று (A): மாநில ஆளுநர் மாநிலச் சட்டமன்றத்தால் பதவி நீக்கம் செய்யப்பட முடியாது.\nகாரணம் (R): ஆளுநர் மக்களவைச் சபாநாயகரால் நியமிக்கப்பட்டு 6 ஆண்டுகள் கட்டாயப் பதவிக்காலம் கொண்டிருப்பார்.',
    enQ: 'Assertion (A): A State Governor cannot be removed by the State Legislature.\nReason (R): The Governor is appointed by the Speaker of Lok Sabha for a fixed 6-year tenure.',
    taExp: 'கூற்று (A) சரி; காரணம் (R) தவறு — ஆளுநர் குடியரசுத் தலைவரால் நியமிக்கப்பட்டு அவரது விருப்பம் உள்ளவரை பதவியில் இருப்பார்.',
    enExp: 'Assertion (A) is true, but Reason (R) is false — the Governor is appointed by the President and holds office during his pleasure.',
  },
  'gs-pol-gov-063': {
    kind: 'assertion_reason',
    ansKey: 'C',
    taQ: 'கூற்று (A): சட்டப்பிரிவு 226-இன் கீழ் உயர்நீதிமன்றத்தின் நீதிப்பேராணை அதிகாரம், சட்டப்பிரிவு 32-இன் கீழ் உள்ள உச்சநீதிமன்ற அதிகாரத்தை விடப் பரந்தது.\nகாரணம் (R): உயர்நீதிமன்றம் அடிப்படை உரிமைகளுக்கு மட்டுமே நீதிப்பேராணை வெளியிட முடியும்; சாதாரண சட்ட உரிமைகளுக்கு வெளியிட முடியாது.',
    enQ: 'Assertion (A): The writ jurisdiction of a High Court (Art 226) is wider than that of the Supreme Court (Art 32).\nReason (R): A High Court can issue writs only for Fundamental Rights and not for ordinary legal rights.',
    taExp: 'கூற்று (A) சரி; காரணம் (R) தவறு — உயர்நீதிமன்றம் அடிப்படை உரிமைகளுக்கும் பிற சட்ட உரிமைகளுக்கும் நீதிப்பேராணை வெளியிட முடியும்.',
    enExp: 'Assertion (A) is true, but Reason (R) is false — High Courts can issue writs for both Fundamental Rights and ordinary legal rights.',
  },
  'gs-pol-gov-064': {
    kind: 'assertion_reason',
    ansKey: 'D',
    taQ: 'கூற்று (A): மாநிலச் சட்ட மேலவையை (Legislative Council) உருவாக்கவோ நீக்கவோ மாநிலச் சட்டமன்றமே தன்னிச்சையாகச் சட்டம் இயற்ற முடியும்.\nகாரணம் (R): சட்டப்பிரிவு 169-இன் படி மாநிலச் சட்டமன்றம் சிறப்புப் பெரும்பான்மையுடன் தீர்மானம் நிறைவேற்றிய பிறகு, நாடாளுமன்றமே அதைச் சட்டமாக நிறைவேற்றும்.',
    enQ: 'Assertion (A): A State Legislative Assembly can unilaterally enact a law to create or abolish a State Legislative Council.\nReason (R): Under Article 169, Parliament makes the law by simple majority after the State Assembly passes a resolution by special majority.',
    taExp: 'கூற்று (A) தவறு; காரணம் (R) சரி.',
    enExp: 'Assertion (A) is false; Reason (R) is true.',
  },
  'gs-pol-gov-065': {
    kind: 'assertion_reason',
    ansKey: 'D',
    taQ: 'கூற்று (A): உச்சநீதிமன்ற நீதிபதி ஓய்வு பெற்ற பிறகு இந்தியாவில் உள்ள எந்த உயர்நீதிமன்றத்திலும் வழக்காட முடியும்.\nகாரணம் (R): நீதித்துறையின் சுதந்திரத்தையும் நடுநிலைமையையும் பாதுகாக்க சட்டப்பிரிவு 124(7) ஓய்வுபெற்ற உச்சநீதிமன்ற நீதிபதிகள் இந்தியாவில் எங்கும் வழக்காடத் தடை விதிக்கிறது.',
    enQ: 'Assertion (A): A retired Supreme Court judge is free to plead in any High Court in India.\nReason (R): Article 124(7) prohibits retired Supreme Court judges from pleading or acting in any court in India to safeguard judicial independence.',
    taExp: 'கூற்று (A) தவறு; காரணம் (R) சரி.',
    enExp: 'Assertion (A) is false; Reason (R) is true.',
  },

  // ===== 03_local_govt_elections_bodies.jsonl AR (6: keep 047,048 as A; 049->B (plus 051 already B); 050->C; 052->D) =====
  'gs-pol-loc-049': {
    kind: 'assertion_reason',
    ansKey: 'B',
    taQ: 'கூற்று (A): நிதி ஆணையம் (Finance Commission) சட்டப்பிரிவு 280-இன் கீழ் குடியரசுத் தலைவரால் 5 ஆண்டுகளுக்கு ஒருமுறை அமைக்கப்படுகிறது.\nகாரணம் (R): இந்தியாவின் முதல் லோக்பால் தலைவராக நீதிபதி பினாகி சந்திர கோஷ் நியமிக்கப்பட்டார்.',
    enQ: 'Assertion (A): The Finance Commission is constituted by the President every 5 years under Article 280.\nReason (R): Justice Pinaki Chandra Ghose was appointed as the first Chairperson of Lokpal.',
    taExp: 'இரண்டு கூற்றுகளும் சரி; ஆனால் லோக்பால் நியமனம் நிதி ஆணையம் அமைக்கப்படுவதற்கான காரணமல்ல.',
    enExp: 'Both statements are true, but the Lokpal appointment is unrelated to the constitution of the Finance Commission.',
  },
  'gs-pol-loc-050': {
    kind: 'assertion_reason',
    ansKey: 'C',
    taQ: 'கூற்று (A): CAG (இந்தியத் தலைமைக் கணக்கு & தணிக்கை அதிகாரி) சுதந்திரமாகச் செயல்பட அரசியலமைப்புப் பாதுகாப்பு வழங்கப்பட்டுள்ளது.\nகாரணம் (R): குடியரசுத் தலைவரின் விருப்பம் உள்ளவரை (Pleasure of President) மட்டுமே பதவியில் இருப்பதால் அவரை எப்போது வேண்டுமானாலும் நீக்க முடியும்.',
    enQ: 'Assertion (A): The CAG enjoys constitutional safeguards to ensure independence.\nReason (R): He holds office during the pleasure of the President and can be removed at any time.',
    taExp: 'கூற்று (A) சரி; காரணம் (R) தவறு — CAG உச்சநீதிமன்ற நீதிபதியைப் போலவே நாடாளுமன்றத் தீர்மானத்தால் மட்டுமே நீக்கப்பட முடியும்.',
    enExp: 'Assertion (A) is true, but Reason (R) is false — the CAG can only be removed in the same manner as a Supreme Court judge.',
  },
  'gs-pol-loc-052': {
    kind: 'assertion_reason',
    ansKey: 'D',
    taQ: 'கூற்று (A): 91-வது திருத்தம் (2003) 10-வது அட்டவணையில் இருந்த \'1/3 கட்சிப் பிளவு\' (Split) விதிவிலக்கை மேலும் வலுப்படுத்தியது.\nகாரணம் (R): மொத்த உறுப்பினர்களில் 1/3 பங்கினர் பிரிந்தால் கட்சித் தாவலாகாது என்ற விதி தவறாகப் பயன்படுத்தப்பட்டதால் 91-வது திருத்தம் அதனை நீக்கியது.',
    enQ: 'Assertion (A): The 91st Amendment Act (2003) strengthened the 1/3rd \'split\' exception in the 10th Schedule.\nReason (R): Because the 1/3rd split rule was misused to justify wholesale defections, the 91st Amendment deleted it.',
    taExp: 'கூற்று (A) தவறு; காரணம் (R) சரி.',
    enExp: 'Assertion (A) is false; Reason (R) is true.',
  },

  // ===== 04_women_consumer_rule_of_law_tn_polity.jsonl AR (4: keep 028 as A; 029->B; 030->C; 031->D) =====
  'gs-pol-misc-029': {
    kind: 'assertion_reason',
    ansKey: 'B',
    taQ: 'கூற்று (A): தமிழ்நாட்டின் 69% இடஒதுக்கீட்டுச் சட்டம் 1994-இல் 76-வது திருத்தத்தால் 9-வது அட்டவணையில் சேர்க்கப்பட்டது.\nகாரணம் (R): வரதட்சணைத் தடைச் சட்டம் 1961-ஆம் ஆண்டில் இயற்றப்பட்டது.',
    enQ: 'Assertion (A): Tamil Nadu\'s 69% reservation law was placed in the 9th Schedule by the 76th Amendment Act, 1994.\nReason (R): The Dowry Prohibition Act was enacted in 1961.',
    taExp: 'இரு கூற்றுகளும் சரி; ஆனால் வரதட்சணைத் தடைச் சட்டம் தமிழ்நாட்டின் 69% இடஒதுக்கீட்டிற்குக் காரணமல்ல.',
    enExp: 'Both statements are true, but the Dowry Prohibition Act is not the reason for TN\'s 69% reservation.',
  },
  'gs-pol-misc-030': {
    kind: 'assertion_reason',
    ansKey: 'C',
    taQ: 'கூற்று (A): சட்டப்பிரிவு 15(4) & 16(4)-இன் கீழ் பின்தங்கிய வகுப்பினருக்கு இடஒதுக்கீடு வழங்குவது சமத்துவக் கோட்பாட்டிற்கு எதிரானது அல்ல.\nகாரணம் (R): \'சட்டத்தின் சமமான பாதுகாப்பு\' என்பது சமமற்றவர்களையும் எவ்வித வேறுபாடுமின்றி ஒரே மாதிரியாக நடத்த வேண்டும் என்கிறது.',
    enQ: 'Assertion (A): Reservation under Articles 15(4) and 16(4) does not violate the principle of equality.\nReason (R): \'Equal Protection of Laws\' requires treating unequals identically without any classification.',
    taExp: 'கூற்று (A) சரி; காரணம் (R) தவறு — சமமானவர்களைச் சமமாகவும், சமமற்றவர்களைத் தகுந்தவாறும் நடத்துவதே \'சட்டத்தின் சமமான பாதுகாப்பு\' ஆகும்.',
    enExp: 'Assertion (A) is true, but Reason (R) is false — Equal Protection of Laws means treating equals equally and unequals equitably.',
  },
  'gs-pol-misc-031': {
    kind: 'assertion_reason',
    ansKey: 'D',
    taQ: 'கூற்று (A): 9-வது அட்டவணையில் சேர்க்கப்படும் அனைத்துச் சட்டங்களும் நீதித்துறை மறுஆய்விலிருந்து முழுமையாகப் பாதுகாக்கப்பட்டவை ஆகும்.\nகாரணம் (R): ஐ.ஆர். கொயல்ஹோ (I.R. Coelho) வழக்கில் (2007), 1973 ஏப்ரல் 24-க்குப் பிறகு 9-வது அட்டவணையில் சேர்க்கப்பட்ட சட்டங்கள் அடிப்படைக் கட்டமைப்பை மீறினால் நீதிமன்றம் ஆய்வு செய்யலாம் எனத் தீர்ப்பளிக்கப்பட்டது.',
    enQ: 'Assertion (A): All laws placed in the 9th Schedule enjoy absolute immunity from Judicial Review.\nReason (R): In I.R. Coelho (2007), the Supreme Court held that 9th Schedule laws enacted after 24 April 1973 can be reviewed if they violate Basic Structure.',
    taExp: 'கூற்று (A) தவறு; காரணம் (R) சரி.',
    enExp: 'Assertion (A) is false; Reason (R) is true.',
  },

  // ===== 05_scert_diversity_equality_symbols.jsonl AR (3: keep 020 as A; 021->B; 022->C) =====
  'gs-pol-scert14-021': {
    kind: 'assertion_reason',
    ansKey: 'B',
    taQ: 'கூற்று (A): ஆற்று ஓங்கில் (கங்கை டால்பின்) 2010-இல் இந்தியாவின் தேசிய நீர்வாழ் உயிரினமாக அறிவிக்கப்பட்டது.\nகாரணம் (R): தமிழ்நாட்டின் புதுக்கோட்டை மாவட்டத்தில் விராலிமலை மயில் சரணாலயம் அமைந்துள்ளது.',
    enQ: 'Assertion (A): The Gangetic River Dolphin was declared India\'s National Aquatic Animal in 2010.\nReason (R): Viralimalai Peacock Sanctuary is located in Pudukkottai district of Tamil Nadu.',
    taExp: 'இரு கூற்றுகளும் சரி; ஆனால் விராலிமலை மயில் சரணாலயம் கங்கை டால்பின் அறிவிப்புக்குக் காரணமல்ல.',
    enExp: 'Both statements are true, but Viralimalai Sanctuary is unrelated to the declaration of the River Dolphin.',
  },
  'gs-pol-scert14-022': {
    kind: 'assertion_reason',
    ansKey: 'C',
    taQ: 'கூற்று (A): காந்தி ஜெயந்தி (அக்டோபர் 2) உலக அளவில் \'சர்வதேச அகிம்சை தினமாக\' கொண்டாடப்படுகிறது.\nகாரணம் (R): 1950-ஆம் ஆண்டு ஐக்கிய நாடுகள் சபை அக்டோபர் 2-ஐ சர்வதேச அகிம்சை தினமாக அறிவித்தது.',
    enQ: 'Assertion (A): Gandhi Jayanti (October 2) is observed globally as the \'International Day of Non-Violence\'.\nReason (R): The United Nations declared October 2 as International Day of Non-Violence in 1950.',
    taExp: 'கூற்று (A) சரி; காரணம் (R) தவறு — ஐ.நா. சபை 2007-ஆம் ஆண்டில் அக்டோபர் 2-ஐ சர்வதேச அகிம்சை தினமாக அறிவித்தது.',
    enExp: 'Assertion (A) is true, but Reason (R) is false — the UN declared it in 2007, not 1950.',
  },

  // ===== 06_scert_democracy_forms_pressure_groups.jsonl AR (3: keep 020 as A; 021->C; 022->D) =====
  'gs-pol-scert67-021': {
    kind: 'assertion_reason',
    ansKey: 'C',
    taQ: 'கூற்று (A): இந்திய நாடாளுமன்ற ஜனநாயகத்தில், குடியரசுத் தலைவர் பெயரளவுத் தலைவராகவும், பிரதமர் அரசாங்கத்தின் உண்மைத் தலைவராகவும் உள்ளனர்.\nகாரணம் (R): நாடாளுமன்ற முறையில் அமைச்சரவை மாநிலங்களவைக்கு மட்டுமே பொறுப்பானது.',
    enQ: 'Assertion (A): In India\'s Parliamentary Democracy, the President is the nominal head while the Prime Minister is the real head.\nReason (R): Under the Parliamentary system, the Council of Ministers is responsible only to the Rajya Sabha.',
    taExp: 'கூற்று (A) சரி; காரணம் (R) தவறு — மத்திய அமைச்சரவை மக்களவைக்கு (Lok Sabha) கூட்டாகப் பொறுப்பானது.',
    enExp: 'Assertion (A) is true, but Reason (R) is false — the Council of Ministers is collectively responsible to the Lok Sabha.',
  },
  'gs-pol-scert67-022': {
    kind: 'assertion_reason',
    ansKey: 'D',
    taQ: 'கூற்று (A): அழுத்தக் குழுக்கள் தேர்தல்களில் நேரடியாகப் போட்டியிட்டு ஆட்சி அமைப்பதை நோக்கமாகக் கொண்டுள்ளன.\nகாரணம் (R): அழுத்தக் குழுக்கள் தேர்தல்களில் போட்டியிடாமல், அரசாங்கக் கொள்கைகளில் செல்வாக்கு செலுத்தி குறிப்பிட்ட நலன்களைப் பாதுகாக்கின்றன.',
    enQ: 'Assertion (A): Pressure Groups directly contest elections with the aim of forming the government.\nReason (R): Pressure Groups do not contest elections, but influence public policy to protect specific interests.',
    taExp: 'கூற்று (A) தவறு; காரணம் (R) சரி.',
    enExp: 'Assertion (A) is false; Reason (R) is true.',
  },

  // ===== 07_scert_citizenship_secularism_social_justice_hr.jsonl AR (4: keep 028 as A; 029->B; 030->C; 031->D) =====
  'gs-pol-scert89-029': {
    kind: 'assertion_reason',
    ansKey: 'B',
    taQ: 'கூற்று (A): இந்திய அரசியலமைப்பு அனைத்துக் குடிமக்களுக்கும் ஒற்றைக் குடியுரிமையை மட்டுமே வழங்குகிறது.\nகாரணம் (R): தேசிய மனித உரிமைகள் ஆணையம் (NHRC) 1993 அக்டோபர் 12 அன்று நிறுவப்பட்டது.',
    enQ: 'Assertion (A): The Indian Constitution provides only Single Citizenship for all citizens.\nReason (R): The National Human Rights Commission (NHRC) was established on 12 October 1993.',
    taExp: 'இரு கூற்றுகளும் சரி; ஆனால் NHRC நிறுவப்பட்டமை ஒற்றைக் குடியுரிமைக்குக் காரணமல்ல.',
    enExp: 'Both statements are true, but the establishment of NHRC is unrelated to Single Citizenship.',
  },
  'gs-pol-scert89-030': {
    kind: 'assertion_reason',
    ansKey: 'C',
    taQ: 'கூற்று (A): 1951-ஆம் ஆண்டு செண்பகம் துரைராஜன் வழக்கிற்குப் பிறகு இந்திய அரசியலமைப்பின் முதல் திருத்தம் கொண்டு வரப்பட்டது.\nகாரணம் (R): இதன் மூலம் பின்தங்கிய வகுப்பினருக்குச் சிறப்பு ஏற்பாடுகள் செய்ய சட்டப்பிரிவு 21A சேர்க்கப்பட்டது.',
    enQ: 'Assertion (A): The First Constitutional Amendment Act (1951) was enacted after the Champakam Dorairajan case.\nReason (R): It inserted Article 21A to provide special provisions for backward classes.',
    taExp: 'கூற்று (A) சரி; காரணம் (R) தவறு — முதல் திருத்தத்தால் சட்டப்பிரிவு 15(4) சேர்க்கப்பட்டது; 21A 2002-இல் 86-வது திருத்தத்தால் சேர்க்கப்பட்டது.',
    enExp: 'Assertion (A) is true, but Reason (R) is false — Article 15(4) was added in 1951, whereas Article 21A was added in 2002.',
  },
  'gs-pol-scert89-031': {
    kind: 'assertion_reason',
    ansKey: 'D',
    taQ: 'கூற்று (A): தமிழ்நாடு மாநில மனித உரிமைகள் ஆணையம் (SHRC) மத்தியப் பட்டியலில் உள்ள மனித உரிமை மீறல்களையும் விசாரிக்க முடியும்.\nகாரணம் (R): மாநிலப் பட்டியல் மற்றும் பொதுப் பட்டியலில் உள்ள மனித உரிமை மீறல்களை மட்டுமே SHRC விசாரிக்க முடியும்; மத்தியப் பட்டியல் NHRC-க்கு உரியது.',
    enQ: 'Assertion (A): A State Human Rights Commission (SHRC) can inquire into human rights violations under the Union List.\nReason (R): An SHRC can inquire only into matters in the State and Concurrent Lists, while Union List matters fall under NHRC.',
    taExp: 'கூற்று (A) தவறு; காரணம் (R) சரி.',
    enExp: 'Assertion (A) is false; Reason (R) is true.',
  },

  // ===== 08_scert_tn_politics_environment_foreign_policy.jsonl AR (3: keep 024 as A; 025->B; 026->D) =====
  'gs-pol-scert10-025': {
    kind: 'assertion_reason',
    ansKey: 'B',
    taQ: 'கூற்று (A): 1989-இல் அபாயகரமான கழிவுகளின் எல்லை தாண்டிய நகர்வு மீதான பேசல் உடன்படிக்கை உருவாக்கப்பட்டது.\nகாரணம் (R): 1967-இல் சி.என். அண்ணாதுரை தலைமையிலான முதல் திமுக அரசு அமைந்தது.',
    enQ: 'Assertion (A): The Basel Convention on Transboundary Movements of Hazardous Wastes was adopted in 1989.\nReason (R): In 1967, the first DMK government headed by C.N. Annadurai was formed in Tamil Nadu.',
    taExp: 'இரு கூற்றுகளும் சரி; ஆனால் 1967 தமிழக அரசு 1989 பேசல் உடன்படிக்கைக்குக் காரணமல்ல.',
    enExp: 'Both statements are true, but the 1967 TN election is unrelated to the 1989 Basel Convention.',
  },
  'gs-pol-scert10-026': {
    kind: 'assertion_reason',
    ansKey: 'D',
    taQ: 'கூற்று (A): 1977-ஆம் ஆண்டின் 43-வது திருத்தம் உச்சநீதிமன்றம் மற்றும் உயர்நீதிமன்றங்களின் நீதிப் புனராய்வு அதிகாரத்தை முற்றிலும் ரத்து செய்தது.\nகாரணம் (R): 42-வது திருத்தத்தால் குறைக்கப்பட்ட நீதிமன்றங்களின் நீதிப் புனராய்வு மற்றும் நீதிப்பேராணை அதிகாரங்களை 43-வது திருத்தம் மீட்டெடுத்தது.',
    enQ: 'Assertion (A): The 43rd Constitutional Amendment Act (1977) completely abolished the judicial review powers of the Supreme Court and High Courts.\nReason (R): The 43rd Amendment restored the judicial review and writ jurisdiction curtailed by the 42nd Amendment.',
    taExp: 'கூற்று (A) தவறு; காரணம் (R) சரி.',
    enExp: 'Assertion (A) is false; Reason (R) is true.',
  },

  // ===== 09_polity_landmark_cases_amendments_current.jsonl AR (3: 024->B; 025->C; 026->D) =====
  'gs-pol-rank-024': {
    kind: 'assertion_reason',
    ansKey: 'B',
    taQ: 'கூற்று (A): 99-வது அரசியலமைப்புத் திருத்தச் சட்டத்தை (NJAC) 2015-இல் உச்சநீதிமன்றம் செல்லாது என அறிவித்தது.\nகாரணம் (R): 92-வது அரசியலமைப்புத் திருத்தம் (2003) 8-வது அட்டவணையில் போடோ, டோக்ரி, மைதிலி, சாந்தலி ஆகிய 4 மொழிகளைச் சேர்த்தது.',
    enQ: 'Assertion (A): The Supreme Court struck down the 99th Constitutional Amendment Act (NJAC) in 2015.\nReason (R): The 92nd Amendment Act (2003) added Bodo, Dogri, Maithili, and Santhali to the 8th Schedule.',
    taExp: 'இரு கூற்றுகளும் சரி; ஆனால் 92-வது திருத்தம் NJAC ரத்து செய்யப்பட்டதற்குக் காரணமல்ல.',
    enExp: 'Both statements are true, but the 92nd Amendment is unrelated to the striking down of NJAC.',
  },
  'gs-pol-rank-025': {
    kind: 'assertion_reason',
    ansKey: 'C',
    taQ: 'கூற்று (A): சட்டப்பிரிவு 356-இன் கீழ் குடியரசுத் தலைவர் ஆட்சி அறிவிக்கப்படுவதை நீதிமன்றம் மறுஆய்வு செய்ய முடியும்.\nகாரணம் (R): எஸ்.ஆர். பொம்மை வழக்கில் (1994), குடியரசுத் தலைவரின் முடிவை எவ்வித நீதிமன்றமும் கேள்வி கேட்க முடியாது எனத் தீர்ப்பளிக்கப்பட்டது.',
    enQ: 'Assertion (A): A proclamation of President\'s Rule under Article 356 is subject to Judicial Review.\nReason (R): In S.R. Bommai (1994), the Supreme Court held that the President\'s satisfaction is beyond judicial scrutiny.',
    taExp: 'கூற்று (A) சரி; காரணம் (R) தவறு — எஸ்.ஆர். பொம்மை வழக்கில் குடியரசுத் தலைவரின் திருப்தி நீதிப் புனராய்வுக்கு உட்பட்டது என்றே தீர்ப்பளிக்கப்பட்டது.',
    enExp: 'Assertion (A) is true, but Reason (R) is false — S.R. Bommai held that Article 356 proclamations are subject to judicial review.',
  },
  'gs-pol-rank-026': {
    kind: 'assertion_reason',
    ansKey: 'D',
    taQ: 'கூற்று (A): 9-வது அட்டவணையில் 1973 ஏப்ரல் 24-க்குப் பிறகு சேர்க்கப்பட்ட சட்டங்கள் நீதிப் புனராய்விலிருந்து முழு விலக்குப் பெற்றுள்ளன.\nகாரணம் (R): ஐ.ஆர். கோயல்ஹோ வழக்கில் (2007), அடிப்படைக் கட்டமைப்பை மீறும் 9-வது அட்டவணைச் சட்டங்கள் ரத்து செய்யப்படலாம் எனத் தீர்ப்பளிக்கப்பட்டது.',
    enQ: 'Assertion (A): Laws placed in the 9th Schedule after 24 April 1973 enjoy complete immunity from Judicial Review.\nReason (R): In I.R. Coelho (2007), the Supreme Court held that 9th Schedule laws violating the Basic Structure can be struck down.',
    taExp: 'கூற்று (A) தவறு; காரணம் (R) சரி.',
    enExp: 'Assertion (A) is false; Reason (R) is true.',
  },

  // ===================== STATEMENT ANALYSIS VARIETY (33 items across 01..09) =====================
  'gs-pol-const-023': {
    kind: 'statement_analysis',
    taQ: 'இந்திய தேசியச் சின்னங்கள் குறித்து தவறான கூற்று எது?\nI. தேசிய கீதம் (ஜன கண மன) 1950 ஜனவரி 24 அன்று ஏற்றுக்கொள்ளப்பட்டது.\nII. தேசிய நதியாகக் கங்கை 2014-இல் அறிவிக்கப்பட்டது.\nIII. தேசிய நீர்வாழ் உயிரினமாக ஆற்று ஓங்கில் 2010-இல் அறிவிக்கப்பட்டது.',
    enQ: 'Which statement is INCORRECT regarding India\'s National Symbols?\nI. National Anthem was adopted on 24 January 1950.\nII. Ganga was declared the National River in 2014.\nIII. River Dolphin was declared the National Aquatic Animal in 2010.',
    taCorrect: 'II மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'III மட்டும் தவறு', 'எதுவுமில்லை (அனைத்தும் சரி)'],
    enCorrect: 'II only is incorrect',
    enWrongs: ['I only is incorrect', 'III only is incorrect', 'None (All are correct)'],
    taExp: 'தேசிய நதியாகக் கங்கை 2008-ஆம் ஆண்டில் அறிவிக்கப்பட்டது (2014 அல்ல). எனவே II மட்டும் தவறு.',
    enExp: 'Ganga was declared the National River in 2008 (not 2014). Hence II only is incorrect.',
  },
  'gs-pol-const-024': {
    kind: 'statement_analysis',
    taQ: 'அரசியலமைப்பு நிர்ணய சபை குறித்து ஆராய்க:\nI. 1946 டிசம்பர் 11 அன்று டாக்டர் சச்சிதானந்த சின்ஹா நிரந்தரத் தலைவரானார்.\nII. அரசியலமைப்பை உருவாக்க 2 ஆண்டுகள், 11 மாதங்கள், 18 நாட்கள் எடுத்துக்கொள்ளப்பட்டன.\nIII. 1950 ஜனவரி 26 அன்று அரசியலமைப்பு நடைமுறைக்கு வந்தது.\nசரியானவை எவை?',
    enQ: 'Consider the Constituent Assembly:\nI. Dr. Sachchidananda Sinha became the permanent President on 11 Dec 1946.\nII. It took 2 years, 11 months, and 18 days to frame the Constitution.\nIII. The Constitution came into force on 26 Jan 1950.\nWhich are correct?',
    taCorrect: 'II மற்றும் III மட்டுமே சரி',
    taWrongs: ['I மற்றும் II மட்டுமே சரி', 'I மற்றும் III மட்டுமே சரி', 'I, II மற்றும் III அனைத்தும்'],
    enCorrect: 'II and III only',
    enWrongs: ['I and II only', 'I and III only', 'All (I, II and III)'],
    taExp: '1946 டிசம்பர் 11 அன்று டாக்டர் இராஜேந்திர பிரசாத் நிரந்தரத் தலைவரானார் (சின்ஹா தற்காலிகத் தலைவர்). எனவே II, III மட்டுமே சரி.',
    enExp: 'Dr. Rajendra Prasad became the permanent President on 11 Dec 1946 (Sinha was interim President). Hence II and III only.',
  },
  'gs-pol-const-025': {
    kind: 'statement_analysis',
    taQ: 'அரசியலமைப்பு நிர்ணய சபை குறித்து தவறானது எது?\nI. தொடக்கத்தில் மொத்த உறுப்பினர்கள் 389; பிரிவினைக்குப் பிறகு 299 ஆனது.\nII. இதில் மொத்தம் 25 பெண் உறுப்பினர்கள் இடம்பெற்றிருந்தனர்.\nIII. தமிழ்நாட்டைச் சேர்ந்த அம்மு சுவாமிநாதன் இதில் உறுப்பினராக இருந்தார்.',
    enQ: 'Which statement is INCORRECT about the Constituent Assembly?\nI. Total strength was 389 originally, reduced to 299 after Partition.\nII. It included 25 women members.\nIII. Ammu Swaminathan from Madras/TN was a member.',
    taCorrect: 'II மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'III மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'II only is incorrect',
    enWrongs: ['I only is incorrect', 'III only is incorrect', 'All are correct'],
    taExp: 'அரசியலமைப்பு நிர்ணய சபையில் மொத்தம் 15 பெண் உறுப்பினர்கள் இடம்பெற்றிருந்தனர் (25 அல்ல).',
    enExp: 'There were 15 women members in the Constituent Assembly (not 25).',
  },
  'gs-pol-const-026': {
    kind: 'statement_analysis',
    taQ: 'அரசியலமைப்பின் முகப்புரை குறித்து ஆராய்க:\nI. இதுவரை மூன்று முறை திருத்தப்பட்டுள்ளது.\nII. 42-வது திருத்தத்தால் சமதர்ம, மதச்சார்பற்ற, ஒருமைப்பாடு ஆகிய 3 சொற்கள் சேர்க்கப்பட்டன.\nIII. முகப்புரை 1946 டிசம்பர் 13 குறிக்கோள் தீர்மானத்தின் அடிப்படையில் உருவானது.\nசரியானவை எவை?',
    enQ: 'Consider the Preamble:\nI. Amended three times so far.\nII. Added Socialist, Secular, and Integrity via the 42nd Amendment.\nIII. Based on Nehru\'s Objectives Resolution (13 Dec 1946).\nWhich are correct?',
    taCorrect: 'II மற்றும் III மட்டுமே சரி',
    taWrongs: ['I மற்றும் II மட்டுமே சரி', 'I மற்றும் III மட்டுமே சரி', 'I, II மற்றும் III அனைத்தும்'],
    enCorrect: 'II and III only',
    enWrongs: ['I and II only', 'I and III only', 'All (I, II and III)'],
    taExp: 'முகப்புரை இதுவரை ஒரே ஒரு முறை (1976, 42-வது திருத்தம்) மட்டுமே திருத்தப்பட்டுள்ளது. எனவே II, III மட்டுமே சரி.',
    enExp: 'The Preamble has been amended only once (42nd Amendment, 1976). Hence II and III only.',
  },
  'gs-pol-const-032': {
    kind: 'statement_analysis',
    taQ: 'சமத்துவ உரிமை இணைகளில் தவறானது எது?\n1. சட்டப்பிரிவு 15 — மதம், இனம், சாதி, பாலினம் அடிப்படையில் பாகுபாடு தடை\n2. சட்டப்பிரிவு 17 — பொது வேலைவாய்ப்பில் சம வாய்ப்பு\n3. சட்டப்பிரிவு 18 — பட்டங்கள் ஒழிப்பு',
    enQ: 'Which pair under Right to Equality is INCORRECTLY matched?\n1. Article 15 — Prohibition of discrimination\n2. Article 17 — Equality of opportunity in public employment\n3. Article 18 — Abolition of titles',
    taCorrect: '2 மட்டும் தவறு',
    taWrongs: ['1 மட்டும் தவறு', '3 மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: '2 only is incorrect',
    enWrongs: ['1 only is incorrect', '3 only is incorrect', 'All are correct'],
    taExp: 'சட்டப்பிரிவு 16 பொது வேலைவாய்ப்பில் சம வாய்ப்பையும், சட்டப்பிரிவு 17 தீண்டாமை ஒழிப்பையும் கூறுகிறது.',
    enExp: 'Article 16 deals with public employment; Article 17 deals with abolition of untouchability.',
  },
  'gs-pol-const-034': {
    kind: 'statement_analysis',
    taQ: '86-வது அரசியலமைப்புத் திருத்தம் (2002) குறித்து ஆராய்க:\nI. சட்டப்பிரிவு 21A (6–14 வயதுக் கல்வி) அடிப்படை உரிமையானது.\nII. சட்டப்பிரிவு 51A(k)-இல் 11-வது அடிப்படைக் கடமை சேர்க்கப்பட்டது.\nIII. இது சொத்துரிமையை அடிப்படை உரிமையிலிருந்து நீக்கியது.\nசரியானவை எவை?',
    enQ: 'Consider the 86th Amendment Act (2002):\nI. Inserted Article 21A (6–14 years education as FR).\nII. Added the 11th Fundamental Duty under Article 51A(k).\nIII. Removed Right to Property from Fundamental Rights.\nWhich are correct?',
    taCorrect: 'I மற்றும் II மட்டுமே சரி',
    taWrongs: ['II மற்றும் III மட்டுமே சரி', 'I மற்றும் III மட்டுமே சரி', 'அனைத்தும் சரி'],
    enCorrect: 'I and II only',
    enWrongs: ['II and III only', 'I and III only', 'All are correct'],
    taExp: 'சொத்துரிமையை நீக்கியது 1978-ஆம் ஆண்டு 44-வது திருத்தம் ஆகும். எனவே I, II மட்டுமே சரி.',
    enExp: 'Right to Property was removed by the 44th Amendment (1978). Hence I and II only.',
  },
  'gs-pol-const-035': {
    kind: 'statement_analysis',
    taQ: 'அடிப்படைக் கடமைகள் குறித்து தவறானது எது?\nI. 1976-இல் சுவரன் சிங் குழுப் பரிந்துரையின்படி 10 கடமைகள் சேர்க்கப்பட்டன.\nII. இவை அமெரிக்க அரசியலமைப்பிலிருந்து பெறப்பட்டவை.\nIII. வர்மா குழு (1999) அடிப்படைக் கடமைகளைச் செயல்படுத்துவது தொடர்பானது.',
    enQ: 'Which statement is INCORRECT about Fundamental Duties?\nI. 10 duties were added in 1976 on Swaran Singh Committee\'s advice.\nII. They were borrowed from the US Constitution.\nIII. The Verma Committee (1999) examined their legal enforcement.',
    taCorrect: 'II மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'III மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'II only is incorrect',
    enWrongs: ['I only is incorrect', 'III only is incorrect', 'All are correct'],
    taExp: 'அடிப்படைக் கடமைகள் சோவியத் ரஷ்ய (USSR) அரசியலமைப்பிலிருந்து பெறப்பட்டவை.',
    enExp: 'Fundamental Duties were borrowed from the USSR Constitution (not the US).',
  },
  'gs-pol-const-038': {
    kind: 'statement_analysis',
    taQ: 'அவசரநிலை (Emergency) குறித்து ஆராய்க:\nI. தேசிய அவசரநிலையின் (Art 352) போது சட்டப்பிரிவு 20 மற்றும் 21 ஆகியவற்றை நிறுத்தி வைக்க முடியாது.\nII. இந்தியாவில் தேசிய அவசரநிலை 5 முறை அறிவிக்கப்பட்டுள்ளது.\nIII. நிதி நெருக்கடி நிலை (Art 360) 1991-இல் ஒருமுறை அறிவிக்கப்பட்டது.\nசரியான கூற்று எது?',
    enQ: 'Consider Emergency Provisions:\nI. Articles 20 and 21 cannot be suspended during National Emergency (Art 352).\nII. National Emergency has been declared 5 times in India.\nIII. Financial Emergency (Art 360) was proclaimed once in 1991.\nWhich is correct?',
    taCorrect: 'I மட்டும் சரி',
    taWrongs: ['I மற்றும் II மட்டுமே சரி', 'II மற்றும் III மட்டுமே சரி', 'அனைத்தும் சரி'],
    enCorrect: 'I only',
    enWrongs: ['I and II only', 'II and III only', 'All are correct'],
    taExp: 'தேசிய அவசரநிலை 3 முறையே (1962, 1971, 1975) அறிவிக்கப்பட்டுள்ளது; நிதி நெருக்கடி (Art 360) இதுவரை ஒருமுறை கூட அறிவிக்கப்படவில்லை. I மட்டும் சரி.',
    enExp: 'National Emergency was declared 3 times (1962, 1971, 1975) and Financial Emergency has never been proclaimed. I only.',
  },
  'gs-pol-const-043': {
    kind: 'statement_analysis',
    taQ: 'மத்திய-மாநில உறவுக் குழுக்களில் தவறான இணை எது?\nI. ராஜமன்னார் குழு — 1969 (தமிழ்நாடு அரசு)\nII. சர்க்காரியா குழு — 1993 (மத்திய அரசு)\nIII. பூஞ்சி குழு — 2007 (மத்திய அரசு)',
    enQ: 'Which pair regarding Centre-State Relations Commissions is INCORRECT?\nI. Rajamannar Committee — 1969 (TN Govt)\nII. Sarkaria Commission — 1993 (Union Govt)\nIII. Punchhi Commission — 2007 (Union Govt)',
    taCorrect: 'II மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'III மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'II only is incorrect',
    enWrongs: ['I only is incorrect', 'III only is incorrect', 'All are correct'],
    taExp: 'சர்க்காரியா குழு 1983-ஆம் ஆண்டில் அமைக்கப்பட்டது (1993 அல்ல).',
    enExp: 'The Sarkaria Commission was appointed in 1983 (not 1993).',
  },
  'gs-pol-gov-028': {
    kind: 'statement_analysis',
    taQ: 'மத்திய அமைச்சரவை குறித்து தவறானது எது?\nI. அமைச்சரவை கூட்டாக மாநிலங்களவைக்குப் பொறுப்பானது.\nII. ஒவ்வொரு அமைச்சரும் குடியரசுத் தலைவரின் விருப்பம் உள்ளவரை பதவியில் இருப்பார்.\nIII. அமைச்சராக நியமிக்கப்பட்டவர் 6 மாதங்களுக்குள் நாடாளுமன்ற உறுப்பினராக வேண்டும்.',
    enQ: 'Which statement is INCORRECT regarding the Union Council of Ministers?\nI. Collectively responsible to the Rajya Sabha.\nII. Individually hold office during the pleasure of the President.\nIII. A non-MP Minister must become an MP within 6 months.',
    taCorrect: 'I மட்டும் தவறு',
    taWrongs: ['II மட்டும் தவறு', 'III மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'I only is incorrect',
    enWrongs: ['II only is incorrect', 'III only is incorrect', 'All are correct'],
    taExp: 'மத்திய அமைச்சரவை கூட்டாக மக்களவைக்கு (Lok Sabha) பொறுப்பானது (மாநிலங்களவைக்கு அல்ல).',
    enExp: 'The Council of Ministers is collectively responsible to the Lok Sabha (not Rajya Sabha).',
  },
  'gs-pol-gov-034': {
    kind: 'statement_analysis',
    taQ: 'மாநிலச் சட்ட மேலவை (Legislative Council) குறித்து ஆராய்க:\nI. அதிகபட்ச உறுப்பினர் எண்ணிக்கை சட்டப்பேரவையின் 1/3 பங்கிற்கு மிகாமல் இருக்க வேண்டும்.\nII. குறைந்தபட்ச உறுப்பினர் எண்ணிக்கை 60 ஆகும்.\nIII. சட்டப்பிரிவு 169-இன் கீழ் இதனை உருவாக்கவோ நீக்கவோ நாடாளுமன்றத்தால் முடியும்.\nசரியானவை எவை?',
    enQ: 'Examine the State Legislative Council:\nI. Maximum strength cannot exceed 1/3rd of the Legislative Assembly.\nII. Minimum strength is 60.\nIII. Parliament can create or abolish it under Article 169.\nWhich are correct?',
    taCorrect: 'I மற்றும் III மட்டுமே சரி',
    taWrongs: ['I மற்றும் II மட்டுமே சரி', 'II மற்றும் III மட்டுமே சரி', 'அனைத்தும் சரி'],
    enCorrect: 'I and III only',
    enWrongs: ['I and II only', 'II and III only', 'All are correct'],
    taExp: 'சட்ட மேலவையின் குறைந்தபட்ச உறுப்பினர் எண்ணிக்கை 40 ஆகும் (60 அல்ல). எனவே I மற்றும் III மட்டுமே சரி.',
    enExp: 'Minimum strength of a Legislative Council is 40 (not 60). Hence I and III only.',
  },
  'gs-pol-gov-038': {
    kind: 'statement_analysis',
    taQ: 'குடியரசுத் தலைவரின் பதவி நீக்க நடைமுறை (Art 61) குறித்து தவறானது எது?\nI. பதவி நீக்கத் தீர்மானத்தை மக்களவையில் மட்டுமே தொடங்க முடியும்.\nII. குற்றச்சாட்டுக்கு அவையின் 1/4 பங்கினர் கையொப்பமிட்டு 14 நாட்கள் முன் அறிவிப்பு வழங்க வேண்டும்.\nIII. தீர்மானம் இரு அவைகளிலும் மொத்த உறுப்பினர்களில் 2/3 பங்கு பெரும்பான்மையால் நிறைவேற்றப்பட வேண்டும்.',
    enQ: 'Which is INCORRECT regarding Impeachment of the President (Article 61)?\nI. Can be initiated only in the Lok Sabha.\nII. Charges must be signed by 1/4th members with 14 days\' notice.\nIII. Must be passed by a 2/3rd majority of total membership of both Houses.',
    taCorrect: 'I மட்டும் தவறு',
    taWrongs: ['II மட்டும் தவறு', 'III மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'I only is incorrect',
    enWrongs: ['II only is incorrect', 'III only is incorrect', 'All are correct'],
    taExp: 'குடியரசுத் தலைவர் பதவி நீக்கத் தீர்மானத்தை நாடாளுமன்றத்தின் எந்த அவையிலும் (மக்களவை அல்லது மாநிலங்களவை) தொடங்கலாம்.',
    enExp: 'Impeachment charges can be initiated in either House of Parliament.',
  },
  'gs-pol-gov-041': {
    kind: 'statement_analysis',
    taQ: 'கூட்டு அமர்வு (Joint Sitting - Art 108) குறித்து ஆராய்க:\nI. சாதாரண மசோதா மீது கூட்டு அமர்வு கூட்டலாம்.\nII. பண மசோதா (Money Bill) மீதும் கூட்டு அமர்வு கூட்டலாம்.\nIII. அரசியலமைப்புத் திருத்த மசோதா மீது கூட்டு அமர்வு கூட்ட முடியாது.\nசரியானவை எவை?',
    enQ: 'Consider Joint Sitting (Article 108):\nI. Available for Ordinary Bills.\nII. Available for Money Bills.\nIII. NOT available for Constitutional Amendment Bills.\nWhich are correct?',
    taCorrect: 'I மற்றும் III மட்டுமே சரி',
    taWrongs: ['I மற்றும் II மட்டுமே சரி', 'II மற்றும் III மட்டுமே சரி', 'அனைத்தும் சரி'],
    enCorrect: 'I and III only',
    enWrongs: ['I and II only', 'II and III only', 'All are correct'],
    taExp: 'பண மசோதா மற்றும் அரசியலமைப்புத் திருத்த மசோதா ஆகிய இரண்டிற்குமே கூட்டு அமர்வு கூட்ட முடியாது.',
    enExp: 'Joint sitting is NOT available for Money Bills or Constitutional Amendment Bills. Hence I and III only.',
  },
  'gs-pol-loc-023': {
    kind: 'statement_analysis',
    taQ: 'இந்தியத் தேர்தல் ஆணையம் (Art 324) குறித்து தவறானது எது?\nI. இது குடியரசுத் தலைவர், நாடாளுமன்றம், சட்டமன்றம் மற்றும் ஊராட்சித் தேர்தல்களை நடத்துகிறது.\nII. தற்போது இதில் 1 தலைமைத் தேர்தல் ஆணையரும் 2 தேர்தல் ஆணையர்களும் உள்ளனர்.\nIII. தலைமைத் தேர்தல் ஆணையரின் பதவிக்காலம் 6 ஆண்டுகள் அல்லது 65 வயது.',
    enQ: 'Which statement is INCORRECT about the Election Commission of India (Art 324)?\nI. It conducts elections to Parliament, State Legislatures, President, and Panchayats.\nII. Currently a 3-member body (1 CEC + 2 ECs).\nIII. Tenure is 6 years or 65 years of age.',
    taCorrect: 'I மட்டும் தவறு',
    taWrongs: ['II மட்டும் தவறு', 'III மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'I only is incorrect',
    enWrongs: ['II only is incorrect', 'III only is incorrect', 'All are correct'],
    taExp: 'ஊராட்சி மற்றும் நகராட்சித் தேர்தல்களை நடத்துவது மாநிலத் தேர்தல் ஆணையம் (SEC) ஆகும் (ECI அல்ல).',
    enExp: 'Panchayat and Municipal elections are conducted by State Election Commissions, not ECI.',
  },
  'gs-pol-loc-030': {
    kind: 'statement_analysis',
    taQ: 'லோக்பால் மற்றும் லோக்ஆயுக்தா குறித்து ஆராய்க:\nI. முதன்முதலில் லோக்ஆயுக்தா அமைப்பை 1971-இல் நிறுவிய மாநிலம் தமிழ்நாடு.\nII. இந்தியாவின் முதல் லோக்பால் தலைவர் நீதிபதி பினாகி சந்திர கோஷ்.\nIII. தமிழ்நாடு லோக்ஆயுக்தா சட்டம் 2018-இல் நிறைவேற்றப்பட்டது.\nசரியானவை எவை?',
    enQ: 'Consider Lokpal and Lokayukta:\nI. Tamil Nadu was the first state to establish Lokayukta in 1971.\nII. Justice Pinaki Chandra Ghose was the first Chairperson of Lokpal.\nIII. Tamil Nadu passed its Lokayukta Act in 2018.\nWhich are correct?',
    taCorrect: 'II மற்றும் III மட்டுமே சரி',
    taWrongs: ['I மற்றும் II மட்டுமே சரி', 'I மற்றும் III மட்டுமே சரி', 'அனைத்தும் சரி'],
    enCorrect: 'II and III only',
    enWrongs: ['I and II only', 'I and III only', 'All are correct'],
    taExp: 'முதன்முதலில் லோக்ஆயுக்தாவை 1971-இல் நிறுவிய மாநிலம் மகாராஷ்டிரா ஆகும். எனவே II, III மட்டுமே சரி.',
    enExp: 'Maharashtra was the first state to establish Lokayukta in 1971. Hence II and III only.',
  },
  'gs-pol-misc-011': {
    kind: 'statement_analysis',
    taQ: 'மகளிர் அதிகாரமளித்தல் சட்டங்களில் தவறான ஆண்டு எது?\nI. வரதட்சணைத் தடைச் சட்டம் — 1961.\nII. குடும்ப வன்முறையிலிருந்து பெண்களைப் பாதுகாக்கும் சட்டம் — 1995.\nIII. பணியிடங்களில் பாலியல் துன்புறுத்தல் தடுப்புச் சட்டம் (POSH) — 2013.',
    enQ: 'Which year is INCORRECTLY matched regarding Women Empowerment Laws?\nI. Dowry Prohibition Act — 1961.\nII. Protection of Women from Domestic Violence Act — 1995.\nIII. POSH Act — 2013.',
    taCorrect: 'II மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'III மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'II only is incorrect',
    enWrongs: ['I only is incorrect', 'III only is incorrect', 'All are correct'],
    taExp: 'குடும்ப வன்முறையிலிருந்து பெண்களைப் பாதுகாக்கும் சட்டம் 2005-இல் இயற்றப்பட்டது (1995 அல்ல).',
    enExp: 'The Domestic Violence Act was enacted in 2005 (not 1995).',
  },
  'gs-pol-misc-013': {
    kind: 'statement_analysis',
    taQ: 'தமிழ்நாடு சமூக நீதி வரலாறு குறித்து ஆராய்க:\nI. 1921-இல் நீதிக்கட்சி அரசு முதல் வகுப்புவாரி அரசாணையை (Communal G.O.) வெளியிட்டது.\nII. 1927-இல் P. சுப்பராயன் அரசு \'Quota System\' கொண்டுவந்தது.\nIII. தமிழ்நாட்டின் 69% இடஒதுக்கீட்டில் MBC-க்கு 10% வழங்கப்பட்டுள்ளது.\nசரியானவை எவை?',
    enQ: 'Consider Social Justice in Tamil Nadu:\nI. Justice Party issued the first Communal G.O. in 1921.\nII. P. Subbarayan\'s government implemented the quota G.O. in 1927.\nIII. In TN\'s 69% reservation, MBC has 10%.\nWhich are correct?',
    taCorrect: 'I மற்றும் II மட்டுமே சரி',
    taWrongs: ['II மற்றும் III மட்டுமே சரி', 'I மற்றும் III மட்டுமே சரி', 'அனைத்தும் சரி'],
    enCorrect: 'I and II only',
    enWrongs: ['II and III only', 'I and III only', 'All are correct'],
    taExp: 'தமிழ்நாட்டில் MBC-க்கு 20% இடஒதுக்கீடு வழங்கப்பட்டுள்ளது (BC 30%, MBC 20%, SC 18%, ST 1%).',
    enExp: 'MBC has 20% reservation in Tamil Nadu (BC 30%, MBC 20%, SC 18%, ST 1%).',
  },
  'gs-pol-misc-018': {
    kind: 'statement_analysis',
    taQ: 'சட்டப்பிரிவு 371 சிறப்பு ஏற்பாடுகளில் தவறானது எது?\nI. சட்டப்பிரிவு 371A — நாகாலாந்து.\nII. சட்டப்பிரிவு 371D & 371E — ஆந்திரப் பிரதேசம் & தெலங்கானா.\nIII. சட்டப்பிரிவு 371J — தமிழ்நாடு.',
    enQ: 'Which pair under Article 371 is INCORRECT?\nI. Article 371A — Nagaland.\nII. Articles 371D & 371E — Andhra Pradesh & Telangana.\nIII. Article 371J — Tamil Nadu.',
    taCorrect: 'III மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'II மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'III only is incorrect',
    enWrongs: ['I only is incorrect', 'II only is incorrect', 'All are correct'],
    taExp: 'சட்டப்பிரிவு 371J கர்நாடகாவின் ஹைதராபாத்-கர்நாடகா பகுதியுடன் தொடர்புடையது.',
    enExp: 'Article 371J relates to the Hyderabad-Karnataka region of Karnataka.',
  },
  'gs-pol-scert14-010': {
    kind: 'statement_analysis',
    taQ: 'இந்தியாவின் மொழிப் பன்முகத்தன்மை குறித்து ஆராய்க:\nI. 2011 கணக்கெடுப்பின்படி இந்தி (43.63%) முதலிடத்தில் உள்ளது.\nII. தமிழ் மொழி 5.89% மக்கள் தொகையுடன் 5-வது இடத்தில் உள்ளது.\nIII. 8-வது அட்டவணையில் தற்போது 18 மொழிகள் மட்டுமே உள்ளன.\nசரியானவை எவை?',
    enQ: 'Consider Linguistic Diversity in India:\nI. Hindi (43.63%) is the most spoken language (2011 Census).\nII. Tamil ranks 5th with 5.89% population.\nIII. The 8th Schedule currently contains only 18 languages.\nWhich are correct?',
    taCorrect: 'I மற்றும் II மட்டுமே சரி',
    taWrongs: ['II மற்றும் III மட்டுமே சரி', 'I மற்றும் III மட்டுமே சரி', 'அனைத்தும் சரி'],
    enCorrect: 'I and II only',
    enWrongs: ['II and III only', 'I and III only', 'All are correct'],
    taExp: '8-வது அட்டவணையில் தற்போது 22 மொழிகள் உள்ளன (18 அல்ல).',
    enExp: 'The 8th Schedule currently has 22 languages (not 18).',
  },
  'gs-pol-scert14-013': {
    kind: 'statement_analysis',
    taQ: 'இந்தியாவின் இயற்கை தேசியச் சின்னங்களில் தவறான ஆண்டு எது?\nI. மயில் — 1963; புலி — 1973.\nII. ஆற்று ஓங்கில் — 2010; யானை — 2010.\nIII. லாக்டோபேசில்லஸ் டெல்புருக்கி — 2018.',
    enQ: 'Which year is INCORRECT regarding India\'s Natural National Symbols?\nI. Peacock — 1963; Tiger — 1973.\nII. River Dolphin — 2010; Elephant — 2010.\nIII. Lactobacillus delbrueckii — 2018.',
    taCorrect: 'III மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'II மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'III only is incorrect',
    enWrongs: ['I only is incorrect', 'II only is incorrect', 'All are correct'],
    taExp: 'லாக்டோபேசில்லஸ் டெல்புருக்கி 2012-ஆம் ஆண்டில் தேசிய நுண்ணுயிரியாக அறிவிக்கப்பட்டது.',
    enExp: 'Lactobacillus delbrueckii was declared the National Microorganism in 2012.',
  },
  'gs-pol-scert67-012': {
    kind: 'statement_analysis',
    taQ: 'இந்தியாவில் \'நோட்டா\' (NOTA) மற்றும் \'விவிபாட்\' (VVPAT) குறித்து ஆராய்க:\nI. நோட்டா (NOTA) மற்றும் விவிபாட் (VVPAT) 2014 பொதுத் தேர்தலில் அறிமுகப்படுத்தப்பட்டன.\nII. நோட்டாவை அறிமுகப்படுத்திய உலகின் முதல் நாடு இந்தியா ஆகும்.\nIII. VVPAT வாக்காளர் செலுத்திய வாக்கை உறுதிசெய்யும் காகிதச் சீட்டை அச்சிடுகிறது.\nசரியானவை எவை?',
    enQ: 'Examine NOTA and VVPAT in India:\nI. Both NOTA and VVPAT were first introduced in the 2014 General Election.\nII. India was the first country in the world to introduce NOTA.\nIII. VVPAT prints a paper slip verifying the cast vote.\nWhich are correct?',
    taCorrect: 'I மற்றும் III மட்டுமே சரி',
    taWrongs: ['I மற்றும் II மட்டுமே சரி', 'II மற்றும் III மட்டுமே சரி', 'அனைத்தும் சரி'],
    enCorrect: 'I and III only',
    enWrongs: ['I and II only', 'II and III only', 'All are correct'],
    taExp: 'நோட்டாவை அறிமுகப்படுத்திய உலகின் 14-வது நாடு இந்தியா ஆகும் (முதல் நாடு அல்ல).',
    enExp: 'India was the 14th country in the world to introduce NOTA (not the first).',
  },
  'gs-pol-scert89-013': {
    kind: 'statement_analysis',
    taQ: 'அயலவர் (Alien) மற்றும் குடியேறியவர் (Immigrant) குறித்து தவறானது எது?\nI. ஒரு நாட்டில் வசிக்கும் குடிமக்கள் அல்லாத அனைவரும் \'அயலவர்\' எனப்படுவர்.\nII. நிரந்தரமாக வசிக்கவும் வேலை செய்யவும் உரிமை பெற்ற அயலவர் \'குடியேறியவர்\' எனப்படுவார்.\nIII. குடியேறியவர்கள் அந்நாட்டின் பிறப்பு வழி குடிமக்களாக மட்டுமே இருப்பர்.',
    enQ: 'Which statement is INCORRECT regarding \'Alien\' and \'Immigrant\'?\nI. \'Alien\' refers to all non-citizens residing in a country.\nII. An alien granted permission to reside and work permanently is an \'Immigrant\'.\nIII. Immigrants are always citizens by birth of that country.',
    taCorrect: 'III மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'II மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'III only is incorrect',
    enWrongs: ['I only is incorrect', 'II only is incorrect', 'All are correct'],
    taExp: 'அயலவர் மற்றும் குடியேறியவர் இரு சொற்களுமே ஒரு நாட்டின் குடிமக்கள் அல்லாதவர்களையே குறிக்கின்றன.',
    enExp: 'Both terms refer to non-citizens of a country.',
  },
  'gs-pol-scert89-014': {
    kind: 'statement_analysis',
    taQ: 'சமூக நீதி வரலாறு குறித்து ஆராய்க:\nI. 1892 ட்ரெமென்கீரே அறிக்கையால் 12 லட்சம் ஏக்கர் \'பஞ்சமி நிலங்கள்\' விநியோகிக்கப்பட்டன.\nII. பஞ்சமர் பள்ளிகளை \'ஆதிதிராவிடர் பள்ளிகள்\' என அழைக்க அயோத்திதாசர் & சிங்காரவேலர் வலியுறுத்தினர்.\nIII. 1891 மலையாளி நினைவூட்டல் மெட்ராஸ் மாகாணத்தில் சமர்ப்பிக்கப்பட்டது.\nசரியானவை எவை?',
    enQ: 'Examine Social Justice milestones:\nI. Tremenheere Report (1892) led to distribution of 12 lakh acres (\'Panchami\' lands).\nII. Panchamar schools were termed \'Adi Dravida\' schools by Ayothidasar and Singaravelar.\nIII. The Malayali Memorial (1891) was submitted in Madras Presidency.\nWhich are correct?',
    taCorrect: 'I மற்றும் II மட்டுமே சரி',
    taWrongs: ['II மற்றும் III மட்டுமே சரி', 'I மற்றும் III மட்டுமே சரி', 'அனைத்தும் சரி'],
    enCorrect: 'I and II only',
    enWrongs: ['II and III only', 'I and III only', 'All are correct'],
    taExp: '1891 மலையாளி நினைவூட்டல் திருவிதாங்கூரில் சமர்ப்பிக்கப்பட்டது (மெட்ராஸ் அல்ல).',
    enExp: 'The Malayali Memorial (1891) was submitted in Travancore (not Madras).',
  },
  'gs-pol-scert89-015': {
    kind: 'statement_analysis',
    taQ: 'தமிழ்நாடு இடஒதுக்கீடு வரலாறு குறித்து தவறானது எது?\nI. சட்டநாதன் ஆணையப் பரிந்துரையால் 1971-இல் BC 31% மற்றும் SC/ST 18% வழங்கப்பட்டது.\nII. 1979 அரசாணை (MS 1156) BC இடஒதுக்கீட்டிற்கு ₹9,000 வருமான உச்சவரம்பு நிர்ணயித்தது (பின்னர் ரத்தானது).\nIII. 1989-இல் MBC-க்கு 15% பிரிக்கப்பட்டு மொத்த இடஒதுக்கீடு 69% ஆனது.',
    enQ: 'Which is INCORRECT regarding reservation expansion in Tamil Nadu?\nI. Sattanathan Commission (1971) led to 31% BC and 18% SC/ST.\nII. G.O. MS 1156 (1979) fixed ₹9,000 income ceiling for BC (later withdrawn).\nIII. In 1989, 15% was carved out for MBC bringing total to 69%.',
    taCorrect: 'III மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'II மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'III only is incorrect',
    enWrongs: ['I only is incorrect', 'II only is incorrect', 'All are correct'],
    taExp: '1989-இல் மிகப் பிற்படுத்தப்பட்டோருக்கு (MBC) 20% பிரிக்கப்பட்டது (15% அல்ல).',
    enExp: 'In 1989, 20% was carved out for MBC (not 15%).',
  },
  'gs-pol-scert89-017': {
    kind: 'statement_analysis',
    taQ: 'உலகளாவிய மனித உரிமைகள் அறிவிப்பு (UDHR) குறித்து ஆராய்க:\nI. எலினார் ரூஸ்வெல்ட் தலைமையிலான ஐ.நா. ஆணையத்தால் உருவாக்கப்பட்டது.\nII. இது 30 சரத்துகளைக் கொண்டுள்ளது.\nIII. இதன் நினைவாக அக்டோபர் 24 அன்று மனித உரிமைகள் தினம் அனுசரிக்கப்படுகிறது.\nசரியானவை எவை?',
    enQ: 'Examine the UDHR:\nI. Drafted under the leadership of Eleanor Roosevelt.\nII. Contains 30 Articles.\nIII. Human Rights Day is observed on October 24.\nWhich are correct?',
    taCorrect: 'I மற்றும் II மட்டுமே சரி',
    taWrongs: ['II மற்றும் III மட்டுமே சரி', 'I மற்றும் III மட்டுமே சரி', 'அனைத்தும் சரி'],
    enCorrect: 'I and II only',
    enWrongs: ['II and III only', 'I and III only', 'All are correct'],
    taExp: 'மனித உரிமைகள் தினம் டிசம்பர் 10 அன்று அனுசரிக்கப்படுகிறது (அக்டோபர் 24 ஐ.நா. தினம்).',
    enExp: 'Human Rights Day is observed on December 10 (October 24 is UN Day).',
  },
  'gs-pol-scert89-018': {
    kind: 'statement_analysis',
    taQ: 'தேசிய மனித உரிமைகள் ஆணையம் (NHRC) குறித்து தவறானது எது?\nI. 1993 அக்டோபர் 12 அன்று நிறுவப்பட்ட அரசியலமைப்புச் சாரா (சட்டப்பூர்வ) அமைப்பு.\nII. இதன் தலைவர் ஓய்வுபெற்ற இந்தியத் தலைமை நீதிபதி (CJI) ஆவார்.\nIII. இதன் பதவிக்காலம் 10 ஆண்டுகள் அல்லது 75 வயது ஆகும்.',
    enQ: 'Which is INCORRECT regarding the National Human Rights Commission (NHRC)?\nI. Statutory body established on 12 October 1993.\nII. Chairperson is a retired Chief Justice of India (per SCERT).\nIII. Tenure is 10 years or 75 years of age.',
    taCorrect: 'III மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'II மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'III only is incorrect',
    enWrongs: ['I only is incorrect', 'II only is incorrect', 'All are correct'],
    taExp: 'NHRC தலைவர் & உறுப்பினர்கள் 70 வயது வரை பதவியில் இருப்பர் (75 அல்ல).',
    enExp: 'NHRC Chairperson and members hold office up to 70 years of age (not 75).',
  },
  'gs-pol-scert89-019': {
    kind: 'statement_analysis',
    taQ: 'குழந்தைகள் உரிமைகள் & சட்டங்கள் குறித்து ஆராய்க:\nI. UN CRC உடன்படிக்கை 18 வயதுக்குட்பட்டவர்களைக் குழந்தை என வரையறுக்கிறது.\nII. POCSO சட்டம் 2012-இன் கீழ் குழந்தை மீண்டும் மீண்டும் சாட்சியமளிக்க அழைக்கப்படுவதில்லை.\nIII. குழந்தைத் தொழிலாளர் (தடை & ஒழுங்குமுறை) சட்டம் 1996-இல் இயற்றப்பட்டது.\nசரியானவை எவை?',
    enQ: 'Consider Child Rights and Laws:\nI. UN CRC defines a child as below 18 years.\nII. Under POCSO Act 2012, the child is not called repeatedly to testify.\nIII. The Child Labour (Prohibition & Regulation) Act was enacted in 1996.\nWhich are correct?',
    taCorrect: 'I மற்றும் II மட்டுமே சரி',
    taWrongs: ['II மற்றும் III மட்டுமே சரி', 'I மற்றும் III மட்டுமே சரி', 'அனைத்தும் சரி'],
    enCorrect: 'I and II only',
    enWrongs: ['II and III only', 'I and III only', 'All are correct'],
    taExp: 'குழந்தைத் தொழிலாளர் (தடை & ஒழுங்குமுறை) சட்டம் 1986-இல் இயற்றப்பட்டது (1996 அல்ல).',
    enExp: 'The Child Labour (Prohibition and Regulation) Act was enacted in 1986 (not 1996).',
  },
  'gs-pol-scert89-020': {
    kind: 'statement_analysis',
    taQ: 'தேர்தல் சீர்திருத்தக் குழுக்களில் தவறான கூற்று எது?\nI. தர்குண்டே குழு (1974) மற்றும் தினேஷ் கோஸ்வாமி குழு (1990) தேர்தல் சீர்திருத்தங்களுக்காக அமைக்கப்பட்டன.\nII. இந்திரஜித் குப்தா குழு (1998) அரசு நிதி உதவி (State Funding) வழங்கப் பரிந்துரைத்தது.\nIII. சுயேச்சை வேட்பாளர்களுக்கும் பணமாகவே அரசு நிதி வழங்க வேண்டும் என இந்திரஜித் குப்தா குழு பரிந்துரைத்தது.',
    enQ: 'Which statement is INCORRECT regarding Electoral Reforms Committees?\nI. Tarkunde (1974) and Dinesh Goswami (1990) Committees examined electoral reforms.\nII. Indrajit Gupta Committee (1998) endorsed State Funding of Elections.\nIII. Indrajit Gupta Committee recommended cash funding even for independent candidates.',
    taCorrect: 'III மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'II மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'III only is incorrect',
    enWrongs: ['I only is incorrect', 'II only is incorrect', 'All are correct'],
    taExp: 'அங்கீகரிக்கப்பட்ட கட்சிகளுக்கு மட்டுமே பொருளாக (In kind) அரசு நிதி வழங்கலாம் என இந்திரஜித் குப்தா குழு கூறியது.',
    enExp: 'It recommended state funding only "in kind" for recognised parties, excluding independents.',
  },
  'gs-pol-scert10-010': {
    kind: 'statement_analysis',
    taQ: 'நீதிக்கட்சி ஆட்சியின் (1920–1937) சீர்திருத்தங்களில் தவறானது எது?\nI. மருத்துவக் கல்விக்கான கட்டாய சமஸ்கிருத அறிவு நீக்கப்பட்டது.\nII. இந்து சமய அறநிலைய வாரியம் நிறுவப்பட்டது.\nIII. அண்ணாமலைப் பல்கலைக்கழகம் (1929) ஆங்கிலேயரால் மட்டுமே தடை செய்யப்பட்டது.',
    enQ: 'Which is INCORRECT regarding Justice Party reforms (1920–1937)?\nI. Removed mandatory Sanskrit for medical admission.\nII. Established the Hindu Religious Endowment Board.\nIII. Annamalai University (1929) was banned during Justice Party rule.',
    taCorrect: 'III மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'II மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'III only is incorrect',
    enWrongs: ['I only is incorrect', 'II only is incorrect', 'All are correct'],
    taExp: 'நீதிக்கட்சி ஆட்சிக் காலத்திலேயே அண்ணாமலைப் பல்கலைக்கழகம் (1929) மற்றும் ஆந்திரப் பல்கலைக்கழகம் (1926) நிறுவப்பட்டன.',
    enExp: 'Annamalai University (1929) and Andhra University (1926) were established under Justice Party rule.',
  },
  'gs-pol-scert10-011': {
    kind: 'statement_analysis',
    taQ: 'தமிழ்நாடு முதலமைச்சர்கள் குறித்து ஆராய்க:\nI. சி. ராஜாஜி (1937–1939) முதல் காங்கிரஸ் அமைச்சரவைக்குத் தலைமை தாங்கினார்.\nII. 1952-இல் குடியரசு அரசியலமைப்பின் கீழ் முதல் தேர்ந்தெடுக்கப்பட்ட அமைச்சரவையை சி. ராஜாஜி அமைத்தார்.\nIII. 1967-இல் எம்.ஜி. இராமச்சந்திரன் முதல் திமுக அரசை அமைத்தார்.\nசரியானவை எவை?',
    enQ: 'Consider Chief Ministers of Tamil Nadu:\nI. C. Rajaji (1937–1939) headed the first Congress ministry.\nII. C. Rajaji formed the first elected ministry under the Republic Constitution in 1952.\nIII. M.G. Ramachandran formed the first DMK government in 1967.\nWhich are correct?',
    taCorrect: 'I மற்றும் II மட்டுமே சரி',
    taWrongs: ['II மற்றும் III மட்டுமே சரி', 'I மற்றும் III மட்டுமே சரி', 'அனைத்தும் சரி'],
    enCorrect: 'I and II only',
    enWrongs: ['II and III only', 'I and III only', 'All are correct'],
    taExp: '1967-இல் முதல் திமுக அரசை அமைத்தவர் சி.என். அண்ணாதுரை ஆவார் (எம்.ஜி.ஆர். 1977-இல் அதிமுக அரசை அமைத்தார்).',
    enExp: 'C.N. Annadurai formed the first DMK government in 1967 (M.G. Ramachandran formed the AIADMK government in 1977).',
  },
  'gs-pol-scert10-018': {
    kind: 'statement_analysis',
    taQ: '42-வது (1976) மற்றும் 44-வது (1978) திருத்தங்கள் குறித்து தவறானது எது?\nI. 42-வது திருத்தம் மக்களவைப் பதவிக்காலத்தை 6 ஆண்டுகளாக உயர்த்தியது; 44-வது திருத்தம் 5 ஆண்டுகளாக மீட்டெடுத்தது.\nII. 42-வது திருத்தம் 5 பாடங்களை மாநிலப் பட்டியலிலிருந்து பொதுப் பட்டியலுக்கு மாற்றியது.\nIII. 44-வது திருத்தம் சொத்துரிமையை அடிப்படைக் கடமையாக (Art 51A) சேர்த்தது.',
    enQ: 'Which is INCORRECT regarding the 42nd (1976) and 44th (1978) Amendments?\nI. 42nd raised Lok Sabha term to 6 years; 44th restored it to 5 years.\nII. 42nd shifted 5 subjects from State List to Concurrent List.\nIII. 44th moved Right to Property into Fundamental Duties (Art 51A).',
    taCorrect: 'III மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'II மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'III only is incorrect',
    enWrongs: ['I only is incorrect', 'II only is incorrect', 'All are correct'],
    taExp: '44-வது திருத்தம் சொத்துரிமையை அடிப்படை உரிமையிலிருந்து நீக்கி சட்டப்பிரிவு 300A-இன் கீழ் சட்ட உரிமையாக்கியது.',
    enExp: 'The 44th Amendment made Right to Property a legal right under Article 300A (not a Fundamental Duty).',
  },
  'gs-pol-rank-010': {
    kind: 'statement_analysis',
    taQ: 'முகப்புரை தொடர்பான உச்ச நீதிமன்றத் தீர்ப்புகளில் தவறானது எது?\nI. பெருபாரி யூனியன் வழக்கில் (1960) முகப்புரை அரசியலமைப்பின் ஒரு பகுதி அல்ல என உச்ச நீதிமன்றம் கூறியது.\nII. கேசவானந்த பாரதி வழக்கில் (1973) முகப்புரை அரசியலமைப்பின் ஒருங்கிணைந்த பகுதி எனத் தீர்ப்பளித்தது.\nIII. எஸ்.ஆர். பொம்மை வழக்கில் (1994) சமயச்சார்பின்மை அடிப்படைக் கட்டமைப்பில் சேராது எனக் கூறியது.',
    enQ: 'Which is INCORRECT regarding Supreme Court rulings on the Preamble?\nI. In Berubari Union (1960), SC held Preamble is NOT part of the Constitution.\nII. In Kesavananda Bharati (1973), SC held Preamble IS part of the Constitution.\nIII. In S.R. Bommai (1994), SC held Secularism is NOT part of Basic Structure.',
    taCorrect: 'III மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'II மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'III only is incorrect',
    enWrongs: ['I only is incorrect', 'II only is incorrect', 'All are correct'],
    taExp: 'எஸ்.ஆர். பொம்மை வழக்கில் (1994) சமயச்சார்பின்மை அரசியலமைப்பின் அடிப்படைக் கட்டமைப்பு என உறுதிப்படுத்தப்பட்டது.',
    enExp: 'In S.R. Bommai (1994), SC affirmed Secularism as part of the Basic Structure.',
  },
  'gs-pol-rank-014': {
    kind: 'statement_analysis',
    taQ: 'தேர்தல் ஆணையர்கள் நியமனச் சட்டம், 2023 குறித்து ஆராய்க:\nI. தேர்வுக் குழுவில் பிரதமர், மக்களவை எதிர்க்கட்சித் தலைவர் மற்றும் இந்தியத் தலைமை நீதிபதி (CJI) இடம்பெறுவர்.\nII. தேடுதல் குழுவிற்கு மத்திய சட்ட அமைச்சர் தலைமை தாங்குவார்.\nIII. தலைமைத் தேர்தல் ஆணையரை உச்ச நீதிமன்ற நீதிபதியைப் போலவே பதவி நீக்கம் செய்ய முடியும்.\nசரியானவை எவை?',
    enQ: 'Consider the CEC and Other Election Commissioners Act, 2023:\nI. Selection Committee includes the PM, Leader of Opposition in Lok Sabha, and the Chief Justice of India (CJI).\nII. Search Committee is headed by the Union Law Minister.\nIII. CEC can be removed only like a Supreme Court Judge.\nWhich are correct?',
    taCorrect: 'II மற்றும் III மட்டுமே சரி',
    taWrongs: ['I மற்றும் II மட்டுமே சரி', 'I மற்றும் III மட்டுமே சரி', 'அனைத்தும் சரி'],
    enCorrect: 'II and III only',
    enWrongs: ['I and II only', 'I and III only', 'All are correct'],
    taExp: '2023 சட்டத்தின்படி தேர்வுக் குழுவில் CJI-க்குப் பதிலாகப் பிரதமர் பரிந்துரைக்கும் ஒரு மத்திய அமைச்சர் இடம்பெறுவார். எனவே II, III மட்டுமே சரி.',
    enExp: 'Under the 2023 Act, a Union Cabinet Minister nominated by the PM replaces the CJI on the Selection Committee. Hence II and III only.',
  },
  'gs-pol-rank-016': {
    kind: 'statement_analysis',
    taQ: 'மாநிலங்களுக்கு இடையேயான உறவுகள் தொடர்பான சட்டப்பிரிவுகளில் தவறான இணை எது?\nI. சட்டப்பிரிவு 262 — நதிநீர்ப் பிரச்சினைகள் தீர்வு\nII. சட்டப்பிரிவு 263 — மாநிலங்களுக்கு இடையேயான மன்றம் (Inter-State Council)\nIII. சட்டப்பிரிவு 280 — சரக்கு மற்றும் சேவை வரி (GST) மன்றம்',
    enQ: 'Which pair regarding Inter-State Relations Articles is INCORRECT?\nI. Article 262 — Inter-state river water disputes\nII. Article 263 — Inter-State Council\nIII. Article 280 — GST Council',
    taCorrect: 'III மட்டும் தவறு',
    taWrongs: ['I மட்டும் தவறு', 'II மட்டும் தவறு', 'அனைத்தும் சரி'],
    enCorrect: 'III only is incorrect',
    enWrongs: ['I only is incorrect', 'II only is incorrect', 'All are correct'],
    taExp: 'சட்டப்பிரிவு 279A GST மன்றத்தையும், சட்டப்பிரிவு 280 நிதி ஆணையத்தையும் (Finance Commission) கூறுகின்றன.',
    enExp: 'Article 279A provides for the GST Council; Article 280 is for the Finance Commission.',
  },
};

function buildRecordOptions(correctText, wrongTexts, targetKey) {
  const obj = {};
  let w = 0;
  for (const k of KEYS) {
    obj[k] = k === targetKey ? correctText : wrongTexts[w++];
  }
  return obj;
}

function getOptionText(opts, key) {
  if (Array.isArray(opts)) return opts.find(o => o.id === key)?.text || '';
  return opts?.[key] || '';
}

function setOptionTextsBilingual(r, newKey) {
  const curKey = r.answer?.correct_option_id;
  if (!curKey || curKey === newKey) return;

  for (const lang of ['ta', 'en']) {
    const opts = r.texts?.[lang]?.options;
    if (!opts) continue;
    const correctText = getOptionText(opts, curKey);
    const wrongTexts = KEYS.filter(k => k !== curKey).map(k => getOptionText(opts, k));
    if (Array.isArray(opts)) {
      const arr = [];
      let w = 0;
      for (const k of KEYS) arr.push({ id: k, text: k === newKey ? correctText : wrongTexts[w++] });
      r.texts[lang].options = arr;
    } else {
      r.texts[lang].options = buildRecordOptions(correctText, wrongTexts, newKey);
    }
  }
  r.answer.correct_option_id = newKey;
}

(async () => {
  const dir = path.join(process.cwd(), 'Question Bank/Social_Science');
  const files = fs.readdirSync(dir).filter(f => /^0[1-9]_.*\.jsonl$/.test(f)).sort();

  const allUpdatedRows = [];

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const rawLines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
    const parsedEntries = []; // { type: 'comment'|'json', raw, obj }

    for (const line of rawLines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) {
        parsedEntries.push({ type: 'raw', raw: line });
      } else {
        const obj = JSON.parse(trimmed);
        parsedEntries.push({ type: 'json', obj });
      }
    }

    const rows = parsedEntries.filter(e => e.type === 'json').map(e => e.obj);
    const total = rows.length;
    const base = Math.floor(total / 4);
    const rem = total % 4;
    const targetTotals = {
      A: base + (rem > 0 ? 1 : 0),
      B: base + (rem > 1 ? 1 : 0),
      C: base + (rem > 2 ? 1 : 0),
      D: base,
    };

    // Apply patches first
    const arCounts = { A: 0, B: 0, C: 0, D: 0 };
    const nonARRows = [];

    for (const r of rows) {
      const p = PATCHES[r.id];
      if (p) {
        r.texts.ta.question = p.taQ;
        r.texts.en.question = p.enQ;
        r.texts.ta.explanation = p.taExp;
        r.texts.en.explanation = p.enExp;
        if (p.kind === 'assertion_reason') {
          r.answer.correct_option_id = p.ansKey;
        } else {
          // Set with current key first, will rebalance below
          r.texts.ta.options = buildRecordOptions(p.taCorrect, p.taWrongs, 'A');
          r.texts.en.options = buildRecordOptions(p.enCorrect, p.enWrongs, 'A');
          r.answer.correct_option_id = 'A';
        }
      }

      if (r.kind === 'assertion_reason') {
        arCounts[r.answer.correct_option_id]++;
      } else {
        nonARRows.push(r);
      }
    }

    // Rebalance non-AR rows to hit targetTotals exactly
    const buckets = { A: [], B: [], C: [], D: [] };
    for (const k of KEYS) {
      const need = targetTotals[k] - arCounts[k];
      if (need < 0) throw new Error(`${file}: AR count exceeded target for ${k}`);
      for (let i = 0; i < need; i++) buckets[k].push(k);
    }

    const poolKeys = [];
    while (poolKeys.length < nonARRows.length) {
      for (const k of KEYS) {
        if (buckets[k].length > 0) poolKeys.push(buckets[k].pop());
      }
    }

    nonARRows.forEach((r, idx) => {
      setOptionTextsBilingual(r, poolKeys[idx]);
    });

    // Write back JSONL file preserving comments
    const outLines = parsedEntries.map(e => (e.type === 'raw' ? e.raw : JSON.stringify(e.obj)));
    fs.writeFileSync(fullPath, outLines.join('\n'), 'utf8');
    allUpdatedRows.push(...rows);
  }

  // Now sync all 400 rows to Supabase!
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const r of allUpdatedRows) {
      const taOptsArr = Array.isArray(r.texts.ta.options)
        ? r.texts.ta.options
        : KEYS.map(k => ({ id: k, text: r.texts.ta.options[k] }));
      const enOptsArr = Array.isArray(r.texts.en.options)
        ? r.texts.en.options
        : KEYS.map(k => ({ id: k, text: r.texts.en.options[k] }));

      const dbTexts = {
        ta: {
          question: r.texts.ta.question,
          options: taOptsArr,
          explanation: r.texts.ta.explanation,
        },
        en: {
          question: r.texts.en.question,
          options: enOptsArr,
          explanation: r.texts.en.explanation,
        },
      };

      const dbAnswer = {
        correct_option_id: r.answer.correct_option_id,
      };

      await client.query(
        `UPDATE questions SET texts = $1, answer = $2, updated_at = NOW() WHERE id = $3`,
        [JSON.stringify(dbTexts), JSON.stringify(dbAnswer), r.id]
      );
    }
    await client.query('COMMIT');
    console.log('Successfully updated all 9 Polity JSONL files and synced', allUpdatedRows.length, 'questions to Supabase!');

    // Verify in DB
    const arDb = await client.query(`
      SELECT answer->>'correct_option_id' AS ans, COUNT(*)::int AS cnt
      FROM questions WHERE syllabus->>'subject_id' = 'indian_polity' AND kind = 'assertion_reason'
      GROUP BY 1 ORDER BY 1
    `);
    const allDb = await client.query(`
      SELECT answer->>'correct_option_id' AS ans, COUNT(*)::int AS cnt
      FROM questions WHERE syllabus->>'subject_id' = 'indian_polity'
      GROUP BY 1 ORDER BY 1
    `);
    console.log('=== DB ASSERTION_REASON BALANCE (43) ==='); console.table(arDb.rows);
    console.log('=== DB OVERALL POLITY A/B/C/D (400) ==='); console.table(allDb.rows);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('DB SYNC FAILED:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
})();
