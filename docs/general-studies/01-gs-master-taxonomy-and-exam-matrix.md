# Master General Studies & Aptitude Syllabus Taxonomy — Exam Matrix

**Master JSON:** `src/data/general_studies_syllabus_master.json`  
**Verified Official Sources:**
- **Group IV (`group_4`):** `Syllabus/GR IV Syllabus.pdf` — Code `496`, Dated `12.12.2024`
- **Group II & IIA Prelims (`group_2`, `group_2a`):** `Syllabus/GR II IIA Prelims Syllabus.pdf` — Code `495`, Dated `12.12.2024`
- **Group I Prelims (`group_1`):** `Syllabus/GR I Prelims Syllabus.pdf` — Code `497`, Dated `16.12.2024`

---

## 1. Exam-Wise Question Weightage & Educational Standards

| Component | Group IV (`496`) | Group II & IIA Prelims (`495`) | Group I Prelims (`497`) |
|---|---|---|---|
| **Part A: General Studies** | **75 Qs (SSLC Std)** | **75 Qs (Degree Std)** | **175 Qs (Degree Std)** |
| — Unit I: General Science | 5 | 5 | 10 |
| — Unit II: Geography of India | 5 | 5 | 10 |
| — Unit III: History, Culture & INM | 10 | 10 | 25 *(+ National Symbols, Sports, Books/Authors, Personalities in News)* |
| — Unit IV: Indian Polity | 15 | 15 | 40 |
| — Unit V: Indian Economy & TN Dev. Admin | 20 | 20 | 50 |
| — Unit VI: TN History, Culture & Movements | 20 | 20 | 40 |
| **Part B: Aptitude & Mental Ability** | **25 Qs (SSLC Std)** | **25 Qs (SSLC Std)** | **25 Qs (SSLC Std)** |
| — Unit I: Aptitude | 15 | 15 | 15 |
| — Unit II: Reasoning | 10 | 10 | 10 |
| **Part C: Language** | 100 Qs (Tamil / GE for DA) | 100 Qs (Tamil or GE) | *None* |
| **Total Questions** | **200** | **200** | **200** |

---

## 2. Key Structural Findings

1. **Shared 6-Unit GS Core:** All 4 exams share the exact same 6 Units in Part A (`General Science`, `Geography`, `History & INM`, `Indian Polity`, `Economy & TN Development`, `TN History, Culture & Movements`) and the exact same 2 Units in Part B (`Aptitude` 15 + `Reasoning` 10).
2. **Standard Differentiation:** Group IV GS is **SSLC Standard**; Group I, II, and IIA GS are **Degree Standard**. Therefore, GS questions in the central bank must tag `level` / `exam_mappings` (`group_4` vs `group_2`, `group_2a`, `group_1`) accurately.
3. **Group I Missing in Existing `syllabus_nodes`:** Currently `exam-gs` and `exam-aptitude` only list `['group_4', 'group_2', 'group_2a']` and omit `'group_1'`, while the 9 `gs-*` Polity topics have `exams = []`.
