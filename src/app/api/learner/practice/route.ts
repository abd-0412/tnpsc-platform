import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  resolveSyllabusAncestry,
  buildSyllabusDiscoveryFilter,
  resolveMappedQuestionIds,
  isOfficialGeneralTamilNode,
  isOfficialGSOrAptitudeNode,
} from '@/lib/syllabus-discovery';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Role verification: Admins should not use learner practice
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'learner' || !profile.is_active) {
      return NextResponse.json(
        { error: 'An active learner account is required.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const subject = searchParams.get('subject') || 'all';
    const classStd = searchParams.get('class') || 'all';
    const difficulty = searchParams.get('difficulty') || 'all';
    const kind = searchParams.get('kind') || 'all';
    const nodeId = searchParams.get('nodeId') || '';
    const examId = searchParams.get('examId') || 'all';
    const provisional = searchParams.get('provisional') === 'true';
    const pyqOnly = searchParams.get('pyqOnly') === 'true';
    const smartMode = searchParams.get('smartMode') || 'all'; // 'all' | 'unseen' | 'wrong'
    const limitParam = searchParams.get('limit');
    let limit = nodeId ? 200 : 50;
    if (limitParam && limitParam !== 'all') {
      const parsed = parseInt(limitParam, 10);
      if (!isNaN(parsed) && parsed > 0) {
        limit = Math.min(250, parsed);
      }
    } else if (limitParam === 'all') {
      limit = nodeId ? 250 : 100;
    }

    const officialTamil = isOfficialGeneralTamilNode(nodeId);
    const officialTrack = officialTamil || isOfficialGSOrAptitudeNode(nodeId);
    const ancestry = nodeId ? await resolveSyllabusAncestry(supabase, nodeId) : null;
    const mappedIds = ancestry
      ? await resolveMappedQuestionIds(supabase, ancestry, examId, {
          mode: officialTrack ? (provisional ? 'provisional' : 'confirmed') : 'all',
        })
      : [];

    function applyBaseFilters(query: any) {
      if (pyqOnly) query = query.or('previous_year->>is_pyq.eq.true,previous_year->>is_previous_year.eq.true');
      if (subject !== 'all') query = query.eq('syllabus->>subject_id', subject);
      if (classStd !== 'all') query = query.eq('syllabus->>class', classStd);
      if (difficulty !== 'all') query = query.eq('difficulty', difficulty);
      if (kind !== 'all') query = query.eq('kind', kind);
      if (smartMode === 'unseen') query = query.eq('unseen', true);
      if (smartMode === 'wrong') query = query.eq('unresolved', true);
      return query;
    }

    async function loadPool(unitId?: string) {
      const selectCols = 'id, kind, level, difficulty, syllabus, texts, answer, question_data, source, previous_year, tags, is_in_vault, shuffle_key';
      if (unitId) {
        const query = applyBaseFilters(
          supabase.from('practice_pool').select(selectCols).eq('syllabus->>unit_id', unitId)
        );
        const { data, error } = await query.order('shuffle_key').limit(limit);
        if (error) throw error;
        return data || [];
      }

      if (!ancestry) {
        const query = applyBaseFilters(supabase.from('practice_pool').select(selectCols));
        const { data, error } = await query.order('shuffle_key').limit(limit);
        if (error) throw error;
        return data || [];
      }

      // Official syllabus nodes strictly use mappedIds (reviewed or provisional high-confidence)
      // and NEVER fall back to legacy syllabus->>subject_id or unitId widening.
      const byId = new Map<string, any>();

      if (!officialTrack) {
        const legacyQuery = applyBaseFilters(
          supabase.from('practice_pool').select(selectCols).or(buildSyllabusDiscoveryFilter(ancestry))
        );
        const { data: legacyData, error: legacyErr } = await legacyQuery.order('shuffle_key').limit(limit);
        if (legacyErr) throw legacyErr;
        for (const row of legacyData || []) byId.set(row.id, row);
      }

      if (mappedIds.length > 0) {
        const CHUNK = 100;
        for (let i = 0; i < mappedIds.length; i += CHUNK) {
          const chunk = mappedIds.slice(i, i + CHUNK);
          const mappedQuery = applyBaseFilters(
            supabase.from('practice_pool').select(selectCols).in('id', chunk)
          );
          const { data: mappedData, error: mappedErr } = await mappedQuery;
          if (mappedErr) throw mappedErr;
          for (const row of mappedData || []) byId.set(row.id, row);
        }
      }

      return Array.from(byId.values())
        .sort((a, b) => String(a.shuffle_key || '').localeCompare(String(b.shuffle_key || '')))
        .slice(0, limit);
    }

    let questions = await loadPool();
    // Never widen an exhausted unseen session or an official syllabus track to unrelated lessons.
    if (!questions.length && !officialTrack && ancestry?.unitId && smartMode === 'all') {
      questions = await loadPool(ancestry.unitId);
    }

    return NextResponse.json({
      questions,
      total: questions.length,
      filters: {
        subject,
        class: classStd,
        difficulty,
        nodeId,
        smartMode,
      },
    });
  } catch (err) {
    console.error('Practice selection failed', err);
    return NextResponse.json({ error: 'Unable to load practice questions.' }, { status: 500 });
  }
}


export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {data: {user}} = await supabase.auth.getUser();
  if (!user) return NextResponse.json({error: 'Unauthorized'}, {status: 401});
  const {data: profile} = await supabase.from('profiles').select('role, is_active').eq('id', user.id).single();
  if (profile?.role !== 'learner' || !profile.is_active) {
    return NextResponse.json({error: 'An active learner account is required.'}, {status: 403});
  }
  const body = await request.json().catch(() => null);
  if (typeof body?.questionId !== 'string' || !body.questionId.trim()) {
    return NextResponse.json({error: 'Question ID required'}, {status: 400});
  }
  const {error} = await supabase.from('practice_seen')
    .upsert({user_id: user.id, question_id: body.questionId}, {ignoreDuplicates: true});
  if (error) return NextResponse.json({error: 'Practice history not saved'}, {status: 500});
  return NextResponse.json({success: true});
}
