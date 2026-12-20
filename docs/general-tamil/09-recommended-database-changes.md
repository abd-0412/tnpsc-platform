# Recommended Database Changes (Non-Destructive Proposal)

> **Status:** Proposal only — **not applied** per the stop condition. Zero destructive changes; all existing `questions`, `syllabus_nodes`, `test_attempts`, and `mistake_vault` data remain untouched.

---

## 1. Extend `syllabus_nodes` Metadata (Additive Columns)

To support official TNPSC hierarchy alongside editorial practice buckets without breaking existing queries:

```sql
ALTER TABLE public.syllabus_nodes
  ADD COLUMN IF NOT EXISTS node_origin TEXT NOT NULL DEFAULT 'official'
    CHECK (node_origin IN ('official', 'editorial_practice', 'textbook')),
  ADD COLUMN IF NOT EXISTS syllabus_version TEXT,
  ADD COLUMN IF NOT EXISTS source_reference TEXT;
```

---

## 2. Add Normalized Dual-Track Mapping Table (`question_syllabus_mappings`)

Instead of overloading the single-value `questions.syllabus` JSONB (`unit_id`, `topic_id`), add a many-to-many mapping table so one question can belong to **both** the Textbook Track (`Standard -> Term -> Iyal -> Lesson`) and one or more Official Exam Topics (`Exam -> General Tamil -> Unit -> Topic -> Subtopic`):

```sql
CREATE TABLE IF NOT EXISTS public.question_syllabus_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id TEXT NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  syllabus_node_id TEXT NOT NULL REFERENCES public.syllabus_nodes(id) ON DELETE CASCADE,
  track TEXT NOT NULL CHECK (track IN ('textbook', 'official_exam', 'editorial_practice')),
  exam_ids TEXT[] NOT NULL DEFAULT '{}',
  confidence TEXT NOT NULL DEFAULT 'high'
    CHECK (confidence IN ('high', 'medium', 'low', 'manual_review')),
  mapping_method TEXT NOT NULL DEFAULT 'manual',
  mapping_evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'auto_proposed', 'needs_manual_review', 'reviewed', 'rejected')),
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (question_id, syllabus_node_id)
);

CREATE INDEX IF NOT EXISTS idx_qsm_node ON public.question_syllabus_mappings(syllabus_node_id);
CREATE INDEX IF NOT EXISTS idx_qsm_question ON public.question_syllabus_mappings(question_id);
CREATE INDEX IF NOT EXISTS idx_qsm_track_status ON public.question_syllabus_mappings(track, verification_status);
```

### RLS Policy
- `SELECT`: authenticated users can read mappings for `published` questions (admins can read all).
- `INSERT / UPDATE / DELETE`: `public.is_admin()` only.

---

## 3. Why This Is Necessary
- Keeps `questions.syllabus` 100% backward-compatible for existing Textbook Track flows.
- Eliminates ID/slot collisions between Textbook `unit_id`/`lesson_id` and Official Exam `unit_id`/`topic_id`/`subtopic_id`.
- Stores mapping confidence, evidence, and mapping review status separately from factual question verification (`questions.workflow`).
