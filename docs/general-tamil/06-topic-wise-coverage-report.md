# Topic-Wise Coverage Report (Corrected Phase 2 Audit — General Tamil `2024-12-12`)

**Script:** `scripts/tamil-syllabus-map.py` (Rule Version `2.0.0`, Taxonomy `2024-12-12`)  
**Machine-Readable Outputs:**
- `Prepared-Bank/deep-review/syllabus-audit/tamil-topic-coverage.json` (both `topics` [18] and `subtopics` [40])
- `Prepared-Bank/deep-review/syllabus-audit/tamil-topic-coverage.csv`

**Total Canonical General Tamil Questions Audited:** `13,452` (`7,132` mapped across official + editorial topics, `6,320` unmapped)

---

## 1. Strict Coverage Thresholds (Phase 2)

| Status | Rule |
|---|---|
| **Missing** | `raw_mapped == 0` AND `published_active_total == 0` |
| **Pending mapping review** | `published_active_reviewed == 0` (even if raw proposals > 0 — raw proposals are never treated as sufficient coverage) |
| **Low** | `published_active_reviewed < 25` |
| **Moderate** | `published_active_reviewed >= 25`, but `< 75` OR `factually_verified < 10` |
| **Sufficient for initial practice** | `published_active_reviewed >= 75` AND `factually_verified >= 10` |
| **Editorial practice only** | Excluded from official syllabus coverage |

---

## 2. Corrected Topic-Wise Coverage Matrix

| Topic ID | Origin | Raw | High | Med | Low | Manually Reviewed | Pub+Active Total | Pub+Active+Reviewed | Factually Verified | PYQ Verified | Coverage Status |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `ta-u1-eluthu` | Official | 895 | 730 | 141 | 24 | 0 | 746 | **0** | 746 | 0 | Pending mapping review |
| `ta-u1-sol` | Official | 408 | 319 | 72 | 17 | 0 | 364 | **0** | 364 | 0 | Pending mapping review |
| `ta-u2-part-i` | Official | 900 | 568 | 48 | 284 | 0 | 784 | **0** | 784 | 0 | Pending mapping review |
| `ta-u2-part-ii` | Official | 29 | 15 | 1 | 13 | 0 | 29 | **0** | 29 | 0 | Pending mapping review |
| `ta-u2-part-iii` | Official | 3 | 3 | 0 | 0 | 0 | 3 | **0** | 3 | 0 | Pending mapping review |
| `ta-u3-sentence-skills` | Official | 290 | 287 | 3 | 0 | 0 | 278 | **0** | 278 | 0 | Pending mapping review |
| `ta-u3-marabu-tamil` | Official | 78 | 72 | 1 | 5 | 0 | 60 | **0** | 60 | 0 | Pending mapping review |
| `ta-u4-kalaichol` | Official | 332 | 264 | 47 | 21 | 0 | 263 | **0** | 263 | 0 | Pending mapping review |
| `ta-u5-passage-comprehension` | Official | 2 | 2 | 0 | 0 | 0 | 1 | **0** | 1 | 0 | Pending mapping review |
| `ta-u5-idioms-proverbs` | Official | 80 | 52 | 22 | 6 | 0 | 57 | **0** | 57 | 0 | Pending mapping review |
| `ta-u6-translation` | Official | 337 | 249 | 67 | 21 | 0 | 257 | **0** | 257 | 0 | Pending mapping review |
| `ta-u7-thirukkural` | Official | 922 | 784 | 103 | 35 | 0 | 767 | **0** | 767 | 0 | Pending mapping review |
| `ta-u7-aranool` | Official | 67 | 61 | 3 | 3 | 0 | 63 | **0** | 63 | 0 | Pending mapping review |
| `ta-u7-tamil-antiquity-dravidian` | Official | 116 | 108 | 5 | 3 | 0 | 100 | **0** | 100 | 0 | Pending mapping review |
| `ta-u7-tamil-scholars-service` | Official | 183 | 169 | 12 | 2 | 0 | 157 | **0** | 157 | 0 | Pending mapping review |
| `ta-u7-tamil-sanror` | Official | 347 | 314 | 31 | 2 | 0 | 310 | **0** | 310 | 0 | Pending mapping review |
| `ta-u1-editorial-general-grammar` | Editorial | 1,210 | 0 | 276 | 934 | 0 | 965 | **0** | 965 | 0 | Editorial practice only |
| `ta-u7-editorial-broader-literature` | Editorial | 933 | 0 | 146 | 787 | 0 | 762 | **0** | 762 | 0 | Editorial practice only |

*(Full 40-subtopic breakdown is available in `Prepared-Bank/deep-review/syllabus-audit/tamil-topic-coverage.json`.)*
