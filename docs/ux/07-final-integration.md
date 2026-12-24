# Phase 7 - Final integration and release readiness

## Local changes
- Service worker v1.0.3 caches public assets and immutable Next.js chunks only. No private HTML, API or cross-origin responses are stored; cold offline navigation returns a neutral static page. Activation removes only old TNPSC caches.
- Disabled unowned legacy offline-submission uploads, which previously posted the wrong payload to the online attempt endpoint. Stored responses are retained on device, not claimed as synced. Local demo has five questions, not fifteen. Offline Centre and banner no longer promise automatic cloud history or full offline launch.
- Full Group IV mock now queries independent subject pools, rejects incomplete 100 Tamil / 75 GS / 25 aptitude requirements before creating attempts, and restores 180-minute duration on GET for full mocks. This is a section-total gate, not a verified unit-weighted blueprint.
- Template launch requires publication and refuses removed/unpublished member questions. Official test discovery cannot fall back to textbook term/class. Deleted rows excluded from dynamic selection.
- Timed final submission uses bounded concurrent item updates and batched mistake-vault upserts rather than one serial network call per question. Writes remain non-atomic; a transactional database RPC is future work.

## Verification
- Final release suite: 72 tests, 0 failures, TypeScript passed. Production build 33/33 static pages. Git diff --check passed (line-ending warnings only).
- Prior Phase 6 Chrome fixture: 180/180 responsive checks, both themes; not all hydrated routes or physical devices.
- Real Supabase + local production HTTP: temporary learner and admin roles, dashboard HTML, profile and study-plan API, admin read-only import preview, draft-only commit, approval attestation guard, practice draft exclusion and unseen practice all passed. Dynamic test creation, hidden answer property, cross-account attempt access denied and autosave passed before final submission timed out at 60 seconds. Both QA users and the exact draft candidate were cleaned up; zero temporary profiles remained.
- Second focused authenticated timed-test run against the optimized build (port 3094): PASSED for 56 real published questions. Submission response took 57,048 ms in this environment; 1 correct, 1 wrong, 54 unanswered (including Option E); answer redaction, wrong + E Mistake Vault capture and closed-attempt rejection passed. Temporary learner cleaned up. Latency remains high; a transactional grading RPC and measurement on production are recommended before claiming fast full-exam submission.
- No production question facts or release statuses were changed. No migration, no live question publication. Existing published count at start: 11,124.

## Deployment / remaining limitations
- Git metadata is read-only in this session; no commit or push. Remote main last verified at 030721a4a372aaa5cc2e56be71e74147094f4e06. Vercel CLI absent; new UX is local, not deployed here.
- No live Lighthouse timings, full authenticated visual interactions, Safari/Firefox or physical-device coverage. Offline cold-start private pages and cloud sync intentionally unavailable until safe account-owned offline design is implemented.
- Full mock remains unavailable until adequate published pools, notably aptitude, exist. Unit-wise exact exam distribution and factual verification/PYQs remain separate content tasks.
- Re-run targeted live checks only with explicit opt-in: start local production server, then node --env-file=.env.local scripts/ux7-live-check.mjs --live-confirm. Optional --exam-only tests grading alone; UX7_BASE_URL defaults to http://localhost:3095.
