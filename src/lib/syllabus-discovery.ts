import { SupabaseClient } from '@supabase/supabase-js';

export interface NodeAncestry {
  targetNodeId: string;
  targetLevel: 'class' | 'subject' | 'term' | 'unit' | 'lesson' | 'chapter' | 'topic' | 'unknown';
  lessonId?: string | null;
  unitId?: string | null;
  termId?: string | null;
  classId?: string | null;
  subjectId?: string | null;
  descendantIds: string[];
}

// Fast in-memory server cache for syllabus_nodes hierarchy (5 minutes TTL)
interface CachedNode {
  id: string;
  level: string;
  parent_id: string | null;
}

let syllabusNodeCache: Map<string, CachedNode> | null = null;
let syllabusChildrenCache: Map<string, string[]> | null = null;
let syllabusCacheTimestamp = 0;
const SYLLABUS_CACHE_TTL_MS = 5 * 60 * 1000;

async function getSyllabusMaps(supabase: SupabaseClient): Promise<{
  nodeMap: Map<string, CachedNode>;
  childrenMap: Map<string, string[]>;
}> {
  const now = Date.now();
  if (syllabusNodeCache && syllabusChildrenCache && now - syllabusCacheTimestamp < SYLLABUS_CACHE_TTL_MS) {
    return { nodeMap: syllabusNodeCache, childrenMap: syllabusChildrenCache };
  }

  const { data } = await supabase
    .from('syllabus_nodes')
    .select('id, level, parent_id')
    .eq('is_active', true);

  const nodeMap = new Map<string, CachedNode>();
  const childrenMap = new Map<string, string[]>();

  if (data) {
    for (const row of data) {
      nodeMap.set(row.id, row);
      if (row.parent_id) {
        const arr = childrenMap.get(row.parent_id) || [];
        arr.push(row.id);
        childrenMap.set(row.parent_id, arr);
      }
    }
    syllabusNodeCache = nodeMap;
    syllabusChildrenCache = childrenMap;
    syllabusCacheTimestamp = now;
  }
  return { nodeMap, childrenMap };
}

function collectDescendants(rootId: string, childrenMap: Map<string, string[]>): string[] {
  const visited = new Set<string>([rootId]);
  const queue = [rootId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    const kids = childrenMap.get(curr) || [];
    for (const kid of kids) {
      if (!visited.has(kid)) {
        visited.add(kid);
        queue.push(kid);
      }
    }
  }
  return Array.from(visited);
}

/**
 * Resolves hierarchical ancestry and all descendants of any syllabus node.
 */
export async function resolveSyllabusAncestry(
  supabase: SupabaseClient,
  nodeId: string
): Promise<NodeAncestry> {
  const ancestry: NodeAncestry = {
    targetNodeId: nodeId,
    targetLevel: 'unknown',
    descendantIds: nodeId ? [nodeId] : [],
  };

  if (!nodeId) return ancestry;

  try {
    const { nodeMap, childrenMap } = await getSyllabusMaps(supabase);
    const node = nodeMap.get(nodeId);

    if (!node) {
      ancestry.targetLevel = 'lesson';
      ancestry.lessonId = nodeId;
      return ancestry;
    }

    ancestry.targetLevel = node.level as any;
    ancestry.descendantIds = collectDescendants(nodeId, childrenMap);

    // Walk up parent chain to populate slot IDs
    let curr: CachedNode | undefined = node;
    while (curr) {
      if (curr.level === 'lesson' && !ancestry.lessonId) ancestry.lessonId = curr.id;
      if (curr.level === 'unit' && !ancestry.unitId) ancestry.unitId = curr.id;
      if (curr.level === 'term' && !ancestry.termId) ancestry.termId = curr.id;
      if (curr.level === 'class' && !ancestry.classId) ancestry.classId = curr.id;
      if (curr.level === 'subject' && !ancestry.subjectId) ancestry.subjectId = curr.id;
      curr = curr.parent_id ? nodeMap.get(curr.parent_id) : undefined;
    }
  } catch (err) {
    console.error('Error resolving syllabus ancestry for:', nodeId, err);
  }

  return ancestry;
}

export function isOfficialGeneralTamilNode(nodeId: string): boolean {
  if (!nodeId) return false;
  return nodeId === 'exam-tamil-100' || nodeId.startsWith('exam-ta-') || nodeId.startsWith('ta-u');
}

export function isOfficialGSOrAptitudeNode(nodeId: string): boolean {
  if (!nodeId) return false;
  return (
    nodeId === 'exam-gs' ||
    nodeId === 'exam-aptitude' ||
    nodeId.startsWith('exam-gs-') ||
    nodeId.startsWith('exam-apt-') ||
    nodeId.startsWith('gs-u') ||
    nodeId.startsWith('apt-u')
  );
}

