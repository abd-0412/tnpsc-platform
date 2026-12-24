import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { normalizeOptionId } from '@/lib/option-utils';

export const dynamic = 'force-dynamic';
function boundedSeconds(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(86400, Math.floor(value))) : 0;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Fetch the attempt
    const { data: attempt, error: aError } = await supabase
      .from('test_attempts')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (aError || !attempt) {
      return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    }

    // Fetch attempt items ordered by question_order
    const { data: items, error: iError } = await supabase
      .from('test_attempt_items')
      .select('*')
      .eq('attempt_id', id)
      .eq('user_id', user.id)
      .order('question_order', { ascending: true });

    if (iError) {
      return NextResponse.json({ error: iError.message }, { status: 500 });
    }

    // Fetch test template duration if applicable
    let durationMinutes = 60;
    if (attempt.test_template_id) {
      const { data: template } = await supabase
        .from('test_templates')
        .select('duration_minutes')
        .eq('id', attempt.test_template_id)
        .single();
      if (template?.duration_minutes) {
        durationMinutes = template.duration_minutes;
      }
    } else if (attempt.exam_id === 'group_4' && attempt.total_questions === 200 && attempt.title_en === 'TNPSC Group 4 Blueprint Mock (100 Tamil + 75 GS + 25 Aptitude)') {
      durationMinutes = 180;
    } else {
      durationMinutes = Math.max(15, Math.ceil((attempt.total_questions || 20) * 1.5));
    }

    // Anti-cheat protection: If test is still in progress, redact correct answers from the snapshot payload
    const isCompleted = attempt.status === 'completed';
    const sanitizedItems = items?.map((item) => {
      const snapshot = item.question_snapshot;
      if (!isCompleted) {
        const safeTexts = {
          ta: {
            question: snapshot.texts?.ta?.question,
            options: snapshot.texts?.ta?.options,
          },
          en: snapshot.texts?.en ? {
            question: snapshot.texts.en.question,
            options: snapshot.texts.en.options,
          } : undefined,
        };

        return {
          ...item,
          question_snapshot: {
            id: snapshot.id,
            kind: snapshot.kind,
            difficulty: snapshot.difficulty,
            texts: safeTexts,
            question_data: snapshot.question_data,
            source: snapshot.source,
            syllabus: snapshot.syllabus,
            tags: snapshot.tags,
            question_settings: { marks: snapshot.question_settings?.marks ?? 1.5 },
          },
        };
      }
      return item;
    });

    return NextResponse.json({
      attempt: {
        ...attempt,
        duration_minutes: durationMinutes,
      },
      items: sanitizedItems || [],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// Auto-save a question's response in real-time
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { question_id, selected_answer, is_answered, is_marked_for_review, time_spent_seconds, elapsed_seconds } = body;

    const { data: attempt } = await supabase.from('test_attempts').select('id,status,total_time_seconds').eq('id', id).eq('user_id', user.id).single();
    if (!attempt) return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    if (attempt.status !== 'in_progress') return NextResponse.json({ error: 'Attempt is closed' }, { status: 409 });
    if (selected_answer !== null && !['A','B','C','D','E'].includes(selected_answer?.option_id)) {
      return NextResponse.json({ error: 'Invalid response' }, { status: 400 });
    }
    if (!question_id) {
      return NextResponse.json({ error: 'question_id is required' }, { status: 400 });
    }

    const normalizedSelectedAnswer = selected_answer
      ? {
          ...selected_answer,
          option_id: normalizeOptionId(selected_answer.option_id),
        }
      : null;

    // Update the item
    const { data: updatedItem, error: itemError } = await supabase
      .from('test_attempt_items')
      .update({
        selected_answer: normalizedSelectedAnswer,
        is_answered: !!normalizedSelectedAnswer,
        is_marked_for_review: is_marked_for_review ?? false,
        time_spent_seconds: boundedSeconds(time_spent_seconds),
        updated_at: new Date().toISOString(),
      })
      .eq('attempt_id', id)
      .eq('question_id', question_id)
      .eq('user_id', user.id)
      .select('id').single();

    if (itemError || !updatedItem) {
      return NextResponse.json({ error: itemError?.message || 'Question not found in attempt' }, { status: 500 });
    }

    // Update total elapsed time on the attempt
    if (elapsed_seconds !== undefined) {
      const { error: timerError } = await supabase
        .from('test_attempts')
        .update({
          total_time_seconds: Math.max(boundedSeconds(elapsed_seconds), boundedSeconds(attempt.total_time_seconds)),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('user_id', user.id).eq('status', 'in_progress');
      if (timerError) return NextResponse.json({ error: timerError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// Complete & Submit Examination
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const totalTimeSeconds = boundedSeconds(body.total_time_seconds);

    const itemTimesMap: Record<string, number> = {};
    if (Array.isArray(body.items)) {
      body.items.forEach((it: any) => {
        if (it.question_id && typeof it.time_spent_seconds === 'number') {
          itemTimesMap[it.question_id] = boundedSeconds(it.time_spent_seconds);
        }
      });
    }

    // Fetch the attempt and all its attempt items
    const { data: attempt } = await supabase
      .from('test_attempts')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (!attempt) {
      return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    }

    if (attempt.status === 'completed') return NextResponse.json({ success: true, attempt });
    if (attempt.status !== 'in_progress') return NextResponse.json({ error: 'Attempt is closed' }, { status: 409 });

    const { data: items, error: itemsError } = await supabase
      .from('test_attempt_items')
      .select('*')
      .eq('attempt_id', id)
      .eq('user_id', user.id);
    if (itemsError) return NextResponse.json({ error: itemsError.message }, { status: 500 });

    if (!items || items.length === 0) {
      return NextResponse.json({ error: 'No items in this attempt' }, { status: 400 });
    }

    // A final response snapshot avoids grading stale autosaves. Existing clients may still submit the saved rows.
    if (body.responses !== undefined) {
      if (!Array.isArray(body.responses) || body.responses.length !== items.length) {
        return NextResponse.json({ error: 'Incomplete response snapshot' }, { status: 400 });
      }
      const responseMap = new Map<string, any>();
      const validIds = new Set(items.map(item => item.question_id));
      for (const response of body.responses) {
        if (!response || !validIds.has(response.question_id) || responseMap.has(response.question_id) ||
            (response.selected_answer !== null && !['A','B','C','D','E'].includes(response.selected_answer?.option_id)) ||
            typeof response.is_marked_for_review !== 'boolean') {
          return NextResponse.json({ error: 'Invalid response snapshot' }, { status: 400 });
        }
        responseMap.set(response.question_id, response);
      }
      for (const item of items) {
        const response = responseMap.get(item.question_id);
        item.selected_answer = response.selected_answer ? { option_id: response.selected_answer.option_id } : null;
        item.is_answered = !!item.selected_answer;
        item.is_marked_for_review = response.is_marked_for_review;
        itemTimesMap[item.question_id] = boundedSeconds(response.time_spent_seconds);
      }
    }

    if (items.some(item => !['A', 'B', 'C', 'D'].includes(normalizeOptionId(item.question_snapshot?.answer?.correct_option_id || item.question_snapshot?.answer?.correct_key)))) {
      return NextResponse.json({ error: 'A question has an invalid answer key. Ask an admin to review this test.' }, { status: 409 });
    }

    let correctCount = 0;
    let wrongCount = 0;
    let unansweredCount = 0;
    let totalScore = 0;
    const mistakeInserts: any[] = [];

    // Evaluate each item using its question_snapshot
    const itemUpdates = items.map((item) => {
      const snapshot = item.question_snapshot;
      const correctOptionId = snapshot.answer?.correct_option_id || snapshot.answer?.correct_key;
      const marksPerQ = Number(snapshot.question_settings?.marks ?? 1.5);
      const negMarksPerQ = Number(snapshot.question_settings?.negative_marks ?? 0.0);

      let isCorrect: boolean | null = null;
      let marksObtained = 0.0;
      const timeSpent = itemTimesMap[item.question_id] ?? item.time_spent_seconds ?? 0;

      if (!item.is_answered || !item.selected_answer) {
        unansweredCount++;
        isCorrect = null;
        marksObtained = 0.0;
      } else {
        const userChoice = normalizeOptionId(item.selected_answer?.option_id || item.selected_answer);
        const correctChoice = normalizeOptionId(correctOptionId);

        if (userChoice === 'E') {
          unansweredCount++;
          // TNPSC Option E: Answer Not Known (0 marks, 0 penalty, captured for study)
          isCorrect = null;
          marksObtained = 0.0;
          mistakeInserts.push({
            user_id: user.id,
            question_id: item.question_id,
            source_attempt_id: id,
            reason: 'unanswered',
            repetition_level: 0,
            next_review_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
            incorrect_count: 1,
            is_resolved: false,
          });
        } else if (userChoice === correctChoice) {
          isCorrect = true;
          correctCount++;
          marksObtained = marksPerQ;
        } else {
          isCorrect = false;
          wrongCount++;
          marksObtained = -negMarksPerQ;

          // Push to Mistake Vault
          mistakeInserts.push({
            user_id: user.id,
            question_id: item.question_id,
            source_attempt_id: id,
            reason: 'wrong_answer',
            repetition_level: 0,
            next_review_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
            incorrect_count: 1,
            is_resolved: false,
          });
        }
      }

      totalScore += marksObtained;

      return {
        id: item.id,
        selected_answer: item.selected_answer,
        is_answered: item.is_answered,
        is_marked_for_review: item.is_marked_for_review ?? false,
        is_correct: isCorrect,
        marks_obtained: marksObtained,
        time_spent_seconds: timeSpent,
      };
    });

    // Bounded concurrent updates avoid one serial network round trip per question.
    // Finalize only when all writes succeeded; fully transactional grading requires an RPC.
    const WRITE_BATCH_SIZE = 8;
    for (let i = 0; i < itemUpdates.length; i += WRITE_BATCH_SIZE) {
      const results = await Promise.all(itemUpdates.slice(i, i + WRITE_BATCH_SIZE).map(u =>
        supabase.from('test_attempt_items').update({
          selected_answer: u.selected_answer,
          is_answered: u.is_answered,
          is_marked_for_review: u.is_marked_for_review,
          is_correct: u.is_correct,
          marks_obtained: u.marks_obtained,
          time_spent_seconds: u.time_spent_seconds,
          updated_at: new Date().toISOString(),
        }).eq('id', u.id).eq('user_id', user.id)
      ));
      const failed = results.find(r => r.error);
      if (failed?.error) return NextResponse.json({error: failed.error.message}, {status:500});
    }

    // Each attempt has distinct questions; upsert vault rows in bounded batches.
    for (let i = 0; i < mistakeInserts.length; i += WRITE_BATCH_SIZE) {
      const {error} = await supabase.from('mistake_vault')
        .upsert(mistakeInserts.slice(i, i + WRITE_BATCH_SIZE), {onConflict:'user_id,question_id'});
      if (error) return NextResponse.json({error:error.message}, {status:500});
    }

    const totalQuestions = items.length;
    const accuracy = totalQuestions > 0 ? (correctCount / totalQuestions) * 100 : 0;
    const finalScore = Math.max(0, totalScore);

    // Finalize test_attempts record
    const { data: updatedAttempt, error: finalizeError } = await supabase
      .from('test_attempts')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        total_time_seconds: Math.max(totalTimeSeconds, boundedSeconds(attempt.total_time_seconds)),
        score: finalScore,
        accuracy_percentage: parseFloat(accuracy.toFixed(2)),
        correct_count: correctCount,
        wrong_count: wrongCount,
        unanswered_count: unansweredCount,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('user_id', user.id)
      .eq('status', 'in_progress')
      .select()
      .single();

    if (finalizeError) {
      return NextResponse.json({ error: finalizeError.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      attempt: updatedAttempt,
      summary: {
        score: finalScore,
        accuracy: parseFloat(accuracy.toFixed(2)),
        correctCount,
        wrongCount,
        unansweredCount,
        totalQuestions,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

