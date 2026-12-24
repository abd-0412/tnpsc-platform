export const ADMIN_ACTION_LIMIT = 200;

export function normalizeQuestionIds(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && !!id.trim()).map(id => id.trim()))] : [];
}

/** Fetch at most one extra eligible ID to detect oversized selections, never silently truncate. */
export async function collectMatchingIds(
  fetchPage: (from: number, to: number) => PromiseLike<{data: {id: string}[] | null; error: {message: string} | null}>,
  excluded: unknown,
  limit = ADMIN_ACTION_LIMIT,
  pageSize = 100,
): Promise<string[]> {
  const excludedIds = new Set(normalizeQuestionIds(excluded));
  const ids = new Set<string>();
  for (let offset = 0; ; offset += pageSize) {
    const {data, error} = await fetchPage(offset, offset + pageSize - 1);
    if (error) throw new Error(error.message);
    for (const row of data || []) {
      if (!excludedIds.has(row.id)) ids.add(row.id);
      if (ids.size > limit) return [...ids];
    }
    if (!data || data.length < pageSize) return [...ids];
  }
}

export function searchQuestionFilter(query: string) {
  const escaped = query.trim().slice(0, 160).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const pattern = '"%' + escaped + '%"';
  return ['texts->ta->>question','texts->en->>question','id'].map(field => field + '.ilike.' + pattern).join(',');
}

export type QuestionBankFilters = {tab?: string; q?: string; exam?: string; subject?: string; class?: string; term?: string; unit?: string; lesson?: string; difficulty?: string; kind?: string; status?: string};
export function applyQuestionBankFilters<T>(input: T, filters: QuestionBankFilters): T {
    let query: any = input;
    const {tab, q: search, exam, subject, class: classStd, term, unit, lesson, difficulty, kind, status} = filters;
    // Apply tab constraint
    if (tab === 'archived') {
      query = query.eq('is_archived', true).is('deleted_at', null);
    } else if (tab === 'deleted') {
      query = query.not('deleted_at', 'is', null);
    } else if (tab === 'rejected') {
      query = query.eq('workflow->>status', 'rejected').is('deleted_at', null);
    } else {
      // Default: active questions (eligible non-archived, non-deleted, non-rejected questions)
      query = query.eq('is_archived', false).is('deleted_at', null).neq('workflow->>status', 'rejected');
    }

    // Filters
    if (difficulty) {
      query = query.eq('difficulty', difficulty);
    }
    if (kind) {
      query = query.eq('kind', kind);
    }
    if (status && status !== 'all') {
      if (status === 'under_revision' || status === 'under_review') {
        query = query.or('workflow->>status.eq.under_revision,workflow->>status.eq.under_review');
      } else {
        query = query.eq('workflow->>status', status);
      }
    }
    if (exam) {
      if (exam === 'all_groups') {
        query = query.or('syllabus->>exam_scope.eq.all_groups');
      } else {
        query = query.or(`syllabus->>exam_scope.eq.all_groups,exam_mappings.cs.[{"exam_id":"${exam}"}]`);
      }
    }
    if (subject) {
      const normalizedSubject = subject === 'sub-tamil' ? 'general_tamil' : subject;
      query = query.eq('syllabus->>subject_id', normalizedSubject);
    }
    if (classStd) {
      const cleanStd = classStd.replace(/\D/g, '');
      if (cleanStd) {
        query = query.eq('syllabus->>class', cleanStd);
      } else {
        query = query.eq('syllabus->>class_id', classStd);
      }
    }
    if (term) {
      if (term === 'all') {
        query = query.or('syllabus->>term_scope.eq.all');
      } else {
        query = query.or(`syllabus->>term_id.eq.${term},syllabus->>term_scope.eq.all`);
      }
    }
    if (unit) {
      if (unit === 'all') {
        query = query.or('syllabus->>unit_scope.eq.all');
      } else {
        query = query.or(`syllabus->>unit_id.eq.${unit},syllabus->>unit_scope.eq.all`);
      }
    }
    if (lesson) {
      if (lesson === 'all') {
        query = query.or('syllabus->>lesson_scope.eq.all');
      } else {
        // Support exact lesson_id match (plus slug variations like std-7-t1-i1-l1 -> ta-l1, lesson-01)
        const numMatch = lesson.match(/-l(\d+)$/i);
        if (numMatch && unit) {
          const num = numMatch[1];
          const padNum = num.padStart(2, '0');
          query = query.or(
            `syllabus->>lesson_id.eq.${lesson},and(syllabus->>unit_id.eq.${unit},syllabus->>lesson_id.ilike.%lesson-${padNum}%),and(syllabus->>unit_id.eq.${unit},syllabus->>lesson_id.ilike.%ta-l${num}-%),and(syllabus->>unit_id.eq.${unit},syllabus->>lesson_id.ilike.%-u%-l${num})`
          );
        } else {
          query = query.eq('syllabus->>lesson_id', lesson);
        }
      }
    }

    if (search) query = query.or(searchQuestionFilter(search));
    return query as T;
}
