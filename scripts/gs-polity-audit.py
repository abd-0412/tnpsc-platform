"""Read-only deterministic audit of the 400 Indian Polity questions (local + live DB)."""

import hashlib
import json
import re
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path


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


def get_stem(q: dict, lang: str) -> str:
    block = (q.get("texts") or {}).get(lang) or {}
    if isinstance(block.get("question"), str) and block["question"].strip():
        return norm(block["question"])
    parts = [(b.get("content") or "") for b in (block.get("blocks") or []) if isinstance(b, dict)]
    return norm(" ".join(parts))


# Official TNPSC Unit IV (Indian Polity) subtopic keyword checklist (from Code 495/496/497)
UNIT_IV_OFFICIAL_TOPICS = {
    "constitution_preamble_features": [r"அரசியலமைப்பு", r"முகப்புரை", r"salient features", r"preamble", r"கூறுகள்"],
    "union_state_ut": [r"ஒன்றியம்", r"மாநிலம்", r"யூனியன் பிரதேச", r"union territory", r"reorgani"],
    "citizenship": [r"குடியுரிமை", r"citizenship"],
    "fundamental_rights": [r"அடிப்படை உரிமை", r"fundamental right", r"writ", r"நீதிப்பேராணை"],
    "fundamental_duties": [r"அடிப்படைக் கடமை", r"fundamental dut", r"51A", r"ஸ்வரன் சிங்"],
    "dpsp": [r"நெறிமுறைக் கோட்பாடு", r"directive principles", r"dpsp"],
    "union_exec_parliament": [r"குடியரசுத் தலைவர்", r"பிரதமர்", r"நாடாளுமன்றம்", r"மக்களவை", r"மாநிலங்களவை", r"parliament", r"president"],
    "state_exec_legislature": [r"ஆளுநர்", r"முதலமைச்சர்", r"சட்டமன்றம்", r"governor", r"state legislature"],
    "local_govt_panchayat": [r"உள்ளாட்சி", r"பஞ்சாயத்து", r"73", r"74", r"panchayat", r"municipality"],
    "federalism_centre_state": [r"கூட்டாட்சி", r"மத்திய.?மாநில", r"centre.?state", r"federal", r"சர்க்காரியா", r"பூஞ்சி"],
    "elections": [r"தேர்தல்", r"election", r"324", r"வாக்கு"],
    "judiciary_rule_of_law": [r"உச்ச நீதிமன்றம்", r"உயர் நீதிமன்றம்", r"நீதி", r"சட்டத்தின் ஆட்சி", r"judiciary", r"rule of law", r"supreme court"],
    "anti_corruption_lokpal_rti": [r"ஊழல்", r"லோக்பால்", r"லோக் ஆயுக்தா", r"தகவல் அறியும்", r"lokpal", r"lokayukta", r"rti"],
    "women_empowerment": [r"பெண்களுக்கு அதிகார", r"மகளிர்", r"women empowerment"],
    "consumer_protection": [r"நுகர்வோர்", r"consumer"],
    "human_rights_charter": [r"மனித உரிமை", r"human rights"],
    "political_parties_system": [r"அரசியல் கட்சி", r"ஆட்சியல் முறை", r"political part"],
    "current_affairs_polity": [r"நடப்பு", r"2024", r"2025", r"2026", r"அண்மை"],
}
COMPILED = {k: [re.compile(p, re.IGNORECASE) for p in pats] for k, pats in UNIT_IV_OFFICIAL_TOPICS.items()}


