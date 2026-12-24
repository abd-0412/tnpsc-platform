# Phase 4 — Personalised study experience

## Implemented
- New `/learner/study-plan` page and dashboard/nav entry. Select an active exam; defaults to the learner's target exam, or Group IV if none is available.
- A flexible Monday–Sunday IST week. Default suggests five unfinished official leaf topics round-robin across relevant domains (in-progress first within a domain); selectable up to twelve. Monday–Friday study, Saturday catch-up/revision, Sunday test. No forced daily schedule.
- Weekly selection is stored per account, exam, and week in browser localStorage; no new DB migration. Topic statuses are saved through the existing learner_syllabus_progress table, per authenticated learner. Status-only updates preserve notes.
- Continue the latest unfinished test, start next planned unseen practice or explicitly create a dynamic topic test. Confirmed mappings by default; optional provisional mode uses the existing high-confidence eligibility policy. Existing questions remain unchanged.
- Due revisions link to existing spaced-repetition Mistake Vault (1/3/7/14/30-day scheduling). Weak areas use the latest five completed target-exam tests (up to 100 answered items each), newest distinct-question samples, reviewed official leaf mappings, or explicit subject-level evidence when no exact mapping exists. Minimum five distinct answers; accuracy below 70%. No invented weakness.
- Official leaf syllabus completion is self-reported, not mastery or question-bank coverage. Readiness is a transparent planning indicator: 70% recent correct/total question accuracy (including unanswered), 30% marked completion, requiring at least three completed target-exam tests and fifty questions. Not a prediction or official exam score.
- Authenticated active learners only; all personal DB reads scoped to signed-in account, no-store API, no user ID accepted in progress writes. Existing data policies retained.

## Limitations
- Weekly selected topics are device/browser-local, not cross-device synced. Topic completion syncs across devices via existing DB. The suggested weekly plan is not a transcription of the separate 37-week PDF schedule.
- Test score evidence only from completed attempts with the selected exam ID; historical attempts without exam ID are excluded. Weak-area results are sampled, not exhaustive.
- No migration, publication, live DB mutation or deployment performed. Authenticated browser and live Supabase E2E checks remain necessary before production rollout.