// Maps TNPSC/Samacheer syllabus node IDs to question `syllabus->>subject_id` values
// Note: exam-tamil-100 is intentionally NOT mapped here so legacy subject_id='general_tamil'
// cannot bypass official-track mapping eligibility (reviewed / provisional).
const NODE_TO_SUBJECT_IDS: Record<string, string[]> = {
  'exam-gs': ['indian_polity', 'history', 'geography', 'economics', 'general_science', 'ethics', 'tn_history', 'general_studies'],
  'ss-samacheer': ['indian_polity', 'history', 'geography', 'economics', 'ethics'],
  'exam-gs-u4-polity': ['indian_polity'],
  'ss-polity': ['indian_polity'],
  'sub-polity': ['indian_polity'],
  'exam-gs-u1-science': ['general_science'],
  'exam-gs-u2-geography': ['geography'],
  'ss-geography': ['geography'],
  'exam-gs-u3-history': ['history'],
  'ss-history': ['history'],
  'exam-gs-u5-economy': ['economics'],
  'ss-economics': ['economics'],
  'exam-gs-u6-tn-culture': ['tn_history', 'ethics'],
  'ss-ethics': ['ethics'],
  'exam-aptitude': ['aptitude'],
  'sub-aptitude': ['aptitude'],
};

// Maps 11th & 12th Tamil lesson node IDs to the slugged `lesson_id`s stored in `questions.syllabus`
const TAMIL_11_12_LESSON_SLUG_MAP: Record<string, string[]> = {
  'std-11-i1-l1': ['poem_yugathin_paadal'],
  'std-11-i1-l2': ['prose_speech_and_poem'],
  'std-11-i1-l3': ['poem_nannool_paayiram', 'supplementary_aaraam_thinai'],
  'std-11-i1-l4': ['revision_unit_1'],
  'std-11-i1-l5': ['grammar_first_last_letters'],
  'std-11-i2-l1': ['prose_iyarkai_velanmai'],
  'std-11-i2-l2': ['poem_aingurunooru', 'poem_aethilik_kuruvigal'],
  'std-11-i2-l3': ['poem_thirumalai_murugan_pallu'],
  'std-11-i2-l4': ['supplementary_yanai_doctor'],
  'std-11-i2-l5': ['grammar_punarchi_vithigal'],
  'std-11-i2-l6': ['revision_unit_2'],
  'std-11-i3-l1': ['prose_malai_idappeyargal'],
  'std-11-i3-l2': ['poem_kaavadichindu'],
  'std-11-i3-l3': ['poem_kurunthogai_purananooru'],
  'std-11-i3-l4': ['supplementary_vaadivaasal'],
  'std-11-i3-l5': ['grammar_pagupatham', 'thirukkural_iyal3', 'unit_consolidation_pyq'],
  'std-11-i4-l1': ['prose_thamizhaga_kalvi_varalaaru'],
  'std-11-i4-l2': ['poem_pillaikkoodam_natrinai'],
  'std-11-i4-l3': ['poem_tholkappiya_paayiram'],
  'std-11-i4-l4': ['supplementary_ithazhaalar_bharathi'],
  'std-11-i4-l5': ['grammar_padaippaakka_uthigal'],
  'std-11-i4-l6': ['unit_consolidation_pyq'],
  'std-11-i5-l1': ['prose_anandarangar_naatkurippu'],
  'std-11-i5-l2': ['poem_seerapuraanam'],
  'std-11-i5-l3': ['poetry_agananuru'],
  'std-11-i5-l4': ['supplementary_bimbam'],
  'std-11-i5-l5': ['grammar_paa_vagaigal', 'thirukkural_and_pyq'],
  'std-11-i6-l1': ['prose_thanjai_periyakovil'],
  'std-11-i6-l2': ['poetry_thiruchazhal'],
  'std-11-i6-l3': ['poetry_athmanam_and_kutralam'],
  'std-11-i6-l4': ['supplementary_isaitthamizhar'],
  'std-11-i6-l5': ['grammar_vallinam_sandhi'],
  'std-11-i6-l6': ['glossary_and_pyq'],
  'std-11-i7-l1': ['prose_thozhar_jeeva'],
  'std-11-i7-l2': ['poetry_puratchikkavi'],
  'std-11-i7-l3': ['poetry_pathitrupathu'],
  'std-11-i7-l4': ['supplementary_natakakkalai'],
  'std-11-i7-l5': ['grammar_aakkappeyarkal'],
  'std-11-i7-l6': ['thirukkural_unit7', 'pyq_unit7', 'glossary_unit7'],
  'std-11-i8-l1': ['prose_tagore_letters'],
  'std-11-i8-l2': ['poetry_manonmaniyam'],
  'std-11-i8-l3': ['poetry_inkulab', 'poetry_muthukumar'],
  'std-11-i8-l4': ['supplementary_narthaki_nataraj'],
  'std-11-i8-l5': ['grammar_proofreading_symbols'],
  'std-11-i8-l6': ['thirukkural_unit8', 'pyq_unit8', 'glossary_unit8'],
  'std-12-i1-l1': ['thanner_ilaatha_tamil'],
  'std-12-i1-l2': ['tamil_nadai_azhagiyal'],
  'std-12-i1-l3': ['ilanthamizhe'],
  'std-12-i1-l4': ['thambi_nellaiyapparukku'],
  'std-12-i1-l5': ['tamizhaai_ezhuthuvom', 'mozhi_thiran', 'tnpsc_pyq_integration'],
  'std-12-i2-l1': ['perumazhaikaalam'],
  'std-12-i2-l2': ['piragoru_naal_kodai'],
  'std-12-i2-l3': ['nedunalvaadai'],
  'std-12-i2-l4': ['mudhal_kal'],
  'std-12-i2-l5': ['naalvagai_poruthangal'],
  'std-12-i2-l6': ['mozhi_thiran_u2', 'tnpsc_pyq_u2'],
  'std-12-i3-l1': ['thamizhar_kudumba_murai'],
  'std-12-i3-l2': ['virundhinar_illam'],
  'std-12-i3-l3': ['kambaramayanam_u3'],
  'std-12-i3-l4': ['urimaithaagam'],
  'std-12-i3-l5': ['porul_mayakkam', 'thirukkural_u3', 'tnpsc_pyq_u3'],
  'std-12-i4-l1': ['pandaiya_kaalathu_pallikkoodangal'],
  'std-12-i4-l2': ['idaiyeedu_purananuru'],
  'std-12-i4-l3': ['idhil_vetri_pera'],
  'std-12-i4-l4': ['pathukaapaai_oru_payanam'],
  'std-12-i4-l5': ['paa_iyatra_pazhagalam'],
  'std-12-i4-l6': ['unit4_exercises'],
  'std-12-i4-l7': ['u4_pyq_integration'],
  'std-12-i5-l1': ['madarasapattinam'],
  'std-12-i5-l2': ['deivamani_maalai'],
  'std-12-i5-l3': ['thevaaram_mayilai', 'aganaanooru_ammuvanar'],
  'std-12-i5-l4': ['thalaikkulam'],
  'std-12-i5-l5': ['padimam'],
  'std-12-i5-l6': ['unit5_exercises', 'u5_pyq_integration'],
  'std-12-i6-l1': ['thiraimozhi'],
  'std-12-i6-l2': ['nakulan_kavithaigal'],
  'std-12-i6-l3': ['silappathikaram_arangetru'],
  'std-12-i6-l4': ['nadigar_thilagam'],
  'std-12-i6-l5': ['meyppaattiyal'],
  'std-12-i6-l6': ['thirukkural_part2', 'u6_pyq_integration', 'unit6_exercises'],
  'std-12-i7-l1': ['ilakkiyaththil_melaanmai'],
  'std-12-i7-l2': ['purananooru_pisiranthaiyar', 'theyilai_thotta_paattu'],
  'std-12-i7-l3': ['athisaya_malar', 'sangkakala_kalvettu'],
  'std-12-i7-l4': ['thonmam_grammar'],
  'std-12-i7-l5': ['mozhippayirchi_iyal7', 'tnpsc_model_iyal7'],
  'std-12-i8-l1': ['mayilai_seeni_venkatasamy'],
  'std-12-i8-l2': ['ratchanya_yathirigam', 'sirubanaatruppadai'],
  'std-12-i8-l3': ['kodai_mazhai', 'mugam_sukanthi'],
  'std-12-i8-l4': ['kuriyeedu_grammar'],
  'std-12-i8-l5': ['mozhippayirchi_iyal8', 'tnpsc_model_iyal8'],
};

