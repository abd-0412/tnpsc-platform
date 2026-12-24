import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { officialStudyTopics, readiness, weakAreas, weekWindow, type StudyStatus, type StudyItem, type StudyMapping } from '@/lib/study-plan';

export const dynamic = 'force-dynamic';
const noStore = { 'Cache-Control': 'private, no-store' };

export async function GET(request: NextRequest) {
  try {
    const db = await createClient();
    const {data:{user}} = await db.auth.getUser();
    if(!user) return NextResponse.json({error:'Unauthorized'},{status:401,headers:noStore});
    const {data:profile,error:profileError}=await db.from('profiles').select('role,is_active,target_exam_id').eq('id',user.id).single();
    if(profileError || profile?.role!=='learner' || !profile.is_active) return NextResponse.json({error:'Active learner account required'},{status:403,headers:noStore});
    const {data:exams,error:examError}=await db.from('exams').select('id,title_en,title_ta').eq('is_active',true).order('id');
    if(examError) throw examError;
    const requested=request.nextUrl.searchParams.get('examId');
    const allowed=new Set((exams||[]).map(e=>e.id));
    if(requested && !allowed.has(requested)) return NextResponse.json({error:'Unknown or inactive exam'},{status:400,headers:noStore});
    const examId=requested || (allowed.has(profile.target_exam_id)?profile.target_exam_id:allowed.has('group_4')?'group_4':exams?.[0]?.id);
    if(!examId) return NextResponse.json({error:'No active exams available'},{status:404,headers:noStore});
    const [nodeResult,attemptResult,resumeResult,dueResult]=await Promise.all([
      db.from('syllabus_nodes').select('id,parent_id,level,title_en,title_ta,order_index,node_origin,exam_ids').eq('is_active',true).eq('node_origin','official').contains('exam_ids',[examId]).order('order_index').order('id'),
      db.from('test_attempts').select('id,exam_id,title_en,title_ta,total_questions,correct_count,started_at,completed_at').eq('user_id',user.id).eq('exam_id',examId).eq('status','completed').order('completed_at',{ascending:false}).order('id').limit(10),
      db.from('test_attempts').select('id,exam_id,title_en,title_ta,started_at,total_questions,correct_count').eq('user_id',user.id).eq('status','in_progress').order('started_at',{ascending:false}).limit(1),
      db.from('mistake_vault').select('id',{count:'exact',head:true}).eq('user_id',user.id).eq('is_resolved',false).lte('next_review_at',new Date().toISOString())
    ]);
    for (const r of [nodeResult,attemptResult,resumeResult,dueResult]) if(r.error) throw r.error;
    const nodes=nodeResult.data||[];
    const attempts=attemptResult.data||[];
    const rawTopics=officialStudyTopics(nodes,examId,{});
    const progress: Record<string,StudyStatus>={};
    if(rawTopics.length){
      const {data,error}=await db.from('learner_syllabus_progress').select('syllabus_node_id,status').eq('user_id',user.id).in('syllabus_node_id',rawTopics.map(t=>t.id));
      if(error) throw error;
      for(const row of data||[]) progress[row.syllabus_node_id]=row.status;
    }
    const topics=officialStudyTopics(nodes,examId,progress);
    // Bounded recent sample, newest attempts first. Never download stems / options / answer keys.
    const sampleResults=await Promise.all(attempts.slice(0,5).map(a=>db.from('test_attempt_items')
      .select('question_id,is_correct,is_answered,syllabus:question_snapshot->syllabus')
      .eq('user_id',user.id).eq('attempt_id',a.id).eq('is_answered',true).order('question_order').limit(100)));
    const sampleError=sampleResults.some(r=>r.error);
    const items=sampleError?[]:sampleResults.flatMap(r=>(r.data||[]) as unknown as StudyItem[]);
    const questionIds=[...new Set(items.map(i=>i.question_id))];
    const mappings: StudyMapping[]=[];
    let mappingError=false;
    for(let i=0;i<questionIds.length;i+=100){
      const {data,error}=await db.from('question_syllabus_mappings').select('question_id,syllabus_node_id').in('question_id',questionIds.slice(i,i+100)).eq('track','official_exam').eq('verification_status','reviewed').contains('exam_ids',[examId]);
      if(error){mappingError=true;break;} mappings.push(...(data||[]));
    }
    return NextResponse.json({
      accountId:user.id,week:weekWindow(),examId,exams,topics,attempts:attempts.length,
      readiness:readiness(attempts,topics),resume:resumeResult.data?.[0]||null,
      dueCount:dueResult.count||0,weak:sampleError||mappingError?[]:weakAreas(items,mappings,topics,nodes.map(n=>n.id)),
      weakAvailable:!sampleError&&!mappingError,weakSample:questionIds.length,
    },{headers:noStore});
  } catch(error) {
    console.error('Study plan load failed',error);
    return NextResponse.json({error:'Unable to load your study plan. Please retry.'},{status:500,headers:noStore});
  }
}
