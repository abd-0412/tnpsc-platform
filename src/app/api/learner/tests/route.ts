import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  resolveSyllabusAncestry,
  buildSyllabusDiscoveryFilter,
  resolveMappedQuestionIds,
  isOfficialGeneralTamilNode,
  isOfficialGSOrAptitudeNode,
} from '@/lib/syllabus-discovery';
import { fetchQuestionsByIds } from '@/lib/question-fetcher';
import { normalizeOptionId } from '@/lib/option-utils';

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

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role === 'admin') {
      return NextResponse.json(
        { error: 'Admins cannot access learner test listings. Please use the Admin Test Management portal.' },
        { status: 403 }
      );
    }

    // Fetch published test templates
    const searchParams = request.nextUrl.searchParams;
    const examFilter = searchParams.get('exam');

    let query = supabase
      .from('test_templates')
      .select(`
        id,
        title_en,
        title_ta,
        category,
        exam_id,
        exam_scope,
        exam_ids,
        duration_minutes,
        total_marks,
        negative_marking_rate,
        question_count,
        is_published,
        created_at,
        rules,
        exams (
          id,
          title_en,
          title_ta
        )
      `)
      .eq('is_published', true)
      .order('created_at', { ascending: false });

    if (examFilter && examFilter !== 'all') {
      query = query.or(`exam_scope.eq.all_groups,exam_ids.cs.{${examFilter}},exam_id.eq.${examFilter}`);
    }

    const { data: templates, error: tError } = await query;

    if (tError) {
      return NextResponse.json({ error: tError.message }, { status: 500 });
    }

    // Fetch learner's attempts for these templates
    const { data: attempts, error: aError } = await supabase
      .from('test_attempts')
      .select('id, test_template_id, status, score, accuracy_percentage, started_at, completed_at')
      .eq('user_id', user.id);

    if (aError) {
      return NextResponse.json({ error: aError.message }, { status: 500 });
    }

    // Group attempts by test_template_id
    const attemptsMap = new Map<string, any[]>();
    attempts?.forEach((att) => {
      if (att.test_template_id) {
        if (!attemptsMap.has(att.test_template_id)) {
          attemptsMap.set(att.test_template_id, []);
        }
        attemptsMap.get(att.test_template_id)!.push(att);
      }
    });

    const testsWithUserProgress = templates?.map((tmpl) => {
      const userAttempts = attemptsMap.get(tmpl.id) || [];
      const inProgress = userAttempts.find((a) => a.status === 'in_progress');
      const completed = userAttempts.filter((a) => a.status === 'completed');
      const bestScore = completed.reduce((max, a) => Math.max(max, Number(a.score) || 0), 0);

      return {
        ...tmpl,
        user_status: inProgress ? 'in_progress' : completed.length > 0 ? 'completed' : 'not_attempted',
        active_attempt_id: inProgress ? inProgress.id : null,
        attempt_count: completed.length,
        best_score: bestScore,
      };
    });

    return NextResponse.json({ tests: testsWithUserProgress || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role === 'admin') {
      return NextResponse.json(
        { error: 'Admins cannot access learner test listings. Please use the Admin Test Management portal.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { test_template_id, dynamic_mode, syllabus_node_id, blueprint_mode, title_ta, title_en, duration_minutes } = body;

    const shuffleArray = <T,>(arr: T[]): T[] => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    let targetQuestions: any[] = [];
    let examId: string | null = null;
    let testTitleEn = title_en;
    let testTitleTa = title_ta;
    let testDuration = duration_minutes || 60;
    let totalMarks = 0;

    if (test_template_id) {
      // Starting from a defined Test Template
      const { data: template, error: tmplError } = await supabase
        .from('test_templates')
        .select('*')
        .eq('id', test_template_id)
        .eq('is_published', true)
        .single();

      if (tmplError || !template) {
        return NextResponse.json({ error: 'Test template not found' }, { status: 404 });
      }

      examId = template.exam_id;
      testTitleEn = template.title_en;
      testTitleTa = template.title_ta;
      testDuration = template.duration_minutes;
      totalMarks = Number(template.total_marks);

      if (template.question_ids && template.question_ids.length > 0) {
        targetQuestions = (await fetchQuestionsByIds(supabase, template.question_ids)).filter(q => q.workflow?.status === 'published' && !q.is_archived && !q.deleted_at);
        if (targetQuestions.length !== template.question_ids.length) return NextResponse.json({error:'This test contains unavailable questions. Ask an admin to update the template.'}, {status:409});
      }
    } else if (dynamic_mode && syllabus_node_id) {
      // Dynamic test from Syllabus (Lesson, Iyal, Term, or Standard)
      // Search questions mapped to this syllabus node or subnodes
      const { data: node } = await supabase
        .from('syllabus_nodes')
        .select('*')
        .eq('id', syllabus_node_id)
        .single();

      testTitleTa = title_ta || `${node?.title_ta || 'பாடத்திட்டம்'} - மாதிரித் தேர்வு`;
      testTitleEn = title_en || `${node?.title_en || 'Syllabus'} - Practice Test`;

      const officialTrack =
        isOfficialGeneralTamilNode(syllabus_node_id) || isOfficialGSOrAptitudeNode(syllabus_node_id);
      const provisional = body?.provisional === true;
      if (!examId && typeof body?.exam_id === 'string') examId = body.exam_id;
      const ancestry = await resolveSyllabusAncestry(supabase, syllabus_node_id);
      const mappedIds = await resolveMappedQuestionIds(supabase, ancestry, examId, {
        mode: officialTrack ? (provisional ? 'provisional' : 'confirmed') : 'all',
      });

      const deduped = new Map<string, any>();

      if (!officialTrack) {
        const orFilter = buildSyllabusDiscoveryFilter(ancestry);
        const { data: qData, error: qErr } = await supabase
          .from('questions')
          .select('*')
          .eq('is_archived', false)
          .is('deleted_at', null)
          .eq('workflow->>status', 'published')
          .or(orFilter)
          .order('id', { ascending: true })
          .limit(500);

        if (qErr) {
          return NextResponse.json({ error: qErr.message }, { status: 500 });
        }
        for (const q of qData || []) deduped.set(q.id, q);
      }

      if (mappedIds.length > 0) {
        const mappedRows = await fetchQuestionsByIds(supabase, mappedIds.slice(0, 500));
        for (const q of mappedRows) {
          if (q && q.is_archived === false && !q.deleted_at && q.workflow?.status === 'published') {
            deduped.set(q.id, q);
          }
        }
      }

      targetQuestions = Array.from(deduped.values());

      // Hierarchical Fallback only for non-official (textbook) nodes
      if (!officialTrack && targetQuestions.length === 0 && ancestry.unitId) {
        const { data: unitQ } = await supabase
          .from('questions')
          .select('*')
          .eq('is_archived', false)
          .is('deleted_at', null)
          .eq('workflow->>status', 'published')
          .eq('syllabus->>unit_id', ancestry.unitId)
          .order('id', { ascending: true })
          .limit(100);
        if (unitQ && unitQ.length > 0) {
          targetQuestions = unitQ;
        }
      }

      if (!officialTrack && targetQuestions.length === 0 && ancestry.termId) {
        const { data: termQ } = await supabase
          .from('questions')
          .select('*')
          .eq('is_archived', false)
          .is('deleted_at', null)
          .eq('workflow->>status', 'published')
          .eq('syllabus->>term_id', ancestry.termId)
          .order('id', { ascending: true })
          .limit(100);
        if (termQ && termQ.length > 0) {
          targetQuestions = termQ;
        }
      }

      if (!officialTrack && targetQuestions.length === 0 && ancestry.classId) {
        const { data: classQ } = await supabase
          .from('questions')
          .select('*')
          .eq('is_archived', false)
          .is('deleted_at', null)
          .eq('workflow->>status', 'published')
          .eq('syllabus->>class_id', ancestry.classId)
          .order('id', { ascending: true })
          .limit(100);
        if (classQ && classQ.length > 0) {
          targetQuestions = classQ;
        }
      }

      if (targetQuestions.length > 85) {
        const cap = syllabus_node_id.startsWith('exam-gs') || syllabus_node_id.startsWith('ss-') ? 75 : 100;
        targetQuestions = shuffleArray(targetQuestions).slice(0, cap);
      }

      testDuration = Math.max(15, Math.ceil(targetQuestions.length * 1.5));
      totalMarks = targetQuestions.length * 1.5;
    } else if (blueprint_mode === 'group_4_full') {
      // Exact TNPSC Group 4 Blueprint: 100 General Tamil + 75 General Studies + 25 Aptitude
      examId = 'group_4';
      testTitleTa = 'TNPSC குரூப் 4 மாதிரித் தேர்வு (100 தமிழ் + 75 GS + 25 கணிதம்)';
      testTitleEn = 'TNPSC Group 4 Blueprint Mock (100 Tamil + 75 GS + 25 Aptitude)';

      // Query each actual subject independently rather than sampling the first 1,500
      // arbitrary questions, which can silently omit whole exam sections.
      const gsSubjects = ['general_science', 'geography', 'history_indian_national_movement', 'indian_polity', 'indian_economy_tn_development', 'tn_history_culture_movements', 'tn_history_culture_socio_political_movements'];
      const getPool = (subjects: string[]) => supabase.from('questions')
        .select('*').eq('is_archived', false).is('deleted_at', null)
        .eq('workflow->>status', 'published').in('syllabus->>subject_id', subjects)
        .order('id').limit(500);
      const pools = await Promise.all([
        getPool(['general_tamil']),
        getPool(gsSubjects),
        getPool(['aptitude_mental_ability']),
      ]);
      const poolError = pools.find(p => p.error)?.error;
      if (poolError) return NextResponse.json({error: 'Unable to load the full mock question pool.'}, {status: 500});
      const eligible = pools.map(p => (p.data || []).filter(q => ['A','B','C','D'].includes(normalizeOptionId(q.answer?.correct_option_id || q.answer?.correct_key || ''))));
      const [tamilBucket, gsBucket, aptitudeBucket] = eligible;
      if (tamilBucket.length < 100 || gsBucket.length < 75 || aptitudeBucket.length < 25) {
        return NextResponse.json({
          error: 'Full Group 4 mock is not ready: a published question pool is missing or too small. Use syllabus-wise tests meanwhile.',
          available: {tamil: tamilBucket.length, gs: gsBucket.length, aptitude: aptitudeBucket.length},
          required: {tamil: 100, gs: 75, aptitude: 25}
        }, {status: 409});
      }
      targetQuestions = [...shuffleArray(tamilBucket).slice(0,100), ...shuffleArray(gsBucket).slice(0,75), ...shuffleArray(aptitudeBucket).slice(0,25)];
      testDuration = 180;
      totalMarks = targetQuestions.length * 1.5;
    }

    if (targetQuestions.length === 0) {
      return NextResponse.json(
        { error: 'No questions available for this test yet. Please add or import questions first.' },
        { status: 400 }
      );
    }

    // Create the test_attempts entry
    const { data: attempt, error: attemptError } = await supabase
      .from('test_attempts')
      .insert({
        user_id: user.id,
        test_template_id: test_template_id || null,
        exam_id: examId,
        title_en: testTitleEn,
        title_ta: testTitleTa,
        status: 'in_progress',
        total_time_seconds: 0,
        score: 0.0,
        accuracy_percentage: 0.0,
        total_questions: targetQuestions.length,
        correct_count: 0,
        wrong_count: 0,
        unanswered_count: targetQuestions.length,
      })
      .select()
      .single();

    if (attemptError || !attempt) {
      return NextResponse.json({ error: attemptError?.message || 'Failed to start test' }, { status: 500 });
    }

    // Create test_attempt_items with immutable snapshots
    const attemptItems = targetQuestions.map((q, index) => ({
      attempt_id: attempt.id,
      user_id: user.id,
      question_id: q.id,
      question_order: index + 1,
      question_snapshot: {
        id: q.id,
        kind: q.kind,
        level: q.level,
        difficulty: q.difficulty,
        texts: q.texts,
        question_data: q.question_data,
        answer: q.answer,
        question_settings: q.question_settings,
        syllabus: q.syllabus,
        source: q.source,
        tags: q.tags,
      },
      selected_answer: null,
      is_answered: false,
      is_marked_for_review: false,
      is_correct: null,
      marks_obtained: 0.0,
      time_spent_seconds: 0,
    }));

    // Insert test_attempt_items in batches of 200 to prevent payload overflow
    const BATCH_SIZE = 200;
    for (let i = 0; i < attemptItems.length; i += BATCH_SIZE) {
      const chunk = attemptItems.slice(i, i + BATCH_SIZE);
      const { error: itemsError } = await supabase
        .from('test_attempt_items')
        .insert(chunk);

      if (itemsError) {
        console.error('Error inserting attempt items batch:', itemsError);
        return NextResponse.json({ error: itemsError.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      success: true,
      attempt_id: attempt.id,
      duration_minutes: testDuration,
      total_questions: targetQuestions.length,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

