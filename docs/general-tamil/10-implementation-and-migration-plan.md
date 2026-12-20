# Implementation & Migration Plan (Next Phase)

---

## Phase 1 — Non-Destructive Schema & Master Taxonomy Sync
1. Review and apply the additive migration (`008_dual_track_syllabus_mappings.sql`) described in `docs/general-tamil/09-recommended-database-changes.md` after taking a fresh DB backup.
2. Seed/upsert the granular official `topic` and `subtopic` nodes from `src/data/general_tamil_syllabus_master.json` under `exam-tamil-100` -> `exam-ta-u1..u7`, marking `node_origin` (`official` vs `editorial_practice`) and `syllabus_version = '2024-12-12'`.
3. Keep `sub-tamil` (legacy 3-part root) inactive or archived once `exam-tamil-100` is wired, after verifying no active test templates depend on `sub-tamil`.

## Phase 2 — Backfill Dual-Track Mappings (Read-Only Verified First)
1. Backfill `track = 'textbook'` rows into `question_syllabus_mappings` from existing `questions.syllabus` (zero changes to `questions`).
2. Refine deterministic rules in `scripts/tamil-syllabus-map.py` (author/lesson-slug mapping for Unit VII & grammar lessons) to reduce the `6,780` unmapped queue before any AI-assisted triage.
3. Import only `high` confidence and human-`reviewed` `official_exam` mappings into `question_syllabus_mappings`.

## Phase 3 — Query & UI Integration (Reuse Existing Components)
1. Update `src/lib/syllabus-discovery.ts` to query `question_syllabus_mappings` (by `syllabus_node_id` + descendants) alongside the legacy `questions.syllabus` filter.
2. Update `src/app/learner/syllabus/page.tsx` and `src/app/api/learner/practice/route.ts` so learners can browse **both**:
   - **Samacheer Textbooks**: `Standard -> Term -> Iyal -> Lesson`
   - **Official TNPSC Exam Syllabus**: `Exam (Group IV / Group II / Group IIA) -> General Tamil -> Unit -> Topic -> Subtopic`
   using the **exact same central `questions` records** without duplicating questions.
3. Update `src/app/admin/syllabus/page.tsx` default root from `sub-tamil` to `exam-tamil-100` and expose a mapping-review queue for `needs_manual_review` items.

## Phase 4 — Gap Filling & PYQ Verification
1. Resolve the 1 conflicting record (`10th-u8-q004`) and deduplicate the `6` live DB stem duplicates.
2. Execute `docs/general-tamil/08-missing-topic-generation-plan.md` (`ta-u2-part-iii`, `ta-u5-passage-comprehension`, `ta-u2-part-ii`, `ta-u7-aranool`, `ta-u5-idioms-proverbs`) through the existing draft -> verification -> controlled release pipeline.
3. Run `npm run verify:release` and `npm run build` after each implementation milestone.
