# General Studies 1,200 Drafts — Quality Audit & Controlled Release Packets

> **Strict Policy:** All 1,200 new GS questions remain in `workflow.status = "draft"`. Textbook page matching (`gs-verify-batch-sources.py`) is explicitly separated from factual passage verification (`passage_supported`). Held items are excluded from admin approval packets until resolved.

## 1. Overall Audit Summary

- **Total Audited New GS Drafts:** 1227 (from `Prepared-Bank/deep-review/gs-1200-db-snapshot.jsonl`; 0 prior non-batch rows excluded)
- **Reconciliation (`1,200` vs `1,227`):** `1,200` net target drafts + `27` earlier `gs_hist_b4_*` rows inserted during the initial `14:57 UTC` import attempt (prior to the `15:02 UTC` deduplicated re-run) = **1227** DB records.
- **DB ID & Version Sync:** **1227 / 1227** packet records match live DB `id` and `version` (`0` mismatches).
- **Manual Factual Verification:** `pending` for all records (`release_ready` reflects `automated_evidence_only: true` + `passage_supported`, NOT manual factual approval).
- **Release-Ready (Prioritized for Admin Approval):** **605**
- **Held for Review:** **622**

### Textbook Page Matching vs. Factual Passage Verification

| Evidence Status | Count | Meaning |
|---|---:|---|
| `passage_supported` | **797** | Cited textbook page (or ±1 adjacent page) is body content and corroborates both question subject and correct answer/explanation. |
| `page_match_only_unverified` | **415** | Page matched a keyword earlier, but lacks corroboration for both stem and answer on that page (held for manual verification). |
| `toc_or_frontmatter_citation` | **15** | Cited page is Table of Contents, cover, or front-matter (held; better candidate page recorded where found). |

### Quality & Defect Flags Detected

| Defect Category | Count | Action |
|---|---:|---|
| `page_match_only_unverified` | 415 | Held in `*_held_for_review.jsonl` |
| `weak_distractor_length_bias` | 151 | Held in `*_held_for_review.jsonl` |
| `bilingual_number_mismatch` | 118 | Held in `*_held_for_review.jsonl` |
| `outdated_or_time_sensitive_risk` | 24 | Held in `*_held_for_review.jsonl` |
| `toc_or_frontmatter_citation` | 15 | Held in `*_held_for_review.jsonl` |

## 2. Subject-Wise Controlled Release Packets

| Subject | Audited | Release-Ready (`release_ready`) | Held for Review (`held_for_review`) | Packet Directory |
|---|---:|---:|---:|---|
| `indian_economy_tn_development` | 300 | **110** | 190 | `Prepared-Bank/deep-review/gs-release-packets/indian_economy_tn_development_*.jsonl` |
| `geography` | 200 | **110** | 90 | `Prepared-Bank/deep-review/gs-release-packets/geography_*.jsonl` |
| `history_indian_national_movement` | 327 | **217** | 110 | `Prepared-Bank/deep-review/gs-release-packets/history_indian_national_movement_*.jsonl` |
| `tn_history_culture_movements` | 400 | **168** | 232 | `Prepared-Bank/deep-review/gs-release-packets/tn_history_culture_movements_*.jsonl` |

## 3. Sample Held Questions & Concrete Findings

### `indian_economy_tn_development` (Top Held Samples)
- **`gs_econ_b1_002`** — Flags: `page_match_only_unverified` | Cited: `11th Economics.pdf, PDF p. 177` | Suggested: `10th Social Science.pdf, PDF p. 18` — Cited 11th Economics.pdf p.177 lacks corroboration for both stem and answer (நிதி ஆயோக் (NITI Aayog)).
- **`gs_econ_b1_009`** — Flags: `page_match_only_unverified` | Cited: `12th Economics.pdf, PDF p. 75` | Suggested: `10th Social Science.pdf, PDF p. 316` — Cited 12th Economics.pdf p.75 lacks corroboration for both stem and answer (GNP – தேய்மானம் (Depreciation)).
- **`gs_econ_b1_012`** — Flags: `page_match_only_unverified` | Cited: `12th Economics.pdf, PDF p. 6` | Suggested: `10th Social Science.pdf, PDF p. 318` — Cited 12th Economics.pdf p.6 lacks corroboration for both stem and answer (14 வங்கிகள்).
- **`gs_econ_b1_013`** — Flags: `weak_distractor_length_bias` | Cited: `10th Social Science.pdf, PDF p. 347` — Correct EN option (45 chars) is >2.3x distractor avg (5 chars).
- **`gs_econ_b1_016`** — Flags: `page_match_only_unverified` | Cited: `11th Ethics and Indian Culture.pdf, PDF p. 214` | Suggested: `10th Social Science.pdf, PDF p. 85` — Cited 11th Ethics and Indian Culture.pdf p.214 lacks corroboration for both stem and answer (டாக்டர் எம்.எஸ். சுவாமிநாதன்).

