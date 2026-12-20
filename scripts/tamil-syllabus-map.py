"""Deterministic incremental mapper & dual-level (topic + subtopic) coverage auditor for TNPSC General Tamil."""

import csv
import hashlib
import json
import re
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

MAPPER_RULE_VERSION = "3.1.0"


def load_env(path: Path) -> dict[str, str]:
    env: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if "=" in line and not line.startswith("#"):
            k, v = line.split("=", 1)
            env[k] = v.strip('"').strip("'")
    return env


def fetch_db_tamil_status(url: str, key: str) -> dict[str, dict]:
    db_map: dict[str, dict] = {}
    offset = 0
    limit = 1000
    while True:
        req = urllib.request.Request(
            f"{url}/rest/v1/questions?select=id,workflow,is_archived,syllabus,previous_year&limit={limit}&offset={offset}",
            headers={"apikey": key, "Authorization": f"Bearer {key}"},
        )
        with urllib.request.urlopen(req) as resp:
            batch = json.loads(resp.read().decode("utf-8"))
        for row in batch:
            if (row.get("syllabus") or {}).get("subject_id") == "general_tamil":
                db_map[row["id"]] = row
        if len(batch) < limit:
            break
        offset += limit
    return db_map


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "").strip())


def get_ta_text(q: dict) -> str:
    ta = (q.get("texts") or {}).get("ta") or {}
    qtext = ta.get("question") or ""
    if not qtext:
        blocks = ta.get("blocks") or []
        qtext = " ".join((b.get("content") or "") for b in blocks if isinstance(b, dict))
    expl = ta.get("explanation") or ""
    return norm(f"{qtext} {expl}")


def get_en_text(q: dict) -> str:
    en = (q.get("texts") or {}).get("en") or {}
    qtext = en.get("question") or ""
    if not qtext:
        blocks = en.get("blocks") or []
        qtext = " ".join((b.get("content") or "") for b in blocks if isinstance(b, dict))
    return norm(qtext).lower()


