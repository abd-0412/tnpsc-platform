import { createHash } from 'node:crypto';

export function normalizeQuestionRecord(
  raw: any,
  commonMapping?: Record<string, string>,
  mappingStrategy?: string,
  availableExamIds?: string[]
): any {
  if (!raw || typeof raw !== 'object') return raw;
  const norm = { ...raw };

  // 1. Kind normalization
  const aliases = new Map([
    ['pyq','direct_mcq'], ['direct','direct_mcq'], ['single_choice','direct_mcq'], ['multiple_choice','direct_mcq'],
    ['conceptual','direct_mcq'], ['application','direct_mcq'], ['factual','direct_mcq'],
    ['match','match_the_following'], ['matching','match_the_following'], ['match_4x4','match_the_following'],
    ['statement','statement_analysis'], ['statements','statement_analysis'], ['multi_statement','statement_analysis'],
    ['grammar','grammar_application'], ['grammar_rule','grammar_application'],
    ['grammar_identification','grammar_application'], ['grammar_metrics','grammar_application'],
  ]);
  if (aliases.has(norm.kind)) {
    norm.question_data = {...norm.question_data, original_kind: norm.kind};
    norm.kind = aliases.get(norm.kind);
  }

  // 2. Level normalization
  if (['SSLC','HSC','Degree','standard','easy','medium','hard','knowledge',
    'comprehension','application','analysis','match'].includes(norm.level)) {
    norm.question_data = {...norm.question_data, original_level: norm.level};
    norm.level = 'prelims';
  }

  // 3. Language Status normalization
  if (typeof norm.language_status === 'object' && norm.language_status !== null) {
    if (norm.language_status.ta === 'available' && norm.language_status.en === 'available') {
      norm.language_status = 'bilingual';
    } else if (norm.language_status.ta === 'available') {
      norm.language_status = 'tamil_only';
    } else {
      norm.language_status = 'english_only';
    }
  }

  // 4. Texts normalization
  if (norm.texts) {
    norm.texts = { ...norm.texts };

    // Tamil Content
    if (norm.texts.ta) {
      norm.texts.ta = { ...norm.texts.ta };
      if (!norm.texts.ta.question && Array.isArray(norm.texts.ta.blocks) && norm.texts.ta.blocks[0]?.content) {
        norm.texts.ta.question = norm.texts.ta.blocks[0].content;
      }
      if (norm.texts.ta.options && !Array.isArray(norm.texts.ta.options) && typeof norm.texts.ta.options === 'object') {
        norm.texts.ta.options = Object.entries(norm.texts.ta.options).map(([key, val]) => ({
          id: key,
          text: String(val || ''),
        }));
      }
      if (!norm.texts.ta.explanation) norm.texts.ta.explanation = '';
    }

    // English Content
    if (norm.texts.en) {
      let enQuestion = norm.texts.en.question;
      if (!enQuestion && Array.isArray(norm.texts.en.blocks) && norm.texts.en.blocks[0]?.content) {
        enQuestion = norm.texts.en.blocks[0].content;
      }

      if (enQuestion && enQuestion.trim()) {
        norm.texts.en = { ...norm.texts.en, question: enQuestion };
        if (norm.texts.en.options && !Array.isArray(norm.texts.en.options) && typeof norm.texts.en.options === 'object') {
          norm.texts.en.options = Object.entries(norm.texts.en.options)
            .filter(([_, val]) => val !== null && val !== undefined)
            .map(([key, val]) => ({
              id: key,
              text: String(val || ''),
            }));
        }
        if (!norm.texts.en.explanation) norm.texts.en.explanation = '';
      } else {
        delete norm.texts.en;
      }
    }
  }

  for (const lang of [norm.texts?.ta, norm.texts?.en]) {
    if (Array.isArray(lang?.options) && lang.options.every((o: unknown) => typeof o === 'string')) {
      lang.options = lang.options.map((text: string, index: number) => ({
        id: String.fromCharCode(65 + index), text,
      }));
    }
  }

  // 5. Answer normalization
  if (norm.answer) {
    norm.answer = { ...norm.answer };
    if (norm.answer.correct_key && !norm.answer.correct_option_id) {
      norm.answer.correct_option_id = norm.answer.correct_key;
    }
  }

  // 6. Exam Mappings normalization
  if (Array.isArray(norm.exam_mappings)) {
    norm.exam_mappings = norm.exam_mappings.map((m: any) => {
      if (typeof m === 'string') {
        return { exam_id: m, is_relevant: true };
      }
      return m;
    });
  } else if (!norm.exam_mappings) {
    norm.exam_mappings = [];
  }

  // 7. Syllabus normalization
  norm.syllabus = { ...(norm.syllabus || {}) };
  if (norm.syllabus.class && !norm.syllabus.class_id) {
    norm.syllabus.class_id = `std-${norm.syllabus.class}th`;
  }
  if (norm.syllabus.term && !norm.syllabus.term_id) {
    norm.syllabus.term_id = `std-${norm.syllabus.class || '6'}th-term-${norm.syllabus.term}`;
  }
  if (!norm.syllabus.subject_id) {
    norm.syllabus.subject_id = commonMapping?.subject_id || 'general_tamil';
  }

  // Map 6th Term 1 Units & Lessons accurately
  if (norm.id) {
    const match6t1 = norm.id.match(/^6th-t1-u(\d)-(\d+)$/);
    if (match6t1) {
      const uNum = parseInt(match6t1[1], 10);
      const qNum = parseInt(match6t1[2], 10);
      if (uNum === 1) {
        norm.syllabus.unit_id = 'std-6-t1-i1';
        if (qNum <= 18) norm.syllabus.lesson_id = 'std-6-t1-i1-l1';
        else if (qNum <= 44) norm.syllabus.lesson_id = 'std-6-t1-i1-l2';
        else if (qNum <= 60) norm.syllabus.lesson_id = 'std-6-t1-i1-l3';
        else norm.syllabus.lesson_id = 'std-6-t1-i1-l4';
      } else if (uNum === 2) {
        norm.syllabus.unit_id = 'std-6-t1-i2';
        if (qNum <= 12) norm.syllabus.lesson_id = 'std-6-t1-i2-l1';
        else if (qNum <= 40) norm.syllabus.lesson_id = 'std-6-t1-i2-l2';
        else if (qNum <= 54) norm.syllabus.lesson_id = 'std-6-t1-i2-l3';
        else if (qNum <= 68) norm.syllabus.lesson_id = 'std-6-t1-i2-l4';
        else norm.syllabus.lesson_id = 'std-6-t1-i2-l5';
      } else if (uNum === 3) {
        norm.syllabus.unit_id = 'std-6-t1-i3';
        if (qNum <= 12) norm.syllabus.lesson_id = 'std-6-t1-i3-l1';
        else if (qNum <= 26) norm.syllabus.lesson_id = 'std-6-t1-i3-l2';
        else if (qNum <= 48) norm.syllabus.lesson_id = 'std-6-t1-i3-l3';
        else if (qNum <= 64) norm.syllabus.lesson_id = 'std-6-t1-i3-l4';
        else norm.syllabus.lesson_id = 'std-6-t1-i3-l5';
      }
    } else if (norm.id.startsWith('6th-t1-') && norm.id.includes('pyq') && !norm.syllabus.unit_id && !norm.syllabus.lesson_id) {
      norm.syllabus.unit_id = 'pyq_bridging';
      norm.syllabus.lesson_id = 'std-6th-term-1-pyq';
    }
  }

  // Short-code aliases mapping
  if (norm.syllabus.unit_id === 'u1') norm.syllabus.unit_id = 'std-6-t1-i1';
  if (norm.syllabus.unit_id === 'u2') norm.syllabus.unit_id = 'std-6-t1-i2';
  if (norm.syllabus.unit_id === 'u3') norm.syllabus.unit_id = 'std-6-t1-i3';

  // Apply Common Syllabus Mapping & Broad Scope Logic
  if (commonMapping && Object.keys(commonMapping).length > 0) {
    const isOverride = mappingStrategy === 'override_with_common';
    const isFillMissing = mappingStrategy === 'fill_missing_with_common';

    // 1. Examination Scope: All Groups vs Selected
    if (commonMapping.exam_id) {
      if (commonMapping.exam_id === 'all_groups') {
        if (isOverride || !norm.exam_mappings || norm.exam_mappings.length === 0) {
          norm.syllabus.exam_scope = 'all_groups';
          norm.exam_mappings = (availableExamIds && availableExamIds.length > 0
            ? availableExamIds
            : ['group_4', 'group_2', 'group_2a', 'group_1']
          ).map((id) => ({
            exam_id: id,
            is_relevant: true,
          }));
        }
      } else {
        if (isOverride || !norm.exam_mappings || norm.exam_mappings.length === 0) {
          norm.syllabus.exam_scope = 'selected';
          norm.exam_mappings = [{ exam_id: commonMapping.exam_id, is_relevant: true }];
        }
      }
    }

    // 2. Class & Subject
    if (isOverride || !norm.syllabus.class_id) {
      if (commonMapping.class_id) norm.syllabus.class_id = commonMapping.class_id;
    }
    if (isOverride || !norm.syllabus.subject_id) {
      if (commonMapping.subject_id) norm.syllabus.subject_id = commonMapping.subject_id;
    }

    // 3. Broad Term / Iyal / Lesson Scope Mapping
    const isAllTerms = commonMapping.term_id === 'all' || commonMapping.term_scope === 'all';
    const isAllIyals = commonMapping.unit_id === 'all' || commonMapping.unit_scope === 'all';
    const isAllLessons = commonMapping.lesson_id === 'all' || commonMapping.lesson_scope === 'all';

    if (isAllTerms) {
      // Entire Class & Subject across ALL terms
      if (isOverride || (!norm.syllabus.term_id && !norm.syllabus.unit_id && !norm.syllabus.lesson_id)) {
        norm.syllabus.term_scope = 'all';
        norm.syllabus.term_id = null;
        norm.syllabus.unit_scope = 'all';
        norm.syllabus.unit_id = null;
        norm.syllabus.lesson_scope = 'all';
        norm.syllabus.lesson_id = null;
      }
    } else if (isAllIyals) {
      // Entire Term across ALL Iyals
      if (isOverride || (!norm.syllabus.unit_id && !norm.syllabus.lesson_id)) {
        norm.syllabus.term_scope = 'specific';
        if (commonMapping.term_id && commonMapping.term_id !== 'all') {
          norm.syllabus.term_id = commonMapping.term_id;
        }
        norm.syllabus.unit_scope = 'all';
        norm.syllabus.unit_id = null;
        norm.syllabus.lesson_scope = 'all';
        norm.syllabus.lesson_id = null;
      }
    } else if (isAllLessons) {
      // Entire Iyal across ALL lessons
      if (isOverride || !norm.syllabus.lesson_id) {
        norm.syllabus.term_scope = 'specific';
        if (commonMapping.term_id && commonMapping.term_id !== 'all') {
          norm.syllabus.term_id = commonMapping.term_id;
        }
        norm.syllabus.unit_scope = 'specific';
        if (commonMapping.unit_id && commonMapping.unit_id !== 'all') {
          norm.syllabus.unit_id = commonMapping.unit_id;
        }
        norm.syllabus.lesson_scope = 'all';
        norm.syllabus.lesson_id = null;
      }
    } else {
      // Specific Lesson or individual hierarchy
      if (isOverride || !norm.syllabus.term_id) {
        if (commonMapping.term_id && commonMapping.term_id !== 'all') {
          norm.syllabus.term_id = commonMapping.term_id;
        }
      }
      if (isOverride || !norm.syllabus.unit_id) {
        if (commonMapping.unit_id && commonMapping.unit_id !== 'all') {
          norm.syllabus.unit_id = commonMapping.unit_id;
        }
      }
      if (isOverride || !norm.syllabus.lesson_id) {
        if (commonMapping.lesson_id && commonMapping.lesson_id !== 'all') {
          norm.syllabus.lesson_id = commonMapping.lesson_id;
        }
      }
      norm.syllabus.term_scope = norm.syllabus.term_id ? 'specific' : 'all';
      norm.syllabus.unit_scope = norm.syllabus.unit_id ? 'specific' : 'all';
      norm.syllabus.lesson_scope = norm.syllabus.lesson_id ? 'specific' : 'all';
    }
  }

  // Ensure exam_mappings fallback if none was set
  if (!norm.exam_mappings || norm.exam_mappings.length === 0) {
    norm.exam_mappings = [{ exam_id: 'group_4', is_relevant: true }];
  }

  // 8. Media normalization
  if (norm.media && !Array.isArray(norm.media)) {
    norm.media = norm.media.items || [];
  }

  // 9. Previous Year normalization
  if (norm.previous_year && typeof norm.previous_year === 'object') {
    if (norm.previous_year.is_previous_year !== undefined && norm.previous_year.is_pyq === undefined) {
      norm.previous_year = {
        is_pyq: !!norm.previous_year.is_previous_year,
        exam_name: norm.previous_year.exam_name || undefined,
        year: norm.previous_year.year || undefined,
        session: norm.previous_year.session || undefined,
        question_number: norm.previous_year.question_number || undefined,
      };
    }
  }

  // 10. Version normalization
  if (norm.version && typeof norm.version === 'object') {
    norm.version = norm.version.current || 1;
  }

  // 11. Source normalization
  if (norm.source && typeof norm.source === 'object') {
    norm.source = {
      ...norm.source,
      book: norm.source.book || norm.source.book_name || undefined,
      standard: norm.source.standard || (norm.source.class ? String(norm.source.class) : undefined),
      term: norm.source.term ? String(norm.source.term) : undefined,
      chapter: norm.source.chapter || undefined,
      page_number: norm.source.page ? String(norm.source.page) : norm.source.page_number,
      edition: norm.source.edition || undefined,
    };
  }

  return norm;
}




