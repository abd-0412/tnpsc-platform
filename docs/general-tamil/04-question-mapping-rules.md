# Question Mapping Rules (General Tamil Dual-Track Pipeline)

**Implementation Script:** `scripts/tamil-syllabus-map.py`  
**Master Taxonomy:** `src/data/general_tamil_syllabus_master.json`

---

## 1. Core Principles

1. **Preserve Textbook Mappings**: Original `questions.syllabus` textbook fields (`class`, `unit_id`, `lesson_id`, `term`) are never overwritten or deleted.
2. **Never Map by Question ID**: Question IDs (e.g., `11th_tamil_u1_q035`, `9th-u1-q001`) are never used as classification rules.
3. **Deterministic First, AI Last**: All `13,452` canonical General Tamil questions are processed first using deterministic regex/keyword/metadata rules at zero AI token cost. AI is reserved only for unresolved (`unmapped`) or `needs_manual_review` items, and AI proposals never count as factual verification.
4. **Incremental Processing**: Each record stores a 16-char SHA-256 `content_sig` of `(ta_text + original_syllabus)`. Any record already marked `mapping_review_status = "reviewed"` with an unchanged `content_sig` is skipped on subsequent runs.
5. **Exam Scope**: Every official General Tamil (`2024-12-12`) topic mapping applies to `["group_4", "group_2", "group_2a"]` (excluding `group_1`).

---

## 2. Deterministic Signal Priority

The classifier inspects `texts.ta.question`, `texts.ta.explanation`, `texts.en.question`, `tags`, `kind`, and existing `syllabus.topic_id` / `lesson_id` / `unit_id`:

1. **Unit VI (`ta-u6-translation`)**: `ஆவணத்தின் தலைப்பு`, `கோப்பு`, `மனு`, `அலுவல் கடிதம்`, `மொழிபெயர்`, `pendrive`, `printer`, `keyboard`, `computer`, `பிறமொழிச் சொல்`.
2. **Unit IV (`ta-u4-kalaichol`)**: `கலைச்சொல்`, `இணையான தமிழ்ச் சொல்`, `technical term`, `search engine`, `nautical mile`, `allergy`, `migration`.
3. **Unit V (`ta-u5-idioms-proverbs` / `ta-u5-passage-comprehension`)**: `உவமைத் தொடர்`, `மரபுத் தொடர்`, `பழமொழி`, `கொடுக்கப்பட்ட பத்தி`, `பத்தியைப் படித்து`, `செய்தித்தாள்`, `தலையங்கம்`, `passage_based`.
4. **Unit VII (`ta-u7-*`)**:
   - `ta-u7-thirukkural`: `திருக்குறள்`, `திருவள்ளுவர்`, `குறட்பா`, `அதிகாரம்`, `முப்பால்`.
   - `ta-u7-aranool`: 9 prescribed ethical texts (`நாலடியார்` .. `ஒளவையார்`, `பதினெண்கீழ்க்கணக்கு`, `அறநூல்`).
   - `ta-u7-tamil-antiquity-dravidian`: `திராவிட மொழி`, `செம்மொழி`, `கால்டுவெல்`, `பிரான்சிஸ் எல்லிஸ்`, `ஹீராஸ்`.
   - `ta-u7-tamil-scholars-service`: `உ.வே.சா`, `தெ.பொ.மீ`, `இலக்குவனார்`, `தேவநேய பாவாணர்`, `பெருஞ்சித்திரனார்`, `ஜி.யு.போப்`, `வீரமாமுனிவர்`.
   - `ta-u7-tamil-sanror`: 13 listed luminaries (`பாவேந்தர்`/`பாரதிதாசன்` .. `நாமக்கல் கவிஞர்`).
5. **Unit I (`ta-u1-eluthu` / `ta-u1-sol`)**:
   - `eluthu`: `பிரித்தெழு`, `சேர்த்தெழு`, `புணர்ச்சி`, `சந்திப்பிழை`, `குறில்`/`நெடில்`, `லகர/ளகர/ழகர`, `னகர/ணகர`, `ரகர/றகர`, `மயங்கொலி`, `இனவெழுத்து`, `சுட்டு/வினா எழுத்து`, `ஒருமை/பன்மை`.
   - `sol`: `வேர்ச்சொல்`, `வினைமுற்று`, `வினையெச்சம்`, `பெயரெச்சம்`, `வினையாலணையும் பெயர்`, `அயற்சொல்`, `எழுத்துப்பிழை`, `ஒற்றுப்பிழை`, `வல்லினம் மிகு/மிகா`, `இரு வினை`.
6. **Unit II (`ta-u2-part-i` / `part-ii` / `part-iii`)**: `எதிர்ச்சொல்`, `ஓரெழுத்து ஒரு மொழி`, `ஒருபொருள்`, `பொருந்தா`, `அகர வரிசை`, `மரூஉ`, `கோடிட்ட இட`, `சொல்லும் பொருளும்`.
7. **Unit III (`ta-u3-sentence-skills` / `marabu-tamil`)**: `சொற்களை ஒழுங்குபடுத்தி`, `செய்வினை/செயப்பாட்டு வினை`, `தன்வினை/பிறவினை`, `திணை/பால்/காலம்`, `இளமைப் பெயர்`, `ஒலிமரபு`, `வினைமரபு`, `தொகை மரபு`, `நிறுத்தற்குறி`.
8. **Editorial Practice Buckets (`node_origin: editorial_practice`)**:
   - `ta-u1-editorial-general-grammar`: `அணி`, `யாப்பு`, `இலக்கணக் குறிப்பு`, `அளபெடை`, `வேற்றுமை`, `வழு/வழாநிலை`.
   - `ta-u7-editorial-broader-literature`: Sangam works, Epics, Bhakti, `தொல்காப்பியம்`, `நன்னூல்`, `பாரதியார்`, etc.

---

## 3. Confidence & Review Classification

| Status / Confidence | Rule |
|---|---|
| `high` / `auto_proposed` | 1 primary official topic matched strongly (multiple signals or explicit high-precision pattern), no competing tie. |
| `medium` / `auto_proposed` | Secondary/contextual pattern matched cleanly. |
| `medium` / `needs_manual_review` | 2 distinct non-editorial official topics tied in match count. |
| `low` / `needs_manual_review` | 3+ distinct non-editorial official topics matched, or single weak/medium keyword hit. |
| `unmapped` | Zero deterministic rules matched (typically textbook-specific prose/poetry factual questions). |
