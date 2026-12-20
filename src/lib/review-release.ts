import { createHash } from 'node:crypto';
import { QuestionSchema, type QuestionInput } from './schemas/question';
import { integrityErrors, normalizeQuestionRecord } from './question-import';

export function releaseToken(value: unknown): string {
  // Stable across JSON transport and key ordering.
  const canonical = (v: unknown): unknown => Array.isArray(v) ? v.map(canonical) :
    v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonical(x)])) : v;
  return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}
export function prepareRelease(candidate: any, explanation: unknown): QuestionInput {
  const {record,review,blockers} = candidate ?? {};
  if (!record || !review || !Array.isArray(blockers) || blockers.length ||
      !['manual_answer_review','proposed_key_match','proposed_key_correction'].includes(review.state) ||
      !/^[a-f0-9]{64}$/.test(review.fingerprint ?? '')) throw new Error('Candidate is held or has no supported review.');
  if (typeof explanation !== 'string' || !explanation.trim() || !/[\u0b80-\u0bff]/.test(explanation))
    throw new Error('Confirm or write a Tamil explanation first.');
  const source = record.source;
  if (typeof source?.local_book !== 'string' || !source.local_book.trim() || !Number.isInteger(source.pdf_page) || source.pdf_page < 1 || typeof source.evidence !== 'string' || !source.evidence.trim())
    throw new Error('Textbook and PDF page evidence required.');
  const mapping = record.syllabus;
  if (typeof mapping?.unit_id !== 'string' || !mapping.unit_id.trim()) throw new Error('Unit mapping required.');
  if (mapping.subject_id === 'general_tamil') {
    const match = mapping.unit_id.match(/(?:^unit_|-[iu])(\d+)(?:-|$)/);
    if (!match || Number(match[1]) !== source.textbook_iyal) throw new Error('Textbook iyal and syllabus mapping do not agree.');
  }
  if (!Array.isArray(record.exam_mappings) || !record.exam_mappings.length) throw new Error('Explicit examination mapping required.');
  const normalized = normalizeQuestionRecord(record);
  // Preserve explicit source mapping; do not infer unit/lesson from legacy question ID.
  normalized.syllabus = {...mapping, unit_scope:'specific', lesson_scope:mapping.lesson_id?'specific':'all', term_scope:mapping.term_id?'specific':'all'};
  const ta = normalized.texts?.ta;
  if (!ta) throw new Error('Tamil content required.');
  const parsed = QuestionSchema.safeParse({ ...normalized, texts:{ta:{...ta,explanation:explanation.trim()}}, language_status:'tamil_only',
    previous_year:{is_pyq:false,is_previous_year:false,claim_pending:!!record.previous_year?.claim_pending},
    workflow:{status:'draft',verification_status:'pending'}, schema_version:'1.0.0',version:1,
    is_archived:false, archived_at:null, archived_by:null,archive_reason:null,deleted_at:null,deleted_by:null,deletion_reason:null,
    created_by:undefined,created_at:undefined,updated_at:undefined,
    source:{...source, release_review:{state:review.state, fingerprint:review.fingerprint, original_key:review.original_key, proposed_key:review.proposed_key, rationale:review.rationale}}
  });
  if (!parsed.success) throw new Error(parsed.error.issues.map(i=>`${i.path.join('.')}: ${i.message}`).join('; '));
  const q = parsed.data;
  if (!q.answer.correct_option_id || q.answer.correct_option_id !== review.proposed_key) throw new Error('Answer does not match reviewed key.');
  if (/\bPYQ\b|previous year/i.test(q.texts.ta.question)) throw new Error('Unverified PYQ claim.');
  const issues = integrityErrors(q);
  if (issues.length) throw new Error(issues.join('; '));
  return q;
}
export function existingReleaseBlock(row: any): string | null {
  if (!row) return null;
  if (row.is_archived !== false || row.deleted_at != null) return 'Archived or deleted record; no overwrite allowed.';
  if (!['draft','under_review','under_revision'].includes(row.workflow?.status) || row.workflow?.verification_status === 'verified' || row.workflow?.verification_status === 'rejected')
    return 'Existing protected/published record; no overwrite allowed.';
  if (!row.updated_at) return 'Existing record has no concurrency timestamp.';
  return null;
}