/**
 * Builds an OR clause for Supabase queries to discover questions mapped directly,
 * via descendant nodes (topics/chapters/lessons/units), or via broad scope.
 */
export function buildSyllabusDiscoveryFilter(ancestry: NodeAncestry): string {
  const clauses: string[] = [];
  const { targetNodeId, unitId, termId, classId, descendantIds } = ancestry;

  const ids = descendantIds.length > 0 ? descendantIds : [targetNodeId];

  if (ids.length === 1) {
    clauses.push(`syllabus->>topic_id.eq.${targetNodeId}`);
    clauses.push(`syllabus->>lesson_id.eq.${targetNodeId}`);
    clauses.push(`syllabus->>unit_id.eq.${targetNodeId}`);
    clauses.push(`syllabus->>term_id.eq.${targetNodeId}`);
    clauses.push(`syllabus->>class_id.eq.${targetNodeId}`);
  } else {
    const idList = `(${ids.join(',')})`;
    clauses.push(`syllabus->>topic_id.in.${idList}`);
    clauses.push(`syllabus->>lesson_id.in.${idList}`);
    clauses.push(`syllabus->>unit_id.in.${idList}`);
    clauses.push(`syllabus->>term_id.in.${idList}`);
    clauses.push(`syllabus->>class_id.in.${idList}`);
  }

  // Subject-level or TNPSC GS Unit-level mapping
  const mappedSubjects = NODE_TO_SUBJECT_IDS[targetNodeId];
  if (mappedSubjects && mappedSubjects.length > 0) {
    if (mappedSubjects.length === 1) {
      clauses.push(`syllabus->>subject_id.eq.${mappedSubjects[0]}`);
    } else {
      clauses.push(`syllabus->>subject_id.in.(${mappedSubjects.join(',')})`);
    }
  }

  // Broad lesson scope & raw lesson number variations
  if (unitId) {
    clauses.push(`and(syllabus->>unit_id.eq.${unitId},syllabus->>lesson_scope.eq.all)`);

    const mappedSlugs = TAMIL_11_12_LESSON_SLUG_MAP[targetNodeId];
    if (mappedSlugs && mappedSlugs.length > 0) {
      if (mappedSlugs.length === 1) {
        clauses.push(`and(syllabus->>unit_id.eq.${unitId},syllabus->>lesson_id.eq.${mappedSlugs[0]})`);
      } else {
        clauses.push(`and(syllabus->>unit_id.eq.${unitId},syllabus->>lesson_id.in.(${mappedSlugs.join(',')}))`);
      }
    }

    const match = targetNodeId.match(/-l(\d+)$/i);
    if (match) {
      const num = match[1];
      const padNum = num.padStart(2, '0');
      clauses.push(`and(syllabus->>unit_id.eq.${unitId},syllabus->>lesson_id.ilike.%lesson-${padNum}%)`);
      clauses.push(`and(syllabus->>unit_id.eq.${unitId},syllabus->>lesson_id.ilike.%lesson-${num}-%)`);
      clauses.push(`and(syllabus->>unit_id.eq.${unitId},syllabus->>lesson_id.ilike.%ta-l${num}-%)`);
      clauses.push(`and(syllabus->>unit_id.eq.${unitId},syllabus->>lesson_id.ilike.%-u%-l${num})`);
      clauses.push(`and(syllabus->>unit_id.eq.${unitId},syllabus->>lesson_id.eq.l${num})`);
    }
  }

  if (termId) {
    clauses.push(`and(syllabus->>term_id.eq.${termId},syllabus->>unit_scope.eq.all)`);
  }

  if (classId) {
    clauses.push(`and(syllabus->>class_id.eq.${classId},syllabus->>term_scope.eq.all)`);
  }

  return clauses.join(',');
}

