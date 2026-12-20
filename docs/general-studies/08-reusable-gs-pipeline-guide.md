# Reusable General Studies & Aptitude Generation Pipeline Guide

**Architecture:** Reuses `src/data/general_studies_syllabus_master.json`, `public.questions`, `public.question_syllabus_mappings`, and `/admin/syllabus/mappings`.

---

## 1. Cached Textbook Index (`5,276` Pages Across `20` PDFs)

* **Cache File:** `Prepared-Bank/deep-review/gs-textbook-cache.sqlite` (generated once; no repeated PDF parsing).
* **Rebuild Index:** `npm run gs:index-books`
* **Deterministic Source Lookup (zero AI tokens):**
  ```bash
  npm run gs:search-source -- --query "கீழடி அகழாய்வு" --subject history --limit 5
  ```
* **Missing Source Materials (Flagged by Indexer):**
  1. `exam-gs-u1-science`: Samacheer Kalvi Science (6th–12th Physics, Chemistry, Biology) PDFs not present locally.
  2. `exam-aptitude`: Samacheer Kalvi Mathematics (6th–10th) PDFs not present locally.

---

## 2. Exam Difficulty & Applicability Profiles

| `exam_profile` | Target Exams | Standard | Rules Enforced |
|---|---|---|---|
| `sslc_group4` | `group_4` | SSLC (10th Std) | Excludes Group I-only topics (e.g., `gs-u3-gr1-symbols-sports-books`). |
| `degree_group1_2_2a` | `group_1`, `group_2`, `group_2a` | Degree Standard | Emphasizes multi-statement, assertion-reason, and analytical depth. |
| `combined_all_groups` | `group_4`, `group_2`, `group_2a`, `group_1` | Shared Core | Applies to all 4 exams for shared topics. |

---

## 3. Small-Batch Validation & Draft Import Workflow

1. Author a small JSONL batch (e.g., 25–60 questions) following `GSBatchInputItem` in `src/lib/gs-pipeline.ts` with textbook page citations retrieved via `gs:search-source`.
2. **Validate & Check Duplicates (Read-Only):**
   ```bash
   npm run gs:validate-batch -- --input Prepared-Bank/my_gs_batch.jsonl
   ```
   - Checks bilingual stems/options/explanations, exam profile rules, page citations, duplicate stems against live DB, and seeded A/B/C/D balance.
3. **Import Strictly as Drafts (`workflow.status = "draft"`, `auto_proposed` mappings):**
   ```bash
   npm run gs:import-drafts -- --input Prepared-Bank/my_gs_batch.jsonl
   ```
4. **Admin Review & Controlled Release:** Review & approve via `/admin/verification`, `/admin/quality/release`, and `/admin/syllabus/mappings`.