# Deterministic rules: (unit_id, topic_id, subtopic_id, base_confidence, regex_patterns)
# Never classifies by question ID! Uses text, explanation, tags, kind, lesson_id/topic_id, source chapter/reference.
RULES = [
    # Unit VI: Simple Translation
    ("exam-ta-u6-translation", "ta-u6-translation", "ta-u6-doc-translation", "high", [
        r"ஆவணத்தின் தலைப்பு", r"கோப்பு", r"மனு", r"அலுவல் கடிதம்", r"மொழிபெயர்", r"மொழி பெயர்",
        r"ஆங்கிலச்? ?சொல்", r"பிறமொழிச்? ?சொல்", r"translation",
    ]),
    ("exam-ta-u6-translation", "ta-u6-translation", "ta-u6-word-translation", "high", [
        r"pendrive", r"printer", r"keyboard", r"computer", r"பயன்பாட்டில் உள்ள ஆங்கில",
        r"ஆங்கிலச் ?சொல்லுக்கு நேரான",
    ]),
    # Unit IV: Technical Terms (including 11th/12th glossary lessons)
    ("exam-ta-u4-technical", "ta-u4-kalaichol", "ta-u4-science-med-it", "high", [
        r"கலைச்சொல்", r"கலைச் ?சொல்", r"இணையான தமிழ்ச் ?சொல்", r"ஆங்கிலச் ?சொல்லுக்கான தமிழ்",
        r"technical term", r"search engine", r"nautical mile", r"allergy", r"migration",
        r"glossary", r"கலைச்சொல்லாக்கம்",
    ]),
    ("exam-ta-u4-technical", "ta-u4-kalaichol", "ta-u4-edu-mgmt-law-geo", "high", [
        r"மேலாண்மை.*கலைச்சொல்", r"சட்டம்.*கலைச்சொல்", r"புவியியல்.*கலைச்சொல்",
        r"கல்வி.*கலைச்சொல்", r"glossary_unit",
    ]),
    # Unit V: Reading Comprehension & Proverbs/Similes/Idioms
    ("exam-ta-u5-reading", "ta-u5-idioms-proverbs", "ta-u5-uvamai-thodar", "high", [
        r"உவமைத் ?தொடர்", r"உவமையின் பொருள்", r"உவமை உணர்த்தும்",
    ]),
    ("exam-ta-u5-reading", "ta-u5-idioms-proverbs", "ta-u5-marabu-pazhamozhi", "high", [
        r"மரபுத் ?தொடர்", r"பழமொழி", r"பழமொழியின் பொருள்", r"மரபுத்தொடர்",
    ]),
    ("exam-ta-u5-reading", "ta-u5-passage-comprehension", "ta-u5-unseen-passage", "high", [
        r"கொடுக்கப்பட்ட பத்தி", r"பத்தியைப் படித்து", r"passage_based", r"பத்தி வினா",
    ]),
    ("exam-ta-u5-reading", "ta-u5-passage-comprehension", "ta-u5-news-editorial-docs", "high", [
        r"செய்தித்தாள்", r"தலையங்கம்", r"முகப்புச் செய்தி", r"அரசு சார்ந்த செய்தி", r"ஆவண உள்ளடக்கம்",
    ]),
    # Unit VII: Literature, Scholars & Service
    ("exam-ta-u7-literature", "ta-u7-thirukkural", "ta-u7-thirukkural-20", "high", [
        r"திருக்குறள்", r"திருவள்ளுவர்", r"குறட்பா", r"குறள்", r"முப்பால்", r"thirukkural",
    ]),
    ("exam-ta-u7-literature", "ta-u7-aranool", "ta-u7-aranool-9texts", "high", [
        r"நாலடியார்", r"நான்மணிக்கடிகை", r"பழமொழி நானூறு", r"முதுமொழிக்காஞ்சி",
        r"திரிகடுகம்", r"இன்னாநாற்பது", r"சிறுபஞ்சமூலம்", r"ஏலாதி", r"ஒளவையார்", r"அவ்வையார்",
        r"பதினெண்கீழ்க்கணக்கு", r"அறநூல்", r"ஆத்திசூடி", r"கொன்றை வேந்தன்", r"மூதுரை", r"நல்வழி",
    ]),
    ("exam-ta-u7-literature", "ta-u7-tamil-antiquity-dravidian", None, "high", [
        r"திராவிட மொழி", r"தமிழின் தொன்மை", r"செம்மொழி", r"கால்டுவெல்", r"பிரான்சிஸ் எல்லிஸ்",
        r"ஹீராஸ்", r"மொழிக் குடும்பம்", r"தென் திராவிட", r"நடு திராவிட", r"வட திராவிட",
        r"dravidian", r"caldwell", r"தமிழ் பிறமொழித் துணையின்றி",
    ]),
    ("exam-ta-u7-literature", "ta-u7-tamil-scholars-service", "ta-u7-uvesa-tepo-ilakkuvanar", "high", [
        r"உ\.?வே\.?சா", r"சாமிநாத", r"தெ\.?பொ\.?மீ", r"மீனாட்சி ?சுந்தரம்", r"இலக்குவனார்",
        r"தமிழ்த் தாத்தா",
    ]),
    ("exam-ta-u7-literature", "ta-u7-tamil-scholars-service", "ta-u7-pavanar-pope-veeramamunivar", "high", [
        r"தேவநேய", r"பாவாணர்", r"அகரமுதலி", r"பெருஞ்சித்திரனார்", r"பாவலரேறு",
        r"ஜி\.?யு\.?போப்", r"வீரமாமுனிவர்", r"தேம்பாவணி", r"சதுரகராதி", r"தென்மொழி", r"தமிழ்ச்சிட்டு",
        r"std-10-i1-l2", r"தமிழ்ச்சொல் வளம்",
    ]),
    ("exam-ta-u7-literature", "ta-u7-tamil-sanror", "ta-u7-sanror-13", "high", [
        r"பாவேந்தர்", r"பாரதிதாசன்", r"டி\.?கே\.?சி", r"சிதம்பரனாதர்", r"குன்றக்குடி",
        r"கண்ணதாசன்", r"காயிதே மில்லத்", r"தாரா ?பாரதி", r"வேலுநாச்சியார்",
        r"பட்டுக்கோட்டை", r"முடியரசன்", r"தமிழ் ?ஒளி", r"உருத்திரங்கண்ணனார்",
        r"கி\.?வா\.?ஜ", r"நாமக்கல் கவிஞர்", r"வெ\.?ராமலிங்கனார்", r"கல்யாணசுந்தரம்",
        r"poetry_puratchikkavi",
    ]),
    # Unit I: Grammar (Eluthu & Sol)
    ("exam-ta-u1-grammar", "ta-u1-eluthu", "ta-u1-eluthu-pirithu-serthu", "high", [
        r"பிரித்தெழு", r"பிரித்து எழு", r"சேர்த்தெழு", r"சேர்த்து எழு", r"புணர்ச்சி", r"சந்திப் ?பிழை",
        r"punarchi", r"sandhi",
    ]),
    ("exam-ta-u1-grammar", "ta-u1-eluthu", "ta-u1-eluthu-kuril-nedil", "high", [
        r"குறில்", r"நெடில்", r"மாத்திரை", r"குற்றெழுத்து", r"நெட்டெழுத்து",
    ]),
    ("exam-ta-u1-grammar", "ta-u1-eluthu", "ta-u1-eluthu-mayangoli", "high", [
        r"லகர", r"ளகர", r"ழகர", r"னகர", r"ணகர", r"ரகர", r"றகர", r"மயங்கொலி",
    ]),
    ("exam-ta-u1-grammar", "ta-u1-eluthu", "ta-u1-eluthu-inaveluthu", "high", [
        r"இனவெழுத்து", r"இன எழுத்து", r"வல்லினம்", r"மெல்லினம்", r"இடையினம்",
    ]),
    ("exam-ta-u1-grammar", "ta-u1-eluthu", "ta-u1-eluthu-suttu-vina", "high", [
        r"சுட்டு ?எழுத்து", r"வினா ?எழுத்து", r"சுட்டெழுத்து", r"வினாவெழுத்து", r"அகச்சுட்டு", r"புறச்சுட்டு",
    ]),
    ("exam-ta-u1-grammar", "ta-u1-eluthu", "ta-u1-eluthu-orumai-panmai", "high", [
        r"ஒருமை", r"பன்மை",
    ]),
    ("exam-ta-u1-grammar", "ta-u1-sol", "ta-u1-sol-verchol", "high", [
        r"வேர்ச்சொல்", r"வினைமுற்று", r"வினையெச்சம்", r"வினையாலணையும் பெயர்", r"பெயரெச்சம்",
        r"தொழிற்பெயர்", r"பகுபதம்", r"peyarecham", r"vinayecham", r"vinaimutru",
    ]),
    ("exam-ta-u1-grammar", "ta-u1-sol", "ta-u1-sol-ayarchol-thamizhchol", "high", [
        r"அயற்சொல்", r"திசைச்சொல்", r"வடசொல்", r"பிறமொழி", r"இயற்சொல்", r"திரிசொல்",
    ]),
    ("exam-ta-u1-grammar", "ta-u1-sol", "ta-u1-sol-eluthu-otru-pizhai", "high", [
        r"எழுத்துப் ?பிழை", r"ஒற்றுப் ?பிழை", r"வல்லினம் மிகு", r"வல்லினம் மிகா", r"பிழை நீக்கி", r"பிழையற்ற",
    ]),
    ("exam-ta-u1-grammar", "ta-u1-sol", "ta-u1-sol-irandu-vinaichol", "high", [
        r"இரு வினை", r"இரண்டு வினை", r"வினைச்சொல்",
    ]),
    ("exam-ta-u1-grammar", "ta-u1-sol", "ta-u1-sol-ethirchol-vinaichol", "medium", [
        r"வினை வகை", r"ஏவல் வினை", r"வியங்கோள் வினை",
    ]),
    # Unit II: Vocabulary
    ("exam-ta-u2-vocab", "ta-u2-part-i", "ta-u2-ethirchol", "high", [
        r"எதிர்ச்சொல்", r"எதிர்ச் ?சொல்",
    ]),
    ("exam-ta-u2-vocab", "ta-u2-part-i", "ta-u2-orezhuthu-orumozhi", "high", [
        r"ஓரெழுத்து ஒரு ?மொழி", r"ஓரெழுத்து",
    ]),
    ("exam-ta-u2-vocab", "ta-u2-part-i", "ta-u2-oruporul-panmozhi", "high", [
        r"ஒருபொருள்", r"ஒரு ?பொருள்", r"பன்மொழி", r"இருபொருள்", r"பல பொருள்",
    ]),
    ("exam-ta-u2-vocab", "ta-u2-part-i", "ta-u2-porundha-sol", "high", [
        r"பொருந்தா", r"பொருந்தாத", r"odd_one_out",
    ]),
    ("exam-ta-u2-vocab", "ta-u2-part-i", "ta-u2-agara-varisai", "high", [
        r"அகர ?வரிசை",
    ]),
    ("exam-ta-u2-vocab", "ta-u2-part-ii", "ta-u2-maruvu-pizhai", "high", [
        r"மரூஉ", r"ஒரு ?– ?ஓர்", r"பேச்சு வழக்கு", r"தூய தமிழ்", r"எழுத்து வழக்கு",
    ]),
    ("exam-ta-u2-vocab", "ta-u2-part-ii", "ta-u2-koditta-idam", "medium", [
        r"கோடிட்ட இட", r"பொருத்தமான சொல்",
    ]),
    ("exam-ta-u2-vocab", "ta-u2-part-iii", "ta-u2-pechu-pizhai-inaippu", "high", [
        r"இணைப்புச் ?சொல்", r"அடைப்புக்குள் உள்ள சொல்", r"சொற்களை இணைத்து", r"பேச்சு வழக்குத் தொடர்",
    ]),
    ("exam-ta-u2-vocab", "ta-u2-part-iii", "ta-u2-porul-orezhuthu-pala-porul", "high", [
        r"பல பொருள் தரும் ஒரு சொல்", r"பொருள் தரும் ஓர் எழுத்து",
    ]),
    ("exam-ta-u2-vocab", "ta-u2-part-i", "ta-u2-sollum-porulum", "medium", [
        r"சொல்லும் பொருளும்", r"பொருள் தருக", r"சரியான பொருள்", r"பொருள் யாது",
    ]),
    # Unit III: Writing Skills
    ("exam-ta-u3-writing", "ta-u3-sentence-skills", "ta-u3-sol-ozhungu", "high", [
        r"சொற்களை ஒழுங்குபடுத்தி", r"சொற்றொடர் அமை", r"சொற்களை வரிசைப்படுத்து", r"சொற்றொடரை முறைப்படுத்து",
    ]),
    ("exam-ta-u3-writing", "ta-u3-sentence-skills", "ta-u3-thodar-vagaigal", "high", [
        r"செய்வினை", r"செயப்பாட்டு ?வினை", r"தன்வினை", r"பிறவினை", r"தொடர் வகை", r"பொருள்கோள்",
    ]),
    ("exam-ta-u3-writing", "ta-u3-sentence-skills", "ta-u3-thodar-orumai-panmai", "high", [
        r"ஒருமைப் ?பன்மை பிழை", r"சரியான தொடர் எது", r"பிழையற்ற தொடர்",
    ]),
    ("exam-ta-u3-writing", "ta-u3-marabu-tamil", "ta-u3-thinai-paal-kaalam", "high", [
        r"திணை மரபு", r"பால் மரபு", r"ஆண்பால்", r"பெண்பால்", r"பலர்பால்", r"ஒன்றன்பால்", r"பலவின்பால்", r"முக்காலம்",
    ]),
    ("exam-ta-u3-writing", "ta-u3-marabu-tamil", "ta-u3-ilamai-oli-vinai-thogai", "high", [
        r"இளமைப் ?பெயர்", r"ஒலிமரபு", r"வினைமரபு", r"தொகை ?மரபு", r"மரபுத் ?தமிழ்", r"மரபுப் ?பெயர்",
    ]),
    ("exam-ta-u3-writing", "ta-u3-marabu-tamil", "ta-u3-niruthal-kuriyidu", "high", [
        r"நிறுத்தற்குறி", r"நிறுத்தல் குறியீடு", r"கால்புள்ளி", r"அரைப்புள்ளி", r"முக்கால்புள்ளி", r"முற்றுப்புள்ளி", r"வியப்புக்குறி", r"வினாக்குறி",
    ]),
    # Editorial broader grammar (Porul, Yappu, Ani, Ilakkana Kurippu, Nannool, 11th/12th grammar lessons)
    ("exam-ta-u1-grammar", "ta-u1-editorial-general-grammar", None, "medium", [
        r"அணி", r"உவமையணி", r"உருவக", r"தற்குறிப்பேற்ற", r"யாப்பு", r"வெண்பா", r"ஆசிரியப்பா",
        r"இலக்கணக் குறிப்பு", r"அளபெடை", r"தொகைநிலை", r"வேற்றுமை", r"வழு", r"வழாநிலை", r"திணை", r"துறை",
        r"பொருள் இலக்கணம்", r"அகத்திணை", r"புறத்திணை", r"poem_nannool_paayiram", r"grammar_",
        r"meyppaattiyal", r"thonmam_grammar", r"kuriyeedu_grammar", r"naalvagai_poruthangal", r"porul_mayakkam",
    ]),
    # Editorial broader literature (Sangam, Epics, Bhakti, 11th/12th prose & poetry lessons)
    ("exam-ta-u7-literature", "ta-u7-editorial-broader-literature", None, "medium", [
        r"சிலப்பதிகாரம்", r"மணிமேகலை", r"சீவக ?சிந்தாமணி", r"கம்பராமாயணம்", r"பெரியபுராணம்",
        r"புறநானூறு", r"அகநானூறு", r"குறுந்தொகை", r"நற்றிணை", r"கலித்தொகை", r"பரிபாடல்",
        r"திருமுருகாற்றுப்படை", r"மலைபடுகடாம்", r"நெடுநல்வாடை", r"பட்டினப்பாலை",
        r"தேவாரம்", r"திருவாசகம்", r"திவ்யப்பிரபந்தம்", r"ஆண்டாள்", r"பாரதியார்",
        r"தொல்காப்பியம்", r"நன்னூல்", r"சீறாப்புராணம்", r"இரட்சணிய", r"மருமக்கள் வழி", r"மனோன்மணீயம்",
        r"prose_thanjai_periyakovil", r"prose_thozhar_jeeva", r"prose_thamizhaga_kalvi_varalaaru",
        r"prose_anandarangar_naatkurippu", r"silappathikaram_arangetru", r"perumazhaikaalam",
        r"madarasapattinam", r"nadigar_thilagam", r"thiraimozhi", r"supplementary_",
    ]),
]

