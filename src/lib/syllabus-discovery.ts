import { SupabaseClient } from '@supabase/supabase-js';

export interface NodeAncestry {
  targetNodeId: string;
  targetLevel: 'class' | 'subject' | 'term' | 'unit' | 'lesson' | 'chapter' | 'topic' | 'unknown';
  lessonId?: string | null;
  unitId?: string | null;
  termId?: string | null;
  classId?: string | null;
}

// Fast in-memory server cache for syllabus_nodes hierarchy (5 minutes TTL)
// Eliminates 3 sequential DB round-trips per practice/test API call.
interface CachedNode {
  id: string;
  level: string;
  parent_id: string | null;
}

let syllabusNodeCache: Map<string, CachedNode> | null = null;
let syllabusCacheTimestamp = 0;
const SYLLABUS_CACHE_TTL_MS = 5 * 60 * 1000;

async function getSyllabusNodeMap(supabase: SupabaseClient): Promise<Map<string, CachedNode>> {
  const now = Date.now();
  if (syllabusNodeCache && now - syllabusCacheTimestamp < SYLLABUS_CACHE_TTL_MS) {
    return syllabusNodeCache;
  }

  const { data } = await supabase
    .from('syllabus_nodes')
    .select('id, level, parent_id')
    .eq('is_active', true);

  const map = new Map<string, CachedNode>();
  if (data) {
    for (const row of data) {
      map.set(row.id, row);
    }
    syllabusNodeCache = map;
    syllabusCacheTimestamp = now;
  }
  return map;
}

/**
 * Resolves the hierarchical ancestry of any syllabus node by climbing parent_id relationships.
 */
export async function resolveSyllabusAncestry(
  supabase: SupabaseClient,
  nodeId: string
): Promise<NodeAncestry> {
  const ancestry: NodeAncestry = {
    targetNodeId: nodeId,
    targetLevel: 'unknown',
  };

  if (!nodeId) return ancestry;

  try {
    const nodeMap = await getSyllabusNodeMap(supabase);
    const node = nodeMap.get(nodeId);

    if (!node) {
      // Fallback for short-codes or pattern matches (e.g. std-6-t1-i1-l1)
      ancestry.targetLevel = 'lesson';
      ancestry.lessonId = nodeId;
      return ancestry;
    }

    ancestry.targetLevel = node.level as any;

    if (node.level === 'lesson') {
      ancestry.lessonId = node.id;
      const parentUnit = node.parent_id ? nodeMap.get(node.parent_id) : undefined;
      if (parentUnit) {
        ancestry.unitId = parentUnit.id;
        const parentTerm = parentUnit.parent_id ? nodeMap.get(parentUnit.parent_id) : undefined;
        if (parentTerm) {
          ancestry.termId = parentTerm.id;
          if (parentTerm.parent_id) {
            ancestry.classId = parentTerm.parent_id;
          }
        }
      }
    } else if (node.level === 'unit') {
      ancestry.unitId = node.id;
      const parentTerm = node.parent_id ? nodeMap.get(node.parent_id) : undefined;
      if (parentTerm) {
        ancestry.termId = parentTerm.id;
        if (parentTerm.parent_id) {
          ancestry.classId = parentTerm.parent_id;
        }
      }
    } else if (node.level === 'term') {
      ancestry.termId = node.id;
      if (node.parent_id) {
        ancestry.classId = node.parent_id;
      }
    } else if (node.level === 'class') {
      ancestry.classId = node.id;
    }
  } catch (err) {
    console.error('Error resolving syllabus ancestry for:', nodeId, err);
  }

  return ancestry;
}

/**
 * Builds an OR clause for Supabase queries to discover questions mapped directly
 * or via broad scope (all_lessons, all_iyals, all_terms).
 */
export function buildSyllabusDiscoveryFilter(ancestry: NodeAncestry): string {
  const clauses: string[] = [];
  const { targetNodeId, lessonId, unitId, termId, classId } = ancestry;

  // 1. Direct match on any standard syllabus ID slot
  clauses.push(`syllabus->>lesson_id.eq.${targetNodeId}`);
  clauses.push(`syllabus->>unit_id.eq.${targetNodeId}`);
  clauses.push(`syllabus->>term_id.eq.${targetNodeId}`);
  clauses.push(`syllabus->>class_id.eq.${targetNodeId}`);

  // 2. If target is a lesson:
  if (unitId) {
    // A. Questions in this unit with broad lesson scope
    clauses.push(`and(syllabus->>unit_id.eq.${unitId},syllabus->>lesson_scope.eq.all)`);

    // B. Match by lesson number variations in raw JSONs (e.g., std-9-i1-l3 -> lesson-03, lesson-3, ta-l3, l3)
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

  // 3. If target is a unit or lesson: include questions with unit_scope='all' in the same term
  if (termId) {
    clauses.push(`and(syllabus->>term_id.eq.${termId},syllabus->>unit_scope.eq.all)`);
  }

  // 4. If target is a term, unit, or lesson: include questions with term_scope='all' in the same class
  if (classId) {
    clauses.push(`and(syllabus->>class_id.eq.${classId},syllabus->>term_scope.eq.all)`);
  }

  return clauses.join(',');
}

