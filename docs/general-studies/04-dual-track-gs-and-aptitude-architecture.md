# Dual-Track General Studies & Separate Aptitude Architecture

**Principle:** Reuse 100% of the existing General Tamil dual-track infrastructure (`syllabus_nodes`, `question_syllabus_mappings`, `syllabus-discovery.ts`, `/admin/syllabus/mappings`, and `/learner/syllabus`) without duplicating questions or rebuilding UIs.

---

## 1. Reusing Dual-Track Architecture for General Studies

| Track | Hierarchy | Mapping Storage |
|---|---|---|
| **A. Textbook Track (`ss-samacheer`)** | `Samacheer Social Science (6th–12th)` → `Subject` → `Standard/Class` → `Lesson` | `question_syllabus_mappings` (`track = 'textbook'`) + backward-compatible `questions.syllabus` |
| **B. Official GS Syllabus Track (`exam-gs`)** | `Exam (Group I / II / IIA / IV)` → `Part A: General Studies` → `Unit I–VI` → `Topic` | `question_syllabus_mappings` (`track = 'official_exam'`, `exam_ids = [...]`) |

### Key Extensions Needed in Later GS Implementation Phase (Not Applied Yet)
1. Update `exam-gs`, `exam-gs-u1..u6`, and `exam-aptitude` `exam_ids` to include `'group_1'` alongside `['group_4', 'group_2', 'group_2a']`.
2. Add `isOfficialGSNode()` / `isOfficialAptitudeNode()` alongside `isOfficialGeneralTamilNode()` in `src/lib/syllabus-discovery.ts` once GS mappings are populated into `question_syllabus_mappings`, enforcing the same **Confirmed (`reviewed`)** vs **Provisional (`high` `auto_proposed`)** eligibility modes.
3. Keep `gs-u3-gr1-symbols-sports-books` tagged `exam_ids = ['group_1']` so Group I-specific topics do not leak into Group IV tests.

---

## 2. Separate Aptitude & Mental Ability Architecture (`Part B: 25 Qs`)

Unlike GS (which is text/concept/factual), **Aptitude & Mental Ability** (`exam-aptitude`, SSLC Standard across Group I, II, IIA, IV) requires distinct structural support:
1. **Units & Weights:**
   - **Unit I: Aptitude (`15` Qs):** Simplification, Percentage, HCF & LCM, Ratio & Proportion, Simple & Compound Interest, Area, Volume, Time & Work.
   - **Unit II: Reasoning (`10` Qs):** Logical Reasoning, Puzzles, Dice, Visual Reasoning, Alpha-Numeric Reasoning, Number Series.
2. **Question Kinds & Rendering:**
   - Standard `direct_mcq` + `numeric` for arithmetic problems.
   - `image_based` (`media` SVG/PNG diagrams) for **Dice** and **Visual Reasoning** (`mirror/water images`, `embedded figures`, `cube nets`).
3. **Solution Verification Rules:**
   - Every Aptitude/Reasoning question must include a **step-by-step mathematical derivation** in both Tamil and English explanations (`texts.ta.explanation`, `texts.en.explanation`) verified programmatically where applicable (e.g., Python/SymPy arithmetic check).
   - No `0` / negative / ambiguous rounding without explicit precision stated in the stem.
