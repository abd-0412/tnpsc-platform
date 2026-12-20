-- ========================================================================
-- 008: DUAL-TRACK SYLLABUS MAPPINGS & TAXONOMY METADATA (NON-DESTRUCTIVE)
-- ========================================================================

-- 1. Additive metadata columns on syllabus_nodes
ALTER TABLE public.syllabus_nodes
  ADD COLUMN IF NOT EXISTS node_origin TEXT NOT NULL DEFAULT 'official'
    CHECK (node_origin IN ('official', 'editorial_practice', 'textbook')),
  ADD COLUMN IF NOT EXISTS syllabus_version TEXT,
  ADD COLUMN IF NOT EXISTS source_reference TEXT;

CREATE INDEX IF NOT EXISTS idx_syllabus_nodes_origin ON public.syllabus_nodes(node_origin);

-- 2. Many-to-many dual-track mapping table (preserves questions.syllabus)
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
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (question_id, syllabus_node_id)
);

CREATE INDEX IF NOT EXISTS idx_qsm_node ON public.question_syllabus_mappings(syllabus_node_id);
CREATE INDEX IF NOT EXISTS idx_qsm_question ON public.question_syllabus_mappings(question_id);
CREATE INDEX IF NOT EXISTS idx_qsm_track_status ON public.question_syllabus_mappings(track, verification_status);
CREATE INDEX IF NOT EXISTS idx_qsm_exams ON public.question_syllabus_mappings USING GIN(exam_ids);

-- 3. Row Level Security
ALTER TABLE public.question_syllabus_mappings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admins_manage_syllabus_mappings" ON public.question_syllabus_mappings;
CREATE POLICY "admins_manage_syllabus_mappings"
  ON public.question_syllabus_mappings
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "learners_read_published_syllabus_mappings" ON public.question_syllabus_mappings;
CREATE POLICY "learners_read_published_syllabus_mappings"
  ON public.question_syllabus_mappings
  FOR SELECT
  TO authenticated
  USING (
    verification_status <> 'rejected'
    AND EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id
        AND q.is_archived = false
        AND (q.workflow->>'status') = 'published'
    )
  );