COMPILED_RULES = [
    (u, t, st, conf, [re.compile(p, re.IGNORECASE) for p in pats])
    for u, t, st, conf, pats in RULES
]


def classify_question(q: dict) -> dict:
    syl = q.get("syllabus") or {}
    src = q.get("source") or {}
    tags = " ".join(str(t) for t in (q.get("tags") or []))
    meta = " ".join(
        str(x or "")
        for x in [
            syl.get("topic_id"),
            syl.get("lesson_id"),
            syl.get("unit_id"),
            src.get("chapter"),
            src.get("reference"),
            q.get("kind"),
            tags,
        ]
    )
    ta_text = get_ta_text(q)
    en_text = get_en_text(q)
    haystack = f"{ta_text} {en_text} {meta}"

    hits = []
    for unit_id, topic_id, subtopic_id, base_conf, patterns in COMPILED_RULES:
        matched = [p.pattern for p in patterns if p.search(haystack)]
        if matched:
            hits.append((len(matched), unit_id, topic_id, subtopic_id, base_conf, matched))

    if not hits:
        return {
            "mapped_unit_id": None,
            "mapped_topic_id": None,
            "mapped_subtopic_id": None,
            "secondary_topic_ids": [],
            "confidence": "unmapped",
            "mapping_review_status": "unmapped",
            "mapping_method": "deterministic_none",
            "matched_signals": [],
        }

    hits.sort(key=lambda x: x[0], reverse=True)
    best = hits[0]
    distinct_topics = list(dict.fromkeys(h[2] for h in hits if h[2]))
    official_topics = [t for t in distinct_topics if "editorial" not in t]

    conf = best[4]
    review_status = "auto_proposed"

    if len(official_topics) >= 3:
        conf = "low"
        review_status = "needs_manual_review"
    elif len(official_topics) == 2 and hits[1][0] >= hits[0][0]:
        conf = "medium"
        review_status = "needs_manual_review"
    elif best[0] == 1 and best[4] == "medium":
        conf = "low"

    return {
        "mapped_unit_id": best[1],
        "mapped_topic_id": best[2],
        "mapped_subtopic_id": best[3],
        "secondary_topic_ids": [t for t in distinct_topics[1:4]],
        "confidence": conf,
        "mapping_review_status": review_status,
        "mapping_method": "deterministic_keyword_and_meta",
        "matched_signals": best[5][:5],
    }


