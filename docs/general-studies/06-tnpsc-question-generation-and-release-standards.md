# Reusable TNPSC Question Generation, Verification & Release Standards

Applies to **General Tamil**, **General Studies**, and **Aptitude & Mental Ability**.

---

## 1. Question Generation Standards

1. **Bilingual Parity:** Every GS and Aptitude question must provide complete, accurate `texts.ta` and `texts.en` stems, 4 options (`A`, `B`, `C`, `D`), and explanations.
2. **Balanced Answer Positions:** Every generated batch must distribute correct keys across `A`, `B`, `C`, `D` (~25% each) using a **seeded Fisher-Yates shuffle** (never a repeating `A, B, C, D` cycle or single-key bias).
3. **Distractor Quality:** Plausible, mutually exclusive, same grammatical/semantic category; no `"All of the above"` / `"None of the above"` unless explicitly warranted by TNPSC statement style.
4. **Question Kind Variety:** Mix `direct_mcq`, `statement_analysis`, `assertion_reason`, `match_the_following`, and `arrange_in_order` (not 100% direct MCQs).

---

## 2. Factual Verification & Source Citation Rules

1. **Mandatory Source Evidence:** Every textbook-derived question must record `source.book_name`, `source.standard`, `source.page` (or `page_number`), and `source.reference`. A syllabus topic name alone is **not** factual evidence.
2. **Original Practice Items:** Original comprehension passages or current-affairs/practice items must be tagged `source.origin_type = "original_practice_passage"` or `"syllabus_aligned_original_item"`.
3. **Strict PYQ Rule:** `previous_year.is_previous_year` must be `false` unless the exact question, options, exam year, question number, and booklet version have been verified against an official TNPSC final answer key.

---

## 3. Difficulty Classification

* **`easy`:** Direct factual recall / single concept from SSLC textbook.
* **`medium`:** Multi-fact comparison, statement analysis (2–3 statements), match-the-following, or Degree-standard application.
* **`hard`:** Complex assertion-reason, chronological ordering, multi-article constitutional synthesis, or subtle trap analysis.

---

## 4. Controlled Release Workflow

1. **Draft Only:** All generated batches enter `questions` strictly with `workflow.status = "draft"`, `workflow.verification_status = "pending"`, and `question_syllabus_mappings.verification_status = "auto_proposed"`.
2. **Automated Structural Gate:** Run schema, option-balance, duplicate-stem, and bilingual-sync tests (`npm run verify:release`) before creating a release packet.
3. **Hold Uncertain Items:** Any ambiguous, compound, or unverified question is placed in `held` and excluded from release.
4. **Dual Approval:** Question factual publication (`questions.workflow.status = "published"`) and syllabus mapping approval (`question_syllabus_mappings.verification_status = "reviewed"`) remain strictly separate admin actions.