### `geography` (Top Held Samples)
- **`gs_geo_b1_002`** — Flags: `page_match_only_unverified` | Cited: `10th Social Science.pdf, PDF p. 10` | Suggested: `10th Social Science.pdf, PDF p. 12` — Cited 10th Social Science.pdf p.10 lacks corroboration for both stem and answer (82°30' கிழக்கு தீர்க்கக்கோடு (மிர்சாபூர்).
- **`gs_geo_b1_003`** — Flags: `page_match_only_unverified` | Cited: `8th Social Science.pdf, PDF p. 129` | Suggested: `11th Geography.pdf, PDF p. 162` — Cited 8th Social Science.pdf p.129 lacks corroboration for both stem and answer (அடிவளிமண்டலம் (Troposphere)).
- **`gs_geo_b1_004`** — Flags: `page_match_only_unverified` | Cited: `8th Social Science.pdf, PDF p. 156` | Suggested: `11th Geography.pdf, PDF p. 164` — Cited 8th Social Science.pdf p.156 lacks corroboration for both stem and answer (படையடுக்கு (Stratosphere)).
- **`gs_geo_b1_009`** — Flags: `page_match_only_unverified` | Cited: `10th Social Science.pdf, PDF p. 57` | Suggested: `10th Social Science.pdf, PDF p. 155` — Cited 10th Social Science.pdf p.57 lacks corroboration for both stem and answer (கோதாவரி (1,465 கி.மீ.)).
- **`gs_geo_b1_015`** — Flags: `page_match_only_unverified` | Cited: `10th Social Science.pdf, PDF p. 240` | Suggested: `10th Social Science.pdf, PDF p. 4` — Cited 10th Social Science.pdf p.240 lacks corroboration for both stem and answer (உலகின் இரண்டாவது பெரிய சதுப்புநிலக் காடு).

### `history_indian_national_movement` (Top Held Samples)
- **`gs_hist_b1_001`** — Flags: `page_match_only_unverified` | Cited: `6th Social Science Term-I.pdf, PDF p. 67` | Suggested: `6th Social Science Term-I.pdf, PDF p. 152` — Cited 6th Social Science Term-I.pdf p.67 lacks corroboration for both stem and answer (மொஹஞ்சதாரோ).
- **`gs_hist_b1_002`** — Flags: `page_match_only_unverified` | Cited: `10th Social Science.pdf, PDF p. 206` — Cited 10th Social Science.pdf p.206 lacks corroboration for both stem and answer (லோத்தல்).
- **`gs_hist_b1_005`** — Flags: `page_match_only_unverified` | Cited: `6th Social Science Term-I.pdf, PDF p. 137` — Cited 6th Social Science Term-I.pdf p.137 lacks corroboration for both stem and answer (தயாராம் சஹானி).
- **`gs_hist_b1_006`** — Flags: `page_match_only_unverified` | Cited: `11th History.pdf, PDF p. 4` | Suggested: `11th History.pdf, PDF p. 105` — Cited 11th History.pdf p.4 lacks corroboration for both stem and answer (ஸ்ரீகுப்தர்).
- **`gs_hist_b1_009`** — Flags: `page_match_only_unverified` | Cited: `11th History.pdf, PDF p. 115` | Suggested: `10th Social Science.pdf, PDF p. 305` — Cited 11th History.pdf p.115 lacks corroboration for both stem and answer (முதலாம் குமாரகுப்தர்).

### `tn_history_culture_movements` (Top Held Samples)
- **`gs_tnhist_b1_001`** — Flags: `page_match_only_unverified` | Cited: `9th Social Science.pdf, PDF p. 43` | Suggested: `10th Social Science.pdf, PDF p. 76` — Cited 9th Social Science.pdf p.43 lacks corroboration for both stem and answer (சிவகங்கை).
- **`gs_tnhist_b1_002`** — Flags: `page_match_only_unverified` | Cited: `9th Social Science.pdf, PDF p. 50` | Suggested: `11th Ethics and Indian Culture.pdf, PDF p. 33` — Cited 9th Social Science.pdf p.50 lacks corroboration for both stem and answer (தாமிரபரணி).
- **`gs_tnhist_b1_003`** — Flags: `page_match_only_unverified` | Cited: `10th Social Science.pdf, PDF p. 225` — Cited 10th Social Science.pdf p.225 lacks corroboration for both stem and answer (ஈரோடு).
- **`gs_tnhist_b1_006`** — Flags: `page_match_only_unverified` | Cited: `6th Social Science Term-I.pdf, PDF p. 5` | Suggested: `10th Social Science.pdf, PDF p. 7` — Cited 6th Social Science Term-I.pdf p.5 lacks corroboration for both stem and answer (வில் மற்றும் அம்பு).
- **`gs_tnhist_b1_007`** — Flags: `page_match_only_unverified` | Cited: `6th Social Science Term-I.pdf, PDF p. 156` — Cited 6th Social Science Term-I.pdf p.156 lacks corroboration for both stem and answer (கொற்கை).