def make_empty_bucket():
    return {
        "raw_mapped": 0,
        "high_confidence": 0,
        "medium_confidence": 0,
        "low_confidence": 0,
        "manually_reviewed": 0,
        "published_active_total": 0,
        "published_active_reviewed": 0,
        "draft_or_local_only": 0,
        "held": 0,
        "evidence_supported": 0,
        "factually_verified": 0,
        "verified_pyq_count": 0,
        "claimed_pyq_count": 0,
        "difficulty": Counter(),
        "kind": Counter(),
    }


def compute_coverage_status(node_origin: str, b: dict) -> str:
    if node_origin == "editorial_practice":
        return "Editorial practice only (excluded from official coverage)"
    pub_rev = b["published_active_reviewed"]
    pub_tot = b["published_active_total"]
    raw = b["raw_mapped"]
    if raw == 0 and pub_tot == 0:
        return "Missing"
    if pub_rev == 0:
        return "Pending mapping review"
    if pub_rev < 25:
        return "Low"
    if pub_rev < 75 or b["factually_verified"] < 10:
        return "Moderate"
    return "Sufficient for initial practice"


def main() -> None:
    root = Path(".")
    env = load_env(root / ".env.local")
    db_map = fetch_db_tamil_status(env["NEXT_PUBLIC_SUPABASE_URL"], env["SUPABASE_SERVICE_ROLE_KEY"])

    master = json.loads((root / "src" / "data" / "general_tamil_syllabus_master.json").read_text(encoding="utf-8"))
    tax_version = master["syllabus_version"]
    canonical = [
        json.loads(line)
        for line in (root / "Prepared-Bank" / "deep-review" / "canonical-drafts.ndjson").read_text(encoding="utf-8").splitlines()
        if line.strip() and (json.loads(line).get("syllabus") or {}).get("subject_id") == "general_tamil"
    ]

    held_ids = set()
    held_p = root / "Prepared-Bank" / "deep-review" / "held-ids.ndjson"
    if held_p.exists():
        for line in held_p.read_text(encoding="utf-8").splitlines():
            if line.strip():
                held_ids.add(json.loads(line)["id"])

    evidence_ok_ids = set()
    hyb_p = root / "Prepared-Bank" / "deep-review" / "hybrid" / "review-index.ndjson"
    if hyb_p.exists():
        for line in hyb_p.read_text(encoding="utf-8").splitlines():
            if line.strip():
                row = json.loads(line)
                if not row.get("weak_retrieval") and row.get("evidence"):
                    evidence_ok_ids.add(row["id"])

    out_dir = root / "Prepared-Bank" / "deep-review" / "syllabus-audit"
    out_dir.mkdir(parents=True, exist_ok=True)
    map_out = out_dir / "tamil-topic-mappings.ndjson"

    cached_reviewed: dict[str, dict] = {}
    if map_out.exists():
        for line in map_out.read_text(encoding="utf-8").splitlines():
            if line.strip():
                rec = json.loads(line)
                if rec.get("mapping_review_status") == "reviewed":
                    cached_reviewed[rec["id"]] = rec

    mapped_records = []
    topic_stats = defaultdict(make_empty_bucket)
    subtopic_stats = defaultdict(make_empty_bucket)
    unmapped_or_ambiguous = []

    for q in canonical:
        qid = q["id"]
        sig_payload = json.dumps(
            {
                "ta": get_ta_text(q),
                "en": get_en_text(q),
                "kind": q.get("kind"),
                "tags": q.get("tags"),
                "syllabus": q.get("syllabus"),
                "source_ref": (q.get("source") or {}).get("reference"),
                "taxonomy_version": tax_version,
                "rule_version": MAPPER_RULE_VERSION,
            },
            sort_keys=True,
            ensure_ascii=False,
        )
        content_sig = hashlib.sha256(sig_payload.encode("utf-8")).hexdigest()[:16]

        if qid in cached_reviewed and cached_reviewed[qid].get("content_sig") == content_sig:
            res = cached_reviewed[qid]
        else:
            cls = classify_question(q)
            res = {
                "id": qid,
                "content_sig": content_sig,
                "taxonomy_version": tax_version,
                "rule_version": MAPPER_RULE_VERSION,
                "original_textbook_syllabus": q.get("syllabus"),
                "applicable_exams": ["group_4", "group_2", "group_2a"],
                **cls,
            }

        mapped_records.append(res)
        if res["confidence"] in ("unmapped", "low") or res["mapping_review_status"] == "needs_manual_review":
            unmapped_or_ambiguous.append({
                "id": qid,
                "confidence": res["confidence"],
                "mapping_review_status": res["mapping_review_status"],
                "mapped_topic_id": res["mapped_topic_id"],
                "mapped_subtopic_id": res["mapped_subtopic_id"],
                "secondary_topic_ids": res["secondary_topic_ids"],
                "original_lesson_id": (q.get("syllabus") or {}).get("lesson_id"),
                "question_preview_ta": get_ta_text(q)[:140],
            })

        in_db = db_map.get(qid)
        wf = (in_db or {}).get("workflow") or {}
        is_pub_active = bool(in_db and not in_db.get("is_archived") and wf.get("status") == "published")
        is_fact_verified = bool(wf.get("verification_status") == "verified")
        is_reviewed_map = res["mapping_review_status"] == "reviewed"

        for bucket_map, key in [
            (topic_stats, res["mapped_topic_id"] or "__UNMAPPED__"),
            (subtopic_stats, res["mapped_subtopic_id"] or "__NO_SUBTOPIC__"),
        ]:
            b = bucket_map[key]
            b["raw_mapped"] += 1
            if res["confidence"] == "high":
                b["high_confidence"] += 1
            elif res["confidence"] == "medium":
                b["medium_confidence"] += 1
            elif res["confidence"] == "low":
                b["low_confidence"] += 1
            if is_reviewed_map:
                b["manually_reviewed"] += 1
            if is_pub_active:
                b["published_active_total"] += 1
                if is_reviewed_map:
                    b["published_active_reviewed"] += 1
            else:
                b["draft_or_local_only"] += 1
            if qid in held_ids:
                b["held"] += 1
            if qid in evidence_ok_ids:
                b["evidence_supported"] += 1
            if is_fact_verified:
                b["factually_verified"] += 1
            if (q.get("previous_year") or {}).get("is_previous_year"):
                b["claimed_pyq_count"] += 1
            b["difficulty"][q.get("difficulty") or "unknown"] += 1
            b["kind"][q.get("kind") or "unknown"] += 1

    with map_out.open("w", encoding="utf-8") as f:
        for r in mapped_records:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")

    with (out_dir / "tamil-unmapped-ambiguous.ndjson").open("w", encoding="utf-8") as f:
        for r in unmapped_or_ambiguous:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")

    topic_rows = []
    subtopic_rows = []
    for unit in master["units"]:
        for topic in unit["topics"]:
            tid = topic["id"]
            b = topic_stats[tid]
            topic_rows.append({
                "unit_id": unit["id"],
                "unit_weight": unit["question_weight"],
                "topic_id": tid,
                "topic_title_ta": topic["title_ta"],
                "node_origin": topic["node_origin"],
                **{k: (dict(v) if isinstance(v, Counter) else v) for k, v in b.items()},
                "coverage_status": compute_coverage_status(topic["node_origin"], b),
            })
            for st in topic.get("subtopics", []):
                stid = st["id"]
                sb = subtopic_stats[stid]
                subtopic_rows.append({
                    "unit_id": unit["id"],
                    "topic_id": tid,
                    "subtopic_id": stid,
                    "subtopic_title_ta": st["title_ta"],
                    "node_origin": st["node_origin"],
                    **{k: (dict(v) if isinstance(v, Counter) else v) for k, v in sb.items()},
                    "coverage_status": compute_coverage_status(st["node_origin"], sb),
                })

    report = {
        "syllabus_version": tax_version,
        "mapper_rule_version": MAPPER_RULE_VERSION,
        "total_canonical_general_tamil": len(canonical),
        "unmapped_count": topic_stats["__UNMAPPED__"]["raw_mapped"],
        "ambiguous_or_low_count": len(unmapped_or_ambiguous),
        "thresholds": {
            "Missing": "raw_mapped == 0 and published_active_total == 0",
            "Pending mapping review": "published_active_reviewed == 0 (even if raw_mapped > 0)",
            "Low": "published_active_reviewed < 25",
            "Moderate": "published_active_reviewed >= 25 and (< 75 or factually_verified < 10)",
            "Sufficient for initial practice": "published_active_reviewed >= 75 and factually_verified >= 10",
            "Editorial": "Excluded from official syllabus coverage",
        },
        "topics": topic_rows,
        "subtopics": subtopic_rows,
    }

    (out_dir / "tamil-topic-coverage.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    with (out_dir / "tamil-topic-coverage.csv").open("w", encoding="utf-8-sig", newline="") as f:
        fields = [
            "unit_id", "unit_weight", "topic_id", "topic_title_ta", "node_origin",
            "raw_mapped", "high_confidence", "medium_confidence", "low_confidence",
            "manually_reviewed", "published_active_total", "published_active_reviewed",
            "factually_verified", "verified_pyq_count", "coverage_status",
        ]
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        for r in topic_rows:
            w.writerow({k: r[k] for k in fields})

    print(json.dumps({
        "total_canonical_general_tamil": len(canonical),
        "unmapped_count": report["unmapped_count"],
        "ambiguous_or_low_count": report["ambiguous_or_low_count"],
        "official_topics_count": sum(1 for r in topic_rows if r["node_origin"] == "official"),
        "editorial_topics_count": sum(1 for r in topic_rows if r["node_origin"] == "editorial_practice"),
        "official_subtopics_count": len(subtopic_rows),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
