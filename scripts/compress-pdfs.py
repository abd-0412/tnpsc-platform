import os
import sys
import fitz  # PyMuPDF

TARGET_DIRS = [
    r"D:\TNPSC Platform\Tamil Books",
    r"D:\TNPSC Platform\Social Science Books",
]

def compress_pdf(fpath: str) -> tuple[float, float, str]:
    orig_bytes = os.path.getsize(fpath)
    tmp_path = fpath + ".tmp.pdf"
    try:
        doc = fitz.open(fpath)
        doc.rewrite_images(dpi_threshold=140, dpi_target=100, quality=70)
        doc.save(tmp_path, garbage=4, deflate=True, clean=True)
        doc.close()

        new_bytes = os.path.getsize(tmp_path)
        if new_bytes < orig_bytes * 0.92:
            os.replace(tmp_path, fpath)
            return orig_bytes / 1048576, new_bytes / 1048576, "compressed"
        else:
            os.remove(tmp_path)
            return orig_bytes / 1048576, orig_bytes / 1048576, "kept-original"
    except Exception as e:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
        return orig_bytes / 1048576, orig_bytes / 1048576, f"error: {e}"

def main():
    pdf_paths = []
    for d in TARGET_DIRS:
        if not os.path.isdir(d):
            continue
        for fname in sorted(os.listdir(d)):
            if fname.lower().endswith(".pdf") and not fname.endswith(".tmp.pdf"):
                pdf_paths.append(os.path.join(d, fname))

    # Process smallest to largest so quick wins finish first
    pdf_paths.sort(key=os.path.getsize)

    total = len(pdf_paths)
    total_orig = 0.0
    total_new = 0.0

    for idx, fpath in enumerate(pdf_paths, 1):
        name = os.path.basename(fpath)
        orig_mb, new_mb, status = compress_pdf(fpath)
        total_orig += orig_mb
        total_new += new_mb
        pct = ((orig_mb - new_mb) / orig_mb * 100) if orig_mb > 0 else 0
        print(f"[{idx}/{total}] {name}: {orig_mb:.2f} MB -> {new_mb:.2f} MB (-{pct:.1f}%) [{status}]", flush=True)

    saved = total_orig - total_new
    total_pct = (saved / total_orig * 100) if total_orig > 0 else 0
    print(f"\nDONE! Total: {total_orig:.2f} MB -> {total_new:.2f} MB (Saved {saved:.2f} MB / -{total_pct:.1f}%)", flush=True)

if __name__ == "__main__":
    main()

