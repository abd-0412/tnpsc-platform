# Question Bank Reconciliation Report (Live DB vs Local Prepared-Bank)

**Script:** `scripts/tamil-syllabus-reconcile.py`  
**Raw Output:** `Prepared-Bank/deep-review/syllabus-audit/reconciliation-summary.json`  
**Mode:** Read-only comparison using stable question `id` and normalized Tamil stem / answer key.

---

## 1. Summary Counts

| Dataset / Metric | All Subjects | General Tamil (`general_tamil`) | Indian Polity (`indian_polity`) |
|---|---|---|---|
| **Live Database (`questions` table)** | **11,124** | **10,724** | **400** |
| Live DB Workflow: `published` | 11,124 | 10,724 | 400 |
| Live DB Workflow: `draft` / `held` / `archived` | 0 | 0 | 0 |
| **Local Canonical (`canonical-drafts.ndjson`)** | **13,852** | **13,452** | **400** |
| Local Raw `*Tamil*.jsonl` Lines / Unique IDs | — | 14,254 / 14,254 (`0` dup IDs) | — |
| Local Held IDs (`held-ids.ndjson` in Tamil) | — | **3,638** | — |
| **Present in BOTH DB & Local Canonical** | **11,124** | **10,724** | **400** |
| **Only in Local Canonical (Not in DB)** | **2,728** | **2,728** | **0** |
| **Only in Live DB (Not in Local Canonical)** | **0** | **0** | **0** |

---

## 2. Duplicates & Conflicting Versions

* **Duplicate IDs in Raw `*Tamil*.jsonl`:** `0` (`14,254` lines = `14,254` unique IDs).
* **Content Duplicate Excess (identical normalized Tamil stem):**
  * Live DB (`general_tamil`): `6` excess duplicate stems.
  * Local Canonical (`general_tamil`): `19` excess duplicate stems.
* **Conflicting Question Versions (present in both DB & local with differing stem or answer key):** `1`
  * **`10th-u8-q004`**: `stem_diff = true`, `answer_diff = true` (`local_answer = "D"`, `db_answer = ""`). Requires manual inspection before any sync.
* **Only-Local Examples:** `2,728` General Tamil questions exist only locally (including `11th_tamil_rev1_*` and held/unimported drafts) and were **not** bulk-imported.
