"""GS Phase 2: Deterministic textbook page-evidence retrieval, PYQ claim separation, and Unit IV topic mapping for 400 Polity Qs."""

import json
import re
import urllib.request
from collections import Counter
from pathlib import Path

import fitz  # pymupdf


def load_env(path: Path) -> dict[str, str]:
    env: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if "=" in line and not line.startswith("#"):
            k, v = line.split("=", 1)
            env[k] = v.strip('"').strip("'")
    return env


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "").strip())


def get_ta_text(q: dict) -> str:
    ta = (q.get("texts") or {}).get("ta") or {}
    stem = ta.get("question") or ""
    if not stem:
        stem = " ".join((b.get("content") or "") for b in (ta.get("blocks") or []) if isinstance(b, dict))
    expl = ta.get("explanation") or ""
    return norm(f"{stem} {expl}")


def get_en_text(q: dict) -> str:
    en = (q.get("texts") or {}).get("en") or {}
    stem = en.get("question") or ""
    if not stem:
        stem = " ".join((b.get("content") or "") for b in (en.get("blocks") or []) if isinstance(b, dict))
    expl = en.get("explanation") or ""
    return norm(f"{stem} {expl}")


STOPWORDS = {
    "என்பது", "என்னும்", "பின்வரும்", "கூற்று", "காரணம்", "சரியான", "தவறான", "மற்றும்",
    "அல்லது", "ஆகிய", "எவை", "எது", "யார்", "எந்த", "குறித்து", "பொருத்துக", "விடை",
    "இந்திய", "அரசியல்", "சட்ட", "அமைப்பு", "பற்றிய", "கீழ்க்கண்ட", "மட்டும்", "அனைத்தும்",
    "which", "following", "correct", "statement", "statements", "india", "indian", "constitution",
}


def extract_keywords(text: str) -> list[str]:
    tokens = re.findall(r"[\u0B80-\u0BFFa-zA-Z0-9]{4,}", text)
    uniq = []
    seen = set()
    for t in tokens:
        tl = t.lower()
        if tl not in STOPWORDS and tl not in seen:
            seen.add(tl)
            uniq.append(tl)
    # Prefer longer, more specific terms first
    uniq.sort(key=len, reverse=True)
    return uniq[:12]


UNIT_IV_RULES = [
    ("gs-u4-constitution-preamble", "high", [
        r"முகப்புரை", r"preamble", r"அரசியலமைப்பு நிர்ணய", r"constituent assembly",
        r"முக்கிய கூறுகள்", r"salient features", r"அட்டவணை", r"schedule", r"அரசியலமைப்பு திருத்த",
        r"union and its territory", r"ஒன்றியம் மற்றும் அதன் எல்லை", r"மாநில மறுசீரமைப்பு", r"யூனியன் பிரதேச",
        r"பன்முகத்தன்மை", r"தேசியச் சின்னம்", r"national symbol",
    ]),
    ("gs-u4-citizenship-fr-fd-dpsp", "high", [
        r"குடியுரிமை", r"citizenship", r"அடிப்படை உரிமை", r"fundamental right", r"நீதிப்பேராணை", r"writ",
        r"அடிப்படைக் கடமை", r"fundamental dut", r"51A", r"ஸ்வரன் சிங்",
        r"நெறிமுறைக் கோட்பாடு", r"directive principles", r"dpsp", r"சமயச்சார்பின்மை", r"secularism", r"சமூக நீதி",
    ]),
    ("gs-u4-union-state-exec-leg", "high", [
        r"குடியரசுத் தலைவர்", r"துணைக் குடியரசு", r"பிரதமர்", r"அமைச்சரவை", r"நாடாளுமன்றம்",
        r"மக்களவை", r"மாநிலங்களவை", r"parliament", r"president", r"prime minister",
        r"ஆளுநர்", r"முதலமைச்சர்", r"சட்டமன்றம்", r"governor", r"chief minister", r"state legislature",
    ]),
    ("gs-u4-local-federalism", "high", [
        r"உள்ளாட்சி", r"பஞ்சாயத்து", r"73-?வது", r"74-?வது", r"panchayat", r"municipality", r"மாநகராட்சி",
        r"கூட்டாட்சி", r"மத்திய.?மாநில", r"centre.?state", r"federal", r"சர்க்காரியா", r"பூஞ்சி", r"நிதி ஆணையம்",
    ]),
    ("gs-u4-elections-judiciary", "high", [
        r"தேர்தல்", r"election", r"324", r"வாக்கு", r"உச்ச நீதிமன்றம்", r"உயர் நீதிமன்றம்",
        r"நீதித்துறை", r"சட்டத்தின் ஆட்சி", r"judiciary", r"rule of law", r"supreme court", r"high court",
        r"நீதிப் புனராய்வு", r"judicial review", r"கேசவானந்த",
    ]),
    ("gs-u4-corruption-rights-parties", "high", [
        r"ஊழல்", r"லோக்பால்", r"லோக் ஆயுக்தா", r"தகவல் அறியும்", r"lokpal", r"lokayukta", r"\brti\b",
        r"பெண்களுக்கு அதிகார", r"மகளிர்", r"women empowerment", r"நுகர்வோர்", r"consumer",
        r"மனித உரிமை", r"human rights", r"அரசியல் கட்சி", r"அழுத்தக் குழு", r"political part", r"pressure group",
        r"மக்களாட்சி", r"democracy", r"வெளியுறவு", r"foreign policy",
    ]),
]
COMPILED_U4 = [(tid, conf, [re.compile(p, re.IGNORECASE) for p in pats]) for tid, conf, pats in UNIT_IV_RULES]


