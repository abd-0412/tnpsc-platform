# Phase 4 — Evidence-Backed Admin Mapping Review Batches

**Admin UI:** `/admin/syllabus/mappings` (Grouped Batch Review)  
**Policy:** Never blindly approve all `auto_proposed` mappings based on a small sample. Inspect sample questions per group, and approve only groups whose deterministic signals are unambiguous.

---

## 1. High-Confidence Official Exam Batches (Prioritized for Batch Review)

| Subtopic / Node ID | Status | Confidence | Count | Recommended Review Action |
|---|---|---|---:|---|
| `ta-u7-thirukkural-20` | `auto_proposed` | `high` | `652` | Spot-check for 11th/12th non-SSLC Thirukkural items before batch approval. |
| `ta-u2-porundha-sol` | `auto_proposed` | `high` | `471` | High-precision `பொருந்தா` / `odd_one_out` signal; review 5–10 samples and batch-approve. |
| `ta-u7-sanror-13` | `auto_proposed` | `high` | `304` | Author-name signals for the 13 prescribed Tamil luminaries; verify SSLC scope before batch approval. |
| `ta-u1-eluthu-pirithu-serthu` | `auto_proposed` | `high` | `267` | Strong `பிரித்தெழு`/`சேர்த்தெழு`/`புணர்ச்சி` signals; high precision. |
| `ta-u1-sol-verchol` | `auto_proposed` | `high` | `216` | Strong `வேர்ச்சொல்`/`வினைமுற்று`/`பெயரெச்சம்` signals; high precision. |
| `ta-u4-science-med-it` | `auto_proposed` | `high` | `207` | Strong `கலைச்சொல்`/`glossary` signals; high precision. |
| `ta-u6-doc-translation` | `auto_proposed` | `high` | `182` | Verify translation items vs Unit IV technical terms before batch approval. |

---

## 2. Stale Rule Cleanup Completed (`ta-u3-sol-ozhungu`)

* Fixed overly broad `சரியான வரிசை` pattern in `scripts/tamil-syllabus-map.py` (`rule_version = 3.1.0`), which previously misclassified literary `arrange_in_order` items (e.g., `12th_tamil_u8_q1407` on *Ratchanya Yaathirigam*) into grammar sentence-ordering (`ta-u3-sol-ozhungu`).
* Re-evaluated all `236` stale `ta-u3-sol-ozhungu` DB rows: `230` stale non-sentence rows removed, `5` reassigned to accurate nodes, and `1` valid sentence-ordering item retained.
