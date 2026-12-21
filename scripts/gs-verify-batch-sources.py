"""Verifies that every question in a GS JSONL batch cites an actual cached textbook page containing its key terms."""

import json
import re
import sqlite3
import sys
from pathlib import Path

CACHE_DB = Path("Prepared-Bank/deep-review/gs-textbook-cache.sqlite")


def norm_ta(s: str) -> str:
    return s.lower().replace("\u0bc6\u0bb3", "\u0bcc").replace("\u0bc7\u0bbe", "\u0bcb").replace("\u0bc6\u0bbe", "\u0bca")


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("Usage: python scripts/gs-verify-batch-sources.py <batch.jsonl>")
    batch_path = Path(sys.argv[1])
    rows = [json.loads(l) for l in batch_path.read_text(encoding="utf-8").splitlines() if l.strip()]

    conn = sqlite3.connect(CACHE_DB)
    verified = 0
    failed = []
    for q in rows:
        src = q.get("source") or {}
        book = src.get("book_name") or src.get("local_book")
        page = src.get("page_number")
        if not book or not page:
            failed.append({"id": q["id"], "reason": "Missing book_name or page_number"})
            continue
        row = conn.execute(
            "SELECT text_norm FROM textbook_pages WHERE book_name = ? AND pdf_page = ?",
            (book, int(page)),
        ).fetchone()
        if not row:
            failed.append({"id": q["id"], "reason": f"Page {book} p.{page} not found in cache"})
            continue
        page_txt = norm_ta(row[0])
        # Check at least 1 meaningful keyword (>=4 chars) from stem/options/explanation appears on that page
        ta_block = (q.get("texts") or {}).get("ta") or {}
        en_block = (q.get("texts") or {}).get("en") or {}
        en_q = en_block.get("question") or ""
        ta_q = ta_block.get("question") or ""
        ta_exp = ta_block.get("explanation") or ""
        en_exp = en_block.get("explanation") or ""
        opts_txt = " ".join(str(o.get("text") if isinstance(o, dict) else o) for o in (ta_block.get("options") or []) + (en_block.get("options") or []))
        tokens = [
            norm_ta(t)
            for t in re.findall(r"[A-Za-z0-9\u0B80-\u0BFF]{4,}", f"{en_q} {ta_q} {ta_exp} {en_exp} {opts_txt}")
            if t.lower() not in {"which", "what", "following", "correct", "statement", "india", "indian", "tamil", "nadu", "about"}
        ]
        if any(
            t in page_txt
            or (len(t) >= 7 and t[:-1] in page_txt)
            or (len(t) >= 8 and t[:-2] in page_txt)
            or (len(t) >= 9 and t[:-3] in page_txt)
            for t in tokens
        ):
            verified += 1
        else:
            failed.append({"id": q["id"], "reason": f"No stem keyword matched on {book} p.{page}"})

    conn.close()
    print(json.dumps({"file": str(batch_path), "total": len(rows), "source_verified": verified, "failed": failed[:10]}, ensure_ascii=False, indent=2))
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
