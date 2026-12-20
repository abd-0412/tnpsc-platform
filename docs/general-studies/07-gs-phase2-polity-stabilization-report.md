# GS Phase 2 — Indian Polity Stabilization Report

**Master Taxonomy Sync:** `scripts/gs-sync-taxonomy.mjs` (`49` GS & Aptitude nodes synced into `syllabus_nodes`, supporting `group_1`, `group_2`, `group_2a`, and `group_4`)  
**Polity Stabilization:** `scripts/gs-polity-stabilize.py` + `scripts/apply-gs-polity-stabilization.mjs`  
**Gap-Fill Batch:** `scripts/generate-gs-polity-gaps.mjs` (`60` static Polity draft questions)

---

## 1. Existing 400 Indian Polity Questions — Stabilization Results

* **Textbook Page Evidence Retrieval (`2,894` PDF pages indexed across 12 SCERT/Samacheer PDFs):**
  * **Genuine PDF Page Matched (`>= 4` keyword hits on a single page):** **`126`** questions (updated with `local_book`, `page_number`, `reference`, `evidence_status = "pdf_page_matched"`).
  * **Flagged for Manual Source Verification:** **`274`** questions (`evidence_status = "needs_manual_source_check"` — zero fabricated page numbers).
* **PYQ Claim Separation:**
  * **`240`** unverified PYQ claims separated: preserved `claimed_exam`, `claimed_year`, `claimed_paper`, `claimed_session`, while setting `is_previous_year: false`, `is_pyq: false`, `pyq_verification_status: "unverified_claim"` so they cannot appear as confirmed PYQs.
* **Official Unit IV Dual-Track Mapping (`question_syllabus_mappings`):**
  * **`335`** proposals inserted (`269` `auto_proposed`, `66` `needs_manual_review` mapped; `65` unmapped Polity items flagged for manual review — **`0`** auto-approved as `reviewed`):
    * `gs-u4-constitution-preamble`: `44`
    * `gs-u4-citizenship-fr-fd-dpsp`: `66`
    * `gs-u4-union-state-exec-leg`: `86`
    * `gs-u4-local-federalism`: `34`
    * `gs-u4-elections-judiciary`: `64`
    * `gs-u4-corruption-rights-parties`: `41`

---

## 2. Targeted Static Polity Gap-Fill Batch (`60` Draft Questions)

Generated strictly as `workflow.status = "draft"`, `verification_status = "pending"`, `is_previous_year = false`, with seeded balanced A/B/C/D answer positions (`15` each) and `auto_proposed` mappings (keeping time-sensitive current affairs separate):
* Political Parties (`gs-u4-corruption-rights-parties`): **`10`**
* Women Empowerment (`gs-u4-corruption-rights-parties`): **`10`**
* Fundamental Duties (`gs-u4-citizenship-fr-fd-dpsp`): **`10`**
* DPSP (`gs-u4-citizenship-fr-fd-dpsp`): **`10`**
* Federalism & Centre-State Relations (`gs-u4-local-federalism`): **`10`**
* Union, States & Union Territories (`gs-u4-constitution-preamble`): **`10`**
