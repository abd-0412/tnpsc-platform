# TNPSC platform — development freeze checklist

## Local checks (20 December 2026)
- `npm run verify:release`: 35 automated tests (10 Phase 1, 6 Phase 2, 8 hybrid, 7 release with local packet, 4 online/OMR grading) plus TypeScript. Tests use fixtures/mocks, not live learner records.
- Score bug fixed: E (answer not known) is counted as unanswered with zero marks and remains a mistake-vault entry. Legacy `correct_key` is accepted. Invalid MCQ keys prevent grading rather than silently awarding marks. Existing historical attempts are not recalculated.
- Offline bank: 13,852 canonical records indexed against 22 cached books. 179 manual answer reviews, 62 source-based proposals; 158 candidates awaiting admin review, 83 held. No live publication was made. Structural quality and evidence retrieval are not proof of factual correctness or official PYQ provenance.
- `npm run review:hybrid:status` shows remaining work without model calls. `npm run review:release` regenerates the local approval packet; review individual candidates via Admin → Quality & Coverage → Review & Release Questions. Do not bulk-publish unverified questions.

## Live release still pending
GitHub and Supabase DNS requests failed from this workspace; production build also failed on Google Fonts downloads. Do not change the font design just to bypass the restricted network. On a connected machine:

1. Back up the database, then inspect migration state **before** applying anything. In Supabase SQL Editor run the following read-only query:
   ```sql
   select to_regclass('public.practice_seen') as practice_seen,
          to_regclass('public.practice_pool') as practice_pool,
          to_regprocedure('public.question_difficulty_summary(text[])') as difficulty_summary;
   ```
   Inspect policies and definitions too (especially view security_invoker, RLS, active-admin restriction). If missing, apply `006_practice_history.sql` and then `007_question_difficulty.sql`, only if their objects are absent. If some objects already exist, inspect the migration state instead of blindly rerunning. Never rerun the initial seeder/purge scripts.
2. `npm run verify:release` and `npm run build`. The second command needs Google Fonts access for the existing typography.
3. Review the uncommitted changes, commit the intended code and migrations (not `.env.local`, textbook PDFs or the prepared bank) and push to the existing GitHub project. Verify Vercel deployment status.
4. With the actual admin and learner accounts, test a disposable test question: preview/import draft, verify draft is invisible to learner, approve via controlled release, attempt test with correct/wrong/E/blank, validate score and mistake history, check unseen mode, check protected published record cannot be overwritten. Use a test fixture rather than altering existing questions or study history. Remove/archive disposable fixtures only after verification.

**Freeze:** no new features or comprehensive manual verification until the user explicitly wants more development. Use the working platform as a study aid, not an authoritative answer key. Open official sources for PYQs and disputed answers.
