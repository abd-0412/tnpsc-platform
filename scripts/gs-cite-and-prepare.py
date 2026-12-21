"""Deterministic source-citation resolver, verifier, and tracker updater for GS 50-question batches."""

import json
import sqlite3
import subprocess
import sys
from pathlib import Path

CACHE_DB = Path("Prepared-Bank/deep-review/gs-textbook-cache.sqlite")
TRACKER_PATH = Path("Prepared-Bank/deep-review/syllabus-audit/gs-expansion-tracker.json")


def norm_ta(s: str) -> str:
    return s.lower().replace("\u0bc6\u0bb3", "\u0bcc").replace("\u0bc7\u0bbe", "\u0bcb").replace("\u0bc6\u0bbe", "\u0bca")


def find_verified_page(conn: sqlite3.Connection, terms: list[str], book_hint: str | None = None) -> tuple[str, int] | None:
    sql = "SELECT book_name, pdf_page, text_norm FROM textbook_pages"
    params: list[str] = []
    if book_hint:
        sql += " WHERE book_name LIKE ?"
        params.append(f"%{book_hint}%")
    low_terms = [norm_ta(t) for t in terms if t]
    for book_name, page_no, txt in conn.execute(sql, params):
        low = norm_ta(txt)
        if all(t in low for t in low_terms):
            return book_name, page_no
    # Fallback without book_hint if hint was too narrow
    if book_hint:
        for book_name, page_no, txt in conn.execute("SELECT book_name, pdf_page, text_norm FROM textbook_pages"):
            low = norm_ta(txt)
            if all(t in low for t in low_terms):
                return book_name, page_no
    return None


def main() -> None:
    if len(sys.argv) < 4:
        raise SystemExit("Usage: python scripts/gs-cite-and-prepare.py <subject_key> <batch_num> <raw_json_path>")

    subject_key, batch_num, raw_path = sys.argv[1], sys.argv[2], Path(sys.argv[3])
    items = json.loads(raw_path.read_text(encoding="utf-8"))
    conn = sqlite3.connect(CACHE_DB)

    out_items = []
    unmatched = []
    for item in items:
        terms = item.pop("search_terms", [])
        book_hint = item.pop("book_hint", None)
        hit = find_verified_page(conn, terms, book_hint)
        if not hit:
            unmatched.append({"id": item["id"], "terms": terms, "book_hint": book_hint})
            continue
        book_name, page_no = hit
        item["source"] = {
            "type": "book",
            "book_name": book_name,
            "page_number": str(page_no),
            "reference": f"{book_name}, PDF p. {page_no}",
        }
        out_items.append(item)
    conn.close()

    if unmatched:
        print(json.dumps({"error": "Unmatched source citations", "unmatched": unmatched[:10]}, ensure_ascii=False, indent=2))
        sys.exit(1)

    out_jsonl = Path(f"Prepared-Bank/gs_batch_{subject_key}_b{batch_num}.jsonl")
    out_jsonl.write_text("\n".join(json.dumps(x, ensure_ascii=False) for x in out_items) + "\n", encoding="utf-8")

    # 1. Verify sources against cache
    subprocess.run([sys.executable, "-X", "utf8", "scripts/gs-verify-batch-sources.py", str(out_jsonl)], check=True)
    # 2. Import drafts via reusable Node pipeline (validates, deduplicates vs DB, balances A/B/C/D, inserts as draft)
    res = subprocess.run(
        ["node", "scripts/gs-batch-pipeline.mjs", "--import-drafts", "--input", str(out_jsonl)],
        check=True,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    summary = json.loads(res.stdout)
    print(json.dumps({"batch": f"{subject_key}_b{batch_num}", **summary}, ensure_ascii=False, indent=2))

    # 3. Update resumable tracker
    tracker = json.loads(TRACKER_PATH.read_text(encoding="utf-8"))
    subj = tracker["subjects"][subject_key]
    subj["batches"][f"b{batch_num}"] = {
        "file": str(out_jsonl),
        "valid_count": summary["valid_count"],
        "db_drafts_inserted": summary["db_drafts_inserted"],
        "option_distribution": summary["option_distribution"],
        "status": "imported_drafts",
    }
    subj["batches_completed"] = sum(1 for b in subj["batches"].values() if b["status"] == "imported_drafts")
    subj["questions_imported_draft"] = sum(b["db_drafts_inserted"] for b in subj["batches"].values())
    if subj["batches_completed"] >= subj.get("batches_total", 0):
        subj["status"] = "completed_drafts"
    TRACKER_PATH.write_text(json.dumps(tracker, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
