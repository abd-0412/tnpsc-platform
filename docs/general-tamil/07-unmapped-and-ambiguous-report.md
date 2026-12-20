# Unmapped and Ambiguous Questions Report

**Generated Queue:** `Prepared-Bank/deep-review/syllabus-audit/tamil-unmapped-ambiguous.ndjson`  
**Total Canonical General Tamil Questions:** `13,452`

---

## 1. Summary Counts

* **Unmapped (`confidence = "unmapped"`):** `6,780` questions
* **Total Flagged in Queue (`unmapped` + `low` + `needs_manual_review`):** `9,233` questions

---

## 2. Why Questions Are Unmapped or Ambiguous

1. **Textbook Lesson-Specific Items (~6,780 unmapped):** Many Samacheer Kalvi (6th–12th) prose, poetry, and supplementary questions test factual details of a specific lesson without containing explicit syllabus-topic keywords (e.g., asking what a specific character said in a prose lesson, or a line-by-line poem fact).
   - *Handling:* Most Std 6–10 items that are outside the explicit Unit VII list belong either to the Textbook Track only or to `ta-u7-editorial-broader-literature`, while Std 11–12 items remain on the Textbook Track (`Standard -> Term -> Iyal -> Lesson`) since Unit VII officially specifies `upto SSLC Standard`.
2. **Multi-Topic Collisions (`needs_manual_review`):** Combined/revision pack questions (e.g., statement-analysis or match-the-following items) often reference both a grammar rule and a literary work, triggering 2+ topic rules.
3. **Single Weak Keyword Hits (`low`):** Questions matching only a broad pattern (e.g., `சொல்லும் பொருளும்` or `கோடிட்ட இட`) need quick human/batch verification to confirm they belong to Unit II rather than a textbook comprehension item.

---

## 3. Recommended Triage Workflow

1. **Do NOT use AI for all 9,233 items at once.**
2. First, refine deterministic lesson-title / author-name rules (e.g., mapping textbook lesson IDs of Unit VII authors like Bharathidasan, U.Ve.Sa, Avvaiyar directly to Unit VII subtopics).
3. Second, batch-review only the `needs_manual_review` ties (`2` official topics) and `Low` / `Missing` target topics (`ta-u2-part-iii`, `ta-u5-passage-comprehension`, `ta-u2-part-ii`).
4. Mark reviewed entries as `mapping_review_status = "reviewed"` in `tamil-topic-mappings.ndjson` so incremental runs preserve human decisions.
