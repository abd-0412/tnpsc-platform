import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { resolveSyllabusAncestry, buildSyllabusDiscoveryFilter } from '@/lib/syllabus-discovery';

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

    const ancestry = nodeId ? await resolveSyllabusAncestry(supabase, nodeId) : null;
    async function loadPool(unitId?: string) {
      let query = supabase.from('practice_pool')
        .select('id, kind, level, difficulty, syllabus, texts, answer, question_data, source, previous_year, tags, is_in_vault');
      if (pyqOnly) query = query.or('previous_year->>is_pyq.eq.true,previous_year->>is_previous_year.eq.true');
      if (subject !== 'all') query = query.eq('syllabus->>subject_id', subject);
      if (classStd !== 'all') query = query.eq('syllabus->>class', classStd);
      if (difficulty !== 'all') query = query.eq('difficulty', difficulty);
      if (kind !== 'all') query = query.eq('kind', kind);
      if (unitId) query = query.eq('syllabus->>unit_id', unitId);
      else if (ancestry) query = query.or(buildSyllabusDiscoveryFilter(ancestry));
      if (smartMode === 'unseen') query = query.eq('unseen', true);
      if (smartMode === 'wrong') query = query.eq('unresolved', true);
      const {data, error} = await query.order('shuffle_key').limit(limit);
      if (error) throw error;
      return data;
    }

    let questions = await loadPool();
    // Never widen an exhausted unseen session to unrelated lessons.
    if (!questions.length && ancestry?.unitId && smartMode === 'all') {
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
