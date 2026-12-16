import os
import fitz  # PyMuPDF

books_dir = r"D:\TNPSC Platform\Social Science Books"
output_file = r"D:\TNPSC Platform\scripts\extracted_social_indexes.txt"

KEYWORDS = (
    "contents",
    "table of contents",
    "unit",
    "history",
    "geography",
    "civics",
    "economics",
    "பொருளடக்கம்",
    "அலகு",
)

pdf_files = sorted(f for f in os.listdir(books_dir) if f.lower().endswith(".pdf"))

with open(output_file, "w", encoding="utf-8") as out:
    for fname in pdf_files:
        fpath = os.path.join(books_dir, fname)
        out.write("=" * 60 + "\n")
        out.write(f"FILE: {fname}\n")
        out.write("=" * 60 + "\n")
        try:
            doc = fitz.open(fpath)
            out.write(f"TOTAL PAGES: {len(doc)}\n\n")
            for page_idx in range(min(14, len(doc))):
                text = doc[page_idx].get_text("text") or ""
                lower = text.lower()
                if any(kw in lower for kw in KEYWORDS):
                    out.write(f"--- PAGE {page_idx + 1} ---\n")
                    out.write(text.strip() + "\n\n")
            doc.close()
        except Exception as e:
            out.write(f"Error reading {fname}: {e}\n\n")

print(f"Extracted indexes from {len(pdf_files)} books -> {output_file}")

