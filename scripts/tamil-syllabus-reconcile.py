"""Read-only reconciliation between live Supabase `questions` and local Prepared-Bank."""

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


def norm_text(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "").strip())


def extract_ta_question(q: dict) -> str:
    ta = (q.get("texts") or {}).get("ta") or {}
    if isinstance(ta.get("question"), str) and ta["question"].strip():
        return norm_text(ta["question"])
    blocks = ta.get("blocks") or []
    parts = [b.get("content", "") for b in blocks if isinstance(b, dict) and b.get("content")]
    return norm_text(" ".join(parts))


def extract_answer_key(q: dict) -> str:
    ans = q.get("answer") or {}
    return str(ans.get("correct_option_id") or ans.get("correct_key") or "").strip().upper()


def fetch_all_db_questions(url: str, key: str) -> list[dict]:
    rows: list[dict] = []
    offset = 0
    limit = 1000
    cols = "id,kind,difficulty,syllabus,exam_mappings,workflow,is_archived,texts,answer,source,previous_year,tags,version"
    while True:
        req = urllib.request.Request(
            f"{url}/rest/v1/questions?select={cols}&order=id.asc&limit={limit}&offset={offset}",
            headers={"apikey": key, "Authorization": f"Bearer {key}"},
        )
        with urllib.request.urlopen(req) as resp:
            batch = json.loads(resp.read().decode("utf-8"))
        rows.extend(batch)
        if len(batch) < limit:
            break
        offset += limit
    return rows


def main() -> None:
    root = Path(".")
    env = load_env(root / ".env.local")
    db_rows = fetch_all_db_questions(env["NEXT_PUBLIC_SUPABASE_URL"], env["SUPABASE_SERVICE_ROLE_KEY"])

    canonical_path = root / "Prepared-Bank" / "deep-review" / "canonical-drafts.ndjson"
    local_rows = [json.loads(line) for line in canonical_path.read_text(encoding="utf-8").splitlines() if line.strip()]

    held_path = root / "Prepared-Bank" / "deep-review" / "held-ids.ndjson"
    held_ids = set()
    if held_path.exists():
        for line in held_path.read_text(encoding="utf-8").splitlines():
            if line.strip():
                obj = json.loads(line)
                if obj.get("id"):
                    held_ids.add(obj["id"])

    # Also check raw jsonl duplicate IDs across Prepared-Bank/*Tamil*.jsonl
    raw_tamil_files = sorted((root / "Prepared-Bank").glob("*Tamil*.jsonl"))
    raw_id_counts: Counter[str] = Counter()
    raw_total = 0
    for fp in raw_tamil_files:
        for line in fp.read_text(encoding="utf-8").splitlines():
            if line.strip():
                raw_total += 1
                obj = json.loads(line)
                raw_id_counts[obj["id"]] += 1
    raw_dup_ids = {qid: cnt for qid, cnt in raw_id_counts.items() if cnt > 1}

    db_by_id = {r["id"]: r for r in db_rows}
    db_tamil = {r["id"]: r for r in db_rows if (r.get("syllabus") or {}).get("subject_id") == "general_tamil"}
    local_by_id = {r["id"]: r for r in local_rows}
    local_tamil = {r["id"]: r for r in local_rows if (r.get("syllabus") or {}).get("subject_id") == "general_tamil"}

    db_all_ids = set(db_by_id)
    local_all_ids = set(local_by_id)
    db_tamil_ids = set(db_tamil)
    local_tamil_ids = set(local_tamil)

    in_both_all = db_all_ids & local_all_ids
    only_local_all = local_all_ids - db_all_ids
    only_db_all = db_all_ids - local_all_ids

    in_both_tamil = db_tamil_ids & local_tamil_ids
    only_local_tamil = local_tamil_ids - db_tamil_ids
    only_db_tamil = db_tamil_ids - local_tamil_ids

    # Content duplicates & conflicts
    local_stem_map: defaultdict[str, list[str]] = defaultdict(list)
    for qid, q in local_tamil.items():
        stem = extract_ta_question(q)
        if stem:
            h = hashlib.sha256(stem.encode("utf-8")).hexdigest()[:16]
            local_stem_map[h].append(qid)
    local_content_dups = sum(len(v) - 1 for v in local_stem_map.values() if len(v) > 1)

    db_stem_map: defaultdict[str, list[str]] = defaultdict(list)
    for qid, q in db_tamil.items():
        stem = extract_ta_question(q)
        if stem:
            h = hashlib.sha256(stem.encode("utf-8")).hexdigest()[:16]
            db_stem_map[h].append(qid)
    db_content_dups = sum(len(v) - 1 for v in db_stem_map.values() if len(v) > 1)

    conflicts = []
    for qid in sorted(in_both_tamil):
        lq = local_tamil[qid]
        dq = db_tamil[qid]
        l_stem = extract_ta_question(lq)
        d_stem = extract_ta_question(dq)
        l_ans = extract_answer_key(lq)
        d_ans = extract_answer_key(dq)
        if l_stem != d_stem or (l_ans and d_ans and l_ans != d_ans):
            conflicts.append({
                "id": qid,
                "stem_diff": l_stem != d_stem,
                "answer_diff": l_ans != d_ans,
                "local_answer": l_ans,
                "db_answer": d_ans,
            })

    db_workflow_all = Counter(((r.get("workflow") or {}).get("status") or "unknown") for r in db_rows)
    db_workflow_tamil = Counter(((r.get("workflow") or {}).get("status") or "unknown") for r in db_tamil.values())
    db_archived_tamil = sum(1 for r in db_tamil.values() if r.get("is_archived"))
    db_subject_counts = Counter(((r.get("syllabus") or {}).get("subject_id") or "unknown") for r in db_rows)

    summary = {
        "database": {
            "total_questions": len(db_rows),
            "subject_counts": dict(db_subject_counts),
            "workflow_counts_all": dict(db_workflow_all),
            "general_tamil_total": len(db_tamil),
            "general_tamil_workflow_counts": dict(db_workflow_tamil),
            "general_tamil_archived": db_archived_tamil,
            "general_tamil_content_duplicate_excess": db_content_dups,
        },
        "local_prepared_bank": {
            "canonical_total": len(local_rows),
            "canonical_general_tamil": len(local_tamil),
            "raw_tamil_jsonl_lines": raw_total,
            "raw_tamil_unique_ids": len(raw_id_counts),
            "raw_tamil_duplicate_id_count": len(raw_dup_ids),
            "canonical_tamil_held_ids": len(local_tamil_ids & held_ids),
            "canonical_tamil_content_duplicate_excess": local_content_dups,
        },
        "reconciliation_all_subjects": {
            "in_both": len(in_both_all),
            "only_local": len(only_local_all),
            "only_db": len(only_db_all),
        },
        "reconciliation_general_tamil": {
            "in_both": len(in_both_tamil),
            "only_local": len(only_local_tamil),
            "only_db": len(only_db_tamil),
            "conflicting_versions_count": len(conflicts),
            "sample_conflicts": conflicts[:20],
            "sample_only_local_ids": sorted(only_local_tamil)[:20],
            "sample_only_db_ids": sorted(only_db_tamil)[:20],
        },
    }

    out_dir = root / "Prepared-Bank" / "deep-review" / "syllabus-audit"
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "reconciliation-summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
