# Product experience foundation

## Implemented locally

- Dark is the default appearance; Light and System can be selected from both portal navigation areas and learner settings. Preference is stored per browser/device. Existing Tailwind dark variants now follow the selected theme, rather than the operating system alone.
- Legacy dark-first screens have a scoped light-mode compatibility palette. Native dual-mode analytics/mistake vault screens and print/OMR sheet routes retain their existing styling behavior.
- Admin navigation is grouped by content, quality, exams and administration. Mapping review and release queue have direct links. The most-specific route is highlighted. Removed the misleading learner switch because existing middleware deliberately separates roles.
- Import preview is tied to the selected file contents, format, mapping strategy and current mapping values. Changed input requires another preview; file reads are guarded against stale results. Validation errors use inline messages and displayed error rows can be downloaded. Import commits still validate and insert drafts only.
- Learner home offers 10/25/50 unseen-question sessions, direct syllabus access, and links due revisions to Mistake Vault. Practice accepts a validated count and both existing exam query parameter conventions.
- Shared loading and error states, keyboard focus indicators, reduced-motion support, browser zoom, mobile safe-area padding and bottom-navigation sizing improvements.
- Three unit tests cover appearance resolution, most-specific navigation, and import preview invalidation.

## Important limitations / next audit

- These changes are local and do not modify the database or publish content.
- The compatibility palette is an incremental migration, not a complete semantic-token rewrite. Authenticated visual testing is required for contrast, gradient buttons, charts, overlays, all question types, and print formats.
- Run authenticated admin/learner browser tests at 320, 375, 390, 430, 768, 1024, 1280, 1366, 1440 and 1920px in Tamil and English, Dark and Light. Check focus, modal overflow, tables, long Tamil text, safe areas, zoom and test submission. Unit/build checks do not establish responsive correctness.
- Admin quality page still loads and processes the full question bank on filter/pagination changes; measure and replace with scoped/aggregated data access in a later performance pass.
- Import still sends the full file on preview and commit; scalable chunked import needs distinct idempotency/atomicity tests and should not be introduced as a cosmetic change.
- Existing spaced repetition, analytics, goals, session persistence and permission boundaries need separate browser and data correctness verification before calling the overall redesign complete.