def main() -> None:
    root = Path(".")
    env = load_env(root / ".env.local")
    url, key = env["NEXT_PUBLIC_SUPABASE_URL"], env["SUPABASE_SERVICE_ROLE_KEY"]

    # Fetch live DB indian_polity rows (read-only)
    req = urllib.request.Request(
        f"{url}/rest/v1/questions?select=id,kind,difficulty,syllabus,source,previous_year,workflow,is_archived,texts,answer&syllabus->>subject_id=eq.indian_polity&limit=1000",
        headers={"apikey": key, "Authorization": f"Bearer {key}"},
    )
    db_rows = json.loads(urllib.request.urlopen(req).read().decode("utf-8"))

    # Read local Social_Science polity files
    ss_files = sorted((root / "Prepared-Bank").glob("1-Social_Science_*.jsonl"))
    local_rows = []
    file_counts = {}
    for fp in ss_files:
        rows = [json.loads(l) for l in fp.read_text(encoding="utf-8").splitlines() if l.strip()]
        file_counts[fp.name] = len(rows)
        local_rows.extend(rows)

    db_ids = {r["id"] for r in db_rows}
    local_ids = {r["id"] for r in local_rows}

    diff_counts = Counter(r.get("difficulty") for r in db_rows)
    kind_counts = Counter(r.get("kind") for r in db_rows)
    wf_counts = Counter((r.get("workflow") or {}).get("status") for r in db_rows)
    topic_node_counts = Counter((r.get("syllabus") or {}).get("topic_id") for r in db_rows)
    has_source_book = sum(1 for r in db_rows if (r.get("source") or {}).get("book_name") or (r.get("source") or {}).get("book"))
    has_source_page = sum(1 for r in db_rows if (r.get("source") or {}).get("page") is not None)
    has_source_ref = sum(1 for r in db_rows if (r.get("source") or {}).get("reference"))
    pyq_claimed = sum(1 for r in db_rows if (r.get("previous_year") or {}).get("is_previous_year") or (r.get("previous_year") or {}).get("is_pyq"))

    # Stem duplicate check
    ta_hashes = defaultdict(list)
    en_hashes = defaultdict(list)
    for r in db_rows:
        ta_s = get_stem(r, "ta")
        en_s = get_stem(r, "en").lower()
        if ta_s:
            ta_hashes[hashlib.sha256(ta_s.encode("utf-8")).hexdigest()[:16]].append(r["id"])
        if en_s:
            en_hashes[hashlib.sha256(en_s.encode("utf-8")).hexdigest()[:16]].append(r["id"])

    # Official Unit IV subtopic coverage check
    official_cov = Counter()
    unmatched_official = []
    for r in db_rows:
        hay = f"{get_stem(r, 'ta')} {get_stem(r, 'en')} {(r.get('syllabus') or {}).get('topic_id') or ''}"
        matched = [k for k, pats in COMPILED.items() if any(p.search(hay) for p in pats)]
        if matched:
            for k in matched:
                official_cov[k] += 1
        else:
            unmatched_official.append(r["id"])

    report = {
        "local_files": file_counts,
        "local_total": len(local_rows),
        "db_total": len(db_rows),
        "in_both": len(db_ids & local_ids),
        "only_local": len(local_ids - db_ids),
        "only_db": len(db_ids - local_ids),
        "workflow_counts": dict(wf_counts),
        "difficulty_distribution": dict(diff_counts),
        "kind_distribution": dict(kind_counts),
        "existing_topic_id_distribution": dict(topic_node_counts),
        "source_evidence": {
            "has_book_name": has_source_book,
            "has_page_number": has_source_page,
            "has_reference_string": has_source_ref,
            "pyq_claimed": pyq_claimed,
        },
        "duplicates": {
            "ta_stem_duplicate_groups": sum(1 for v in ta_hashes.values() if len(v) > 1),
            "en_stem_duplicate_groups": sum(1 for v in en_hashes.values() if len(v) > 1),
        },
        "official_unit_iv_subtopic_hits": {k: official_cov.get(k, 0) for k in UNIT_IV_OFFICIAL_TOPICS},
        "unmatched_official_subtopic_count": len(unmatched_official),
    }

    out_dir = root / "Prepared-Bank" / "deep-review" / "syllabus-audit"
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "gs-polity-audit.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