export type MappingEligibilityMode = 'confirmed' | 'provisional' | 'all';

/**
 * Resolves question IDs mapped via the dual-track `question_syllabus_mappings` table
 * for a syllabus node and all its descendants, enforcing mapping eligibility mode:
 * - 'confirmed': ONLY manually reviewed (`verification_status = 'reviewed'`)
 * - 'provisional': `reviewed` OR (`auto_proposed` AND `confidence = 'high'`)
 * - 'all': all non-rejected mappings (for textbook/legacy tracks)
 */
export async function resolveMappedQuestionIds(
  supabase: SupabaseClient,
  ancestry: NodeAncestry,
  examId?: string | null,
  options?: { mode?: MappingEligibilityMode }
): Promise<string[]> {
  const ids = ancestry.descendantIds.length > 0 ? ancestry.descendantIds : [ancestry.targetNodeId];
  if (ids.length === 0) return [];

  const mode: MappingEligibilityMode = options?.mode || 'all';
  const CHUNK_SIZE = 80;
  const collected = new Set<string>();

  for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
    const chunk = ids.slice(i, i + CHUNK_SIZE);
    let query = supabase
      .from('question_syllabus_mappings')
      .select('question_id')
      .in('syllabus_node_id', chunk);

    if (mode === 'confirmed') {
      query = query.eq('verification_status', 'reviewed');
    } else if (mode === 'provisional') {
      query = query.or(
        'verification_status.eq.reviewed,and(verification_status.eq.auto_proposed,confidence.eq.high)'
      );
    } else {
      query = query.neq('verification_status', 'rejected');
    }

    if (examId && examId !== 'all') {
      query = query.contains('exam_ids', [examId]);
    }

    const { data, error } = await query;
    if (error) {
      console.warn('question_syllabus_mappings lookup skipped:', error.message);
      return [];
    }
    if (data) {
      for (const row of data) {
        if (row.question_id) collected.add(row.question_id);
      }
    }
  }

  return Array.from(collected);
}
