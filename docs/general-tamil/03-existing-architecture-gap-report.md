# Existing Syllabus Architecture Gap Report

**Audited Files & Tables:**
- `supabase/migrations/001_initial_schema.sql` through `007_question_difficulty.sql`
- `src/lib/types/question.ts`, `src/lib/syllabus-discovery.ts`
- `src/app/learner/syllabus/page.tsx`, `src/app/admin/syllabus/page.tsx`, `src/app/api/admin/syllabus/route.ts`
- Live `syllabus_nodes` (`549` rows) and `exams` (`4` rows) in Supabase

---

## 1. What Already Exists and Should Be Reused

1. **`exams` table**: Already defines `group_4`, `group_2`, `group_2a`, and `group_1`.
2. **`syllabus_nodes` table**: Already supports `id`, `parent_id`, `level` (`class`, `subject`, `term`, `unit`, `lesson`, `chapter`, `topic`, `subtopic`), `code`, `title_en`, `title_ta`, `order_index`, `exam_ids TEXT[]`, and `is_active`.
3. **Official Root & Units (`exam-tamil-100`)**: Already seeded in live `syllabus_nodes` with `exam_ids = ['group_4', 'group_2', 'group_2a']` and the 7 official units (`exam-ta-u1-grammar` through `exam-ta-u7-literature`).
4. **Learner Dual-Track UI**: `src/app/learner/syllabus/page.tsx` already has separate tabs for `tamil_books` (Samacheer 6th–12th) and `exam_syllabus` (filtering `exam-gs`, `exam-aptitude`, `exam-tamil-100`).
5. **Central `questions` table**: Single authoritative bank with `exam_mappings JSONB`, `syllabus JSONB`, `workflow JSONB`, `source JSONB`, `previous_year JSONB`.

---

## 2. Identified Architectural Gaps

| Area | Current State | Gap / Limitation |
|---|---|---|
| **Single-slot `questions.syllabus` JSONB** | `questions.syllabus` has single scalar fields: `class_id`, `subject_id`, `term_id`, `unit_id`, `lesson_id`, `chapter_id`, `topic_id`, `subtopic_id`. | A question cannot simultaneously hold a **Textbook mapping** (`std-9` -> `unit` -> `lesson`) and an **Official Syllabus mapping** (`exam-tamil-100` -> `exam-ta-u1-grammar` -> `ta-u1-eluthu` -> `ta-u1-eluthu-pirithu-serthu`) without overwriting `unit_id` / `topic_id`. |
| **Granularity of `exam-tamil-100` children** | `exam-ta-u1..u7` currently have only 11 bundled `chapter` nodes (e.g., `exam-ta-eluthu` lumps 9 subtopics into 1 node; `exam-ta-thirukkural-20` lumps Thirukkural + 9 Aranool texts). | Missing granular official `topic` and `subtopic` nodes matching `src/data/general_tamil_syllabus_master.json`. |
| **Official vs Editorial Node Distinction** | `syllabus_nodes` has no `node_origin`, `syllabus_version`, or `source_reference` columns. | Cannot distinguish official TNPSC syllabus nodes from editorial practice groupings (e.g., broader Std 11–12 literature or Porul/Yappu/Ani). |
| **Syllabus Discovery Filter (`src/lib/syllabus-discovery.ts`)** | `NODE_TO_SUBJECT_IDS` maps `exam-gs*` and `exam-aptitude`, and `buildSyllabusDiscoveryFilter()` queries only `syllabus->>topic_id`, `lesson_id`, `unit_id`, `term_id`, `class_id`, `subject_id`. | Has **zero** mappings for `exam-tamil-100` or `exam-ta-*`, and cannot query multi-track/normalized syllabus mappings. |
| **Legacy `sub-tamil` Root** | `sub-tamil` ("General Tamil (Part A, B, C)") coexists as a root subject alongside `exam-tamil-100`. | `src/app/admin/syllabus/page.tsx` still defaults to `'sub-tamil': true`, creating confusion between the old 3-part syllabus and the 2024-12-12 7-unit syllabus. |
| **Mapping Metadata & Review Status** | No storage for mapping confidence (`high`/`medium`/`low`), mapping method, mapping evidence, or mapping verification status independent of factual question verification. | Cannot track or filter automated vs manually reviewed syllabus classifications incrementally. |