def classify_u4(q: dict) -> tuple[str | None, str, list[str], str]:
    hay = f"{get_ta_text(q)} {get_en_text(q)} {(q.get('syllabus') or {}).get('topic_id') or ''}"
    hits = []
    for tid, conf, pats in COMPILED_U4:
        matched = [p.pattern for p in pats if p.search(hay)]
        if matched:
            hits.append((len(matched), tid, conf, matched))
    if not hits:
        return None, "low", [], "needs_manual_review"
    hits.sort(key=lambda x: x[0], reverse=True)
    best = hits[0]
    review_status = "needs_manual_review" if (len(hits) >= 2 and hits[1][0] >= best[0]) else "auto_proposed"
    return best[1], best[2], best[3][:5], review_status


def index_pdfs(pdf_paths: list[Path]) -> list[tuple[str, int, str]]:
    pages: list[tuple[str, int, str]] = []
    for p in pdf_paths:
        if not p.exists():
            continue
        doc = fitz.open(p)
        for i, page in enumerate(doc, 1):
            txt = norm(page.get_text("text")).lower()
            if len(txt) >= 40:
                pages.append((p.name, i, txt))
        doc.close()
    return pages


def main() -> None:
    root = Path(".")
    env = load_env(root / ".env.local")
    url, key = env["NEXT_PUBLIC_SUPABASE_URL"], env["SUPABASE_SERVICE_ROLE_KEY"]

    # Fetch 400 indian_polity questions from live DB
    req = urllib.request.Request(
        f"{url}/rest/v1/questions?select=id,syllabus,source,previous_year,texts,workflow&syllabus->>subject_id=eq.indian_polity&limit=1000",
        headers={"apikey": key, "Authorization": f"Bearer {key}"},
    )
    db_rows = json.loads(urllib.request.urlopen(req).read().decode("utf-8"))

    # Index genuine Samacheer / SCERT Polity PDFs
    pdf_list = [
        root / "SCERT POLITY TAMIL FULL.pdf",
        root / "Social Science Books" / "12th Political Science.pdf",
        root / "Social Science Books" / "11th Political Science.pdf",
        root / "Social Science Books" / "10th Social Science.pdf",
        root / "Social Science Books" / "9th Social Science.pdf",
        root / "Social Science Books" / "8th Social Science.pdf",
        root / "Social Science Books" / "7th Social Science Term-I.pdf",
        root / "Social Science Books" / "7th Social Science Term-II.pdf",
        root / "Social Science Books" / "7th Social Science Term-III.pdf",
        root / "Social Science Books" / "6th Social Science Term-I.pdf",
        root / "Social Science Books" / "6th Social Science Term-II.pdf",
        root / "Social Science Books" / "6th Social Science Term-III.pdf",
    ]
    pages = index_pdfs(pdf_list)

    ev_matched = 0
    ev_flagged = 0
    pyq_separated = 0
    u4_counts: Counter[str] = Counter()
    u4_status_counts: Counter[str] = Counter()

    # Apply non-destructive updates via Supabase REST? Better: write a local JSON plan & apply via pg!
    plan_records = []
    for q in db_rows:
        kws = extract_keywords(f"{get_ta_text(q)} {get_en_text(q)}")
        best_score = 0
        best_page = None
        if len(kws) >= 3:
            for book_name, page_no, page_txt in pages:
                score = sum(1 for kw in kws if kw in page_txt)
                if score > best_score:
                    best_score = score
                    best_page = (book_name, page_no)

        src = dict(q.get("source") or {})
        if best_page and best_score >= 4:
            src["local_book"] = best_page[0]
            src["page_number"] = str(best_page[1])
            src["reference"] = f"{best_page[0]}, PDF p. {best_page[1]}"
            src["evidence_status"] = "pdf_page_matched"
            src["evidence_match_score"] = best_score
            ev_matched += 1
        else:
            src["evidence_status"] = "needs_manual_source_check"
            ev_flagged += 1

        prev = dict(q.get("previous_year") or {})
        if prev.get("is_previous_year") or prev.get("is_pyq"):
            prev["claimed_exam"] = prev.get("exam") or prev.get("exam_name")
            prev["claimed_year"] = prev.get("year")
            prev["claimed_paper"] = prev.get("paper")
            prev["claimed_session"] = prev.get("session")
            prev["is_previous_year"] = False
            prev["is_pyq"] = False
            prev["pyq_verification_status"] = "unverified_claim"
            pyq_separated += 1

        tid, conf, signals, rev_status = classify_u4(q)
        u4_counts[tid or "__UNMAPPED__"] += 1
        u4_status_counts[rev_status] += 1

        plan_records.append({
            "id": q["id"],
            "source": src,
            "previous_year": prev,
            "mapped_topic_id": tid,
            "confidence": conf,
            "signals": signals,
            "mapping_review_status": rev_status,
        })

    out_dir = root / "Prepared-Bank" / "deep-review" / "syllabus-audit"
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "gs-polity-stabilization-plan.json").write_text(
        json.dumps(plan_records, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    summary = {
        "total_polity_questions": len(db_rows),
        "indexed_pdf_pages": len(pages),
        "evidence_matched_pdf_page": ev_matched,
        "evidence_needs_manual_source_check": ev_flagged,
        "unverified_pyq_claims_separated": pyq_separated,
        "official_u4_topic_counts": dict(u4_counts),
        "mapping_review_status_counts": dict(u4_status_counts),
    }
    (out_dir / "gs-polity-stabilization-summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
