import gsMaster from '../data/general_studies_syllabus_master.json' with { type: 'json' };

export type GSExamProfile = 'sslc_group4' | 'degree_group1_2_2a' | 'combined_all_groups';

export interface GSBatchOption {
  id: string;
  text: string;
}

export interface GSBatchInputItem {
  id: string;
  kind?: string;
  difficulty: 'easy' | 'medium' | 'hard';
  exam_profile?: GSExamProfile;
  exam_mappings?: string[];
  syllabus: {
    subject_id: string;
    unit_id: string;
    topic_id: string;
  };
  texts: {
    ta: { question: string; options: string[] | GSBatchOption[]; explanation: string };
    en: { question: string; options: string[] | GSBatchOption[]; explanation: string };
  };
  correct_index?: number; // 0..3 when options are plain strings
  answer?: { correct_option_id?: string; correct_key?: string };
  source: {
    book_name?: string;
    local_book?: string;
    page_number?: string | number;
    reference?: string;
    origin_type?: string;
  };
  previous_year?: { is_previous_year?: boolean; pyq_verification_status?: string };
  tags?: string[];
}

const KEYS = ['A', 'B', 'C', 'D'] as const;

// Build lookup of valid official GS & Aptitude topics from master taxonomy
const TOPIC_META = new Map<string, { unitId: string; exams: string[] }>();
for (const u of gsMaster.part_a_general_studies.units) {
  for (const t of u.topics) {
    TOPIC_META.set(t.id, { unitId: u.id, exams: t.applicable_exams });
  }
}
for (const u of gsMaster.part_b_aptitude.units) {
  for (const t of u.topics) {
    TOPIC_META.set(t.id, { unitId: u.id, exams: gsMaster.part_b_aptitude.applicable_exams });
  }
}

