# Phase 5 - Advanced practice and examination experience

## Implemented
- Timed test: wall-clock countdown, resilient to delayed background-tab polling; expiry submits the current response snapshot outside state updaters. Briefing time excluded. Status grid is default; existing OMR matrix remains available.
- Same-browser resume: account-and-attempt-scoped local backup of unacknowledged answers and flags, elapsed time, deadline and question position. Server-acknowledged answers are not overwritten by old full-session caches. Serialized autosaves, visible status, explicit submission retry, and a final full-response snapshot. Offline-only cached tests retain their dedicated offline flow; online request failures no longer create false offline completions.
- Server validates complete final snapshots against owned attempt items; accepts only A–E or null, rejects foreign IDs and duplicates, derives answered flag, grades immutable server answer keys, blocks writes to closed attempts, checks write errors and handles repeated completed submissions. Legacy final submissions remain supported.
- Practice: optional focus mode hides filters, paged question palette and jump navigation, finish confirmation with unanswered count, answered/skipped tally, normalized legacy options and answer keys, repeated-click guard, bookmark error display and restricted keyboard shortcuts.
- Results: distinct Option E and blank filters, text/ID/number solution search, no-result state, actual answer-key fallback, legacy keyed options, unavailable-result recovery, clear unanswered labels, Tamil accuracy labelled as a practice indicator rather than an official eligibility claim.

## Verification
- Regression coverage: stale autosaves vs final snapshot, invalid/foreign/duplicate responses, completed-attempt protection, monotonic elapsed updates, delayed countdown and clock rollback.
- Existing release tests and production build run locally; see the current implementation report for final status.

## Limits and rollout
- Countdown and draft recovery are same-browser conveniences, not an authoritative server deadline or cross-device sync. Old IndexedDB full snapshots are deliberately not reapplied because they lack trustworthy per-response dirty metadata; use server-saved responses for old sessions.
- Submission and Mistake Vault writes are not one atomic database transaction. Concurrent devices/tabs and mid-transaction outages require further server-side hardening.
- No question-bank edits, release, migration or deployment. Verify authenticated browser interactions, narrow/mobile widths, both themes/languages, long Tamil questions, offline tests and live Supabase failure recovery before rollout.
