# Indian Polity (400 Questions) Audit Report

**Audit Script:** `scripts/gs-polity-audit.py`  
**Raw JSON Output:** `Prepared-Bank/deep-review/syllabus-audit/gs-polity-audit.json`  
**Scope:** All `400` `indian_polity` questions across `Prepared-Bank/1-Social_Science_01..09*.jsonl` and live Supabase `questions`.

---

## 1. Reconciliation & Integrity

| Metric | Count | Notes |
|---|---:|---|
| Local `1-Social_Science_01..09*.jsonl` | **400** | 9 topic files (80, 75, 60, 35, 30, 25, 35, 30, 30) |
| Live DB (`subject_id = 'indian_polity'`) | **400** | All `published`, `0` archived |
| In Both / Only Local / Only DB | **400 / 0 / 0** | 100% synced |
| Tamil / English Stem Duplicates | **0 / 0** | Zero duplicate stems |

---

## 2. Difficulty & Question-Kind Distribution

* **Difficulty:** `easy`: **57** (`14.25%`), `medium`: **239** (`59.75%`), `hard`: **104** (`26.0%`).
* **Kinds:** `statement_analysis`: **124**, `direct_mcq`: **117**, `match_the_following`: **66**, `assertion_reason`: **43**, `arrange_in_order`: **26**, `odd_one_out`: **24**.

---

## 3. Source Evidence & PYQ Claims (Critical Findings)

* `has_book_name`: `400 / 400`, **BUT `has_page_number`: `0 / 400` and `has_reference_string`: `0 / 400`**.
* **`pyq_claimed`: `240 / 400` (`60%`)**, yet **0** have been individually verified against official TNPSC question papers + final answer keys (per earlier `review:syllabus` audit).

---

## 4. Official Unit IV Subtopic Coverage & Gaps

| Official Unit IV Area | Deterministic Keyword Hits | Gap / Observation |
|---|---:|---|
| Anti-Corruption, Lokpal, Lokayukta, RTI | 133 | Well covered |
| Judiciary & Rule of Law | 126 | Well covered |
| Union Executive & Parliament | 88 | Well covered |
| Elections | 82 | Well covered |
| Constitution, Preamble & Salient Features | 72 | Well covered |
| Local Governments & Panchayat Raj | 43 | Adequate |
| Citizenship | 40 | Adequate |
| Consumer Protection Forums | 35 | Adequate |
| Fundamental Rights | 25 | Moderate |
| State Executive & Legislature | 20 | Moderate |
| Human Rights Charter | 12 | Low |
| Federalism & Centre-State Relations | 11 | Low |
| Union, State & Union Territories | 10 | Low |
| Directive Principles of State Policy (DPSP) | 10 | Low |
| Fundamental Duties | 7 | **Gap** (needs +15 Qs) |
| Empowerment of Women | 6 | **Gap** (needs +15 Qs) |
| **Current Affairs (Polity)** | **2** | **Critical Gap** |
| **Political Parties & System in TN/India** | **1** | **Critical Gap** (existing topic `gs-scert-democracy-forms-pressure-groups` focuses mostly on general democracy/pressure groups) |
| *Unmatched to Unit IV keywords (general SCERT civics)* | *56* | Needs dual-track mapping review |
