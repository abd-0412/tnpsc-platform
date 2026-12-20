"""One-time reusable textbook page-level indexer & deterministic excerpt retriever for GS."""

import argparse
import json
import re
import sqlite3
from pathlib import Path

import fitz  # pymupdf

CACHE_DB = Path("Prepared-Bank/deep-review/gs-textbook-cache.sqlite")


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "").strip())


def infer_meta(filename: str) -> tuple[str, str]:
    fn = filename.lower()
    std_m = re.search(r"(\d+)(?:th|st|nd|rd)", fn)
    std = std_m.group(1) if std_m else ("all" if "scert" in fn else "unknown")
    if "polity" in fn or "political" in fn:
        subj = "indian_polity"
    elif "economics" in fn:
        subj = "economics"
    elif "geography" in fn:
        subj = "geography"
    elif "history" in fn:
        subj = "history"
    elif "ethics" in fn:
        subj = "ethics_culture"
    else:
        subj = "social_science"
    return std, subj


def cmd_build() -> None:
    root = Path(".")
    pdfs = sorted((root / "Social Science Books").glob("*.pdf"))
    scert = root / "SCERT POLITY TAMIL FULL.pdf"
    if scert.exists():
        pdfs.append(scert)

    CACHE_DB.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(CACHE_DB)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS textbook_pages (
            book_name TEXT NOT NULL,
            standard TEXT NOT NULL,
            subject_tag TEXT NOT NULL,
            pdf_page INTEGER NOT NULL,
            text_norm TEXT NOT NULL,
            char_count INTEGER NOT NULL,
            PRIMARY KEY (book_name, pdf_page)
        )
    """)
    conn.execute("DELETE FROM textbook_pages")

    total_pages = 0
    book_stats = {}
    for p in pdfs:
        std, subj = infer_meta(p.name)
        doc = fitz.open(p)
        count = 0
        rows = []
        for i, page in enumerate(doc, 1):
            txt = norm(page.get_text("text"))
            if len(txt) >= 30:
                rows.append((p.name, std, subj, i, txt, len(txt)))
                count += 1
        doc.close()
        conn.executemany(
            "INSERT INTO textbook_pages (book_name, standard, subject_tag, pdf_page, text_norm, char_count) VALUES (?,?,?,?,?,?)",
            rows,
        )
        book_stats[p.name] = {"standard": std, "subject_tag": subj, "indexed_pages": count}
        total_pages += count

    conn.commit()
    conn.close()

    missing_sources = [
        {"unit_id": "exam-gs-u1-science", "missing": "Samacheer Kalvi Science (6th–12th Physics, Chemistry, Biology) PDFs"},
        {"unit_id": "exam-aptitude", "missing": "Samacheer Kalvi Mathematics (6th–10th) PDFs for Aptitude & Reasoning"},
    ]

    summary = {
        "cache_path": str(CACHE_DB),
        "books_indexed": len(pdfs),
        "total_pages_cached": total_pages,
        "book_stats": book_stats,
        "missing_source_materials": missing_sources,
    }
    Path("Prepared-Bank/deep-review/syllabus-audit/gs-textbook-index-summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps({"books_indexed": len(pdfs), "total_pages_cached": total_pages, "missing_sources": len(missing_sources)}, ensure_ascii=False, indent=2))


def cmd_search(query: str, subject: str | None, limit: int) -> None:
    if not CACHE_DB.exists():
        raise SystemExit("Cache not found. Run: npm run gs:index-books")
    conn = sqlite3.connect(CACHE_DB)
    terms = [t.lower() for t in re.split(r"\s+", query.strip()) if t]
    sql = "SELECT book_name, standard, subject_tag, pdf_page, text_norm FROM textbook_pages"
    params = []
    if subject:
        sql += " WHERE subject_tag = ?"
        params.append(subject)
    matches = []
    for book_name, std, subj, page_no, txt in conn.execute(sql, params):
        low = txt.lower()
        score = sum(1 for t in terms if t in low)
        if score == len(terms):
            matches.append({"book_name": book_name, "standard": std, "subject_tag": subj, "pdf_page": page_no, "excerpt": txt[:260]})
            if len(matches) >= limit:
                break
    conn.close()
    print(json.dumps(matches, ensure_ascii=False, indent=2))


def main() -> None:
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("build")
    sp = sub.add_parser("search")
    sp.add_argument("--query", required=True)
    sp.add_argument("--subject", default=None)
    sp.add_argument("--limit", type=int, default=10)
    args = ap.parse_args()
    if args.cmd == "build":
        cmd_build()
    else:
        cmd_search(args.query, args.subject, args.limit)


if __name__ == "__main__":
    main()
