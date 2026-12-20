# High-risk factual correction pass

Run `npm run review:high-risk` from the repository root. The curated review uses local textbook PDFs and the canonical question fingerprint. It creates a separate 56-record packet and merges those decisions into the existing controlled release packet without duplicate IDs. The 54 correction-first records are all dispositioned, with two additional sparrow-question rewrites from the prior insufficient-evidence queue. Previously corrected arithmetic cases are not counted again.

`Prepared-Bank/deep-review/high-risk/correction-review.json` is the detailed local audit, with original and proposed keys, change types, evidence pages, and blockers. For actual admin review, use the merged `Prepared-Bank/deep-review/review-release/approval-candidates.json` through Admin → Quality & Coverage → Review & Release. All records are drafts. Equivalent variants, cross-book/iyal mismatches, ambiguous answers and missing evidence are held; they are not released as verified. The source rationale is a paraphrase or grammar reasoning, not a claim that every option is copied directly from the textbook. English translations and official PYQ status remain unverified. No live data was written.

Run `npm run test:release` to check the merged packet and guards. The full local verification suite remains `npm run verify:release`.