export function normalizeStem(text: string): string {
  return String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toStringOptions(opts: string[] | GSBatchOption[]): string[] {
  return opts.map((o) => (typeof o === 'string' ? o.trim() : String(o?.text || '').trim()));
}

export function validateGSBatchItem(item: GSBatchInputItem): string[] {
  const errors: string[] = [];

  if (!item.id || !item.id.trim()) errors.push('Missing question id');
  if (!['easy', 'medium', 'hard'].includes(item.difficulty)) errors.push('Invalid difficulty');

  const meta = TOPIC_META.get(item.syllabus?.topic_id);
  if (!meta) {
    errors.push(`Unknown official GS/Aptitude topic_id: ${item.syllabus?.topic_id}`);
  } else if (meta.unitId !== item.syllabus?.unit_id) {
    errors.push(`Topic ${item.syllabus.topic_id} does not belong to unit ${item.syllabus.unit_id}`);
  }

  // Exam profile check: Group IV SSLC must not receive Group I-only topics
  const exams = item.exam_mappings || meta?.exams || [];
  if (item.exam_profile === 'sslc_group4' && meta && !meta.exams.includes('group_4')) {
    errors.push(`Topic ${item.syllabus.topic_id} is not applicable to Group IV SSLC`);
  }
  if (exams.length === 0) errors.push('Empty exam_mappings');

  const taQ = item.texts?.ta?.question?.trim();
  const enQ = item.texts?.en?.question?.trim();
  const taExp = item.texts?.ta?.explanation?.trim();
  const enExp = item.texts?.en?.explanation?.trim();
  if (!taQ || !enQ) errors.push('Missing bilingual question stem (ta/en)');
  if (!taExp || !enExp) errors.push('Missing bilingual explanation (ta/en)');

  const taOpts = toStringOptions(item.texts?.ta?.options || []);
  const enOpts = toStringOptions(item.texts?.en?.options || []);
  if (taOpts.length !== 4 || enOpts.length !== 4) errors.push('Must provide exactly 4 Tamil and 4 English options');
  if (taOpts.some((s) => !s) || enOpts.some((s) => !s)) errors.push('Empty option text found');
  if (new Set(taOpts.map((s) => s.toLowerCase())).size !== 4) errors.push('Duplicate Tamil options');
  if (new Set(enOpts.map((s) => s.toLowerCase())).size !== 4) errors.push('Duplicate English options');

  // Source evidence check
  const hasBookPage = Boolean((item.source?.book_name || item.source?.local_book) && item.source?.page_number);
  const hasRefOrOrigin = Boolean(item.source?.reference && item.source?.origin_type);
  if (!hasBookPage && !hasRefOrOrigin) {
    errors.push('Missing textbook page citation (book_name + page_number) or explicit origin_type + reference');
  }

  // Never allow unverified PYQ flags
  if (item.previous_year?.is_previous_year && item.previous_year?.pyq_verification_status !== 'verified') {
    errors.push('Cannot mark is_previous_year=true without verified official key status');
  }

  return errors;
}

export function normalizeAndBalanceGSBatch(
  items: GSBatchInputItem[],
  options: { seed?: number; existingStems?: Set<string> } = {}
) {
  const seed = options.seed ?? 20261222;
  const existingStems = options.existingStems ?? new Set<string>();
  const batchStems = new Set<string>();

  const validItems: Array<{ item: GSBatchInputItem; correctIdx: number }> = [];
  const rejected: Array<{ id: string; reasons: string[] }> = [];

  for (const item of items) {
    const errs = validateGSBatchItem(item);
    const normTa = normalizeStem(item.texts?.ta?.question || '');
    if (existingStems.has(normTa) || batchStems.has(normTa)) {
      errs.push('Duplicate question stem detected');
    }

    let correctIdx = typeof item.correct_index === 'number' ? item.correct_index : -1;
    if (correctIdx < 0 && item.answer) {
      const k = (item.answer.correct_option_id || item.answer.correct_key || '').toUpperCase();
      correctIdx = KEYS.indexOf(k as any);
    }
    if (correctIdx < 0 || correctIdx > 3) errs.push('Invalid correct answer index/key');

    if (errs.length > 0) {
      rejected.push({ id: item.id || '(no-id)', reasons: errs });
    } else {
      batchStems.add(normTa);
      validItems.push({ item, correctIdx });
    }
  }

  // Build seeded balanced A/B/C/D target positions
  const targets: number[] = [];
  for (let i = 0; i < validItems.length; i++) targets.push(i % 4);
  const rand = mulberry32(seed);
  for (let i = targets.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [targets[i], targets[j]] = [targets[j], targets[i]];
  }

  const normalized = validItems.map(({ item, correctIdx }, i) => {
    const targetIdx = targets[i];
    const taOpts = toStringOptions(item.texts.ta.options);
    const enOpts = toStringOptions(item.texts.en.options);

    const perm = [0, 1, 2, 3];
    [perm[correctIdx], perm[targetIdx]] = [perm[targetIdx], perm[correctIdx]];
    const ansKey = KEYS[targetIdx];
    const meta = TOPIC_META.get(item.syllabus.topic_id)!;

    const exams =
      item.exam_profile === 'sslc_group4'
        ? ['group_4']
        : item.exam_profile === 'degree_group1_2_2a'
          ? meta.exams.filter((e) => e !== 'group_4')
          : item.exam_mappings || meta.exams;

    return {
      id: item.id.trim(),
      schema_version: '1.0.0',
      kind: item.kind || 'direct_mcq',
      level: 'prelims',
      difficulty: item.difficulty,
      exam_mappings: exams,
      syllabus: {
        subject_id: item.syllabus.subject_id,
        unit_id: item.syllabus.unit_id,
        topic_id: item.syllabus.topic_id,
      },
      texts: {
        ta: {
          question: item.texts.ta.question.trim(),
          options: perm.map((src, pos) => ({ id: KEYS[pos], text: taOpts[src] })),
          explanation: item.texts.ta.explanation.trim(),
        },
        en: {
          question: item.texts.en.question.trim(),
          options: perm.map((src, pos) => ({ id: KEYS[pos], text: enOpts[src] })),
          explanation: item.texts.en.explanation.trim(),
        },
      },
      question_data: {},
      answer: { correct_option_id: ansKey, correct_key: ansKey, accepted_keys: [ansKey] },
      question_settings: { marks: 1.5, negative_marks: 0.0 },
      source: item.source,
      previous_year: { is_previous_year: false, is_pyq: false },
      media: [],
      tags: item.tags || ['gs_batch_pipeline'],
      language_status: 'bilingual',
      // Always enforce draft until human review
      workflow: { status: 'draft', verification_status: 'pending' },
      version: 1,
      is_archived: false,
    };
  });

  return { normalized, rejected };
}