export function importId(raw: {id?: unknown; texts?: unknown}) {
  if (raw.id != null && typeof raw.id !== 'string') throw new Error('Expected a text ID');
  const id = raw.id?.trim();
  if (id) return id;
  const fingerprint = createHash('sha256').update(JSON.stringify(raw.texts ?? {})).digest('hex');
  return 'TNPSC-IMP-' + fingerprint.slice(0, 32);
}

export function integrityErrors(record: {
  level?: string;
  texts: {ta: Language; en?: Language};
  answer: {correct_option_id?: string; correct_key?: string; match_pairs?: Record<string,string>; ordered_sequence?: string[]; numeric_target?: number};
}) {
  const errors: string[] = [];
  if (record.level && !['prelims','mains','foundation'].includes(record.level)) errors.push('Unsupported exam level');
  const { correct_option_id: key, correct_key: alternate } = record.answer;
  if (!key && !Object.keys(record.answer.match_pairs ?? {}).length &&
      !record.answer.ordered_sequence?.length && record.answer.numeric_target == null)
    errors.push('Missing answer');
  if (key && alternate && key !== alternate) errors.push('Conflicting answer keys');
  const ta = record.texts.ta;
  for (const lang of [ta, record.texts.en]) {
    if (!lang) continue;
    if (!lang.question.trim()) errors.push('Empty question');
    const options = lang.options ?? [];
    const ids = new Set(options.map(o => o.id));
    if (key && (!ids.has(key) || ids.size < 2)) errors.push('Answer must match an available option');
    if (ids.size !== options.length || options.some(o => !o.id.trim() || !o.text.trim()))
      errors.push('Duplicate option IDs or empty options');
    if (lang !== ta && (ids.size !== (ta.options?.length ?? 0) || ta.options?.some(o => !ids.has(o.id))))
      errors.push('English and Tamil option IDs differ');
  }
  return errors;
}

type Language = {question: string; options?: {id: string; text: string}[]};
