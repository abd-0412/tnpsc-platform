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

// Maps TNPSC/Samacheer syllabus node IDs to question `syllabus->>subject_id` values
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
