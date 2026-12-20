import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { existingReleaseBlock, prepareRelease, releaseToken } from '@/lib/review-release';
import { logAuditEvent } from '@/lib/audit';

export const dynamic = 'force-dynamic';
const fail = (error:string,status=400)=>NextResponse.json({error},{status});
export async function POST(request: NextRequest) {
  try {
    const db=await createClient();
    const {data:{user}}=await db.auth.getUser();
    if (!user) return fail('Unauthorized',401);
    const {data:profile,error:profileError}=await db.from('profiles').select('role,is_active,full_name').eq('id',user.id).single();
    if (profileError || profile?.role!=='admin' || !profile.is_active) return fail('Active admin required',403);
    const body=await request.json();
    if (!['preview','approve'].includes(body?.mode)) return fail('Invalid mode');
    let q;
    try { q=prepareRelease(body.candidate,body.explanation); } catch(e) { return fail(e instanceof Error?e.message:'Invalid candidate'); }
    const {data:current,error:readError}=await db.from('questions').select('*').eq('id',q.id).maybeSingle();
    if(readError) throw readError;
    const blocked=existingReleaseBlock(current);
    if(blocked) return fail(blocked,409);
    const unit=q.syllabus.unit_id!;
    const ids=[unit,...(q.syllabus.lesson_id?[q.syllabus.lesson_id]:[])];
    const {data:nodes,error:nodeError}=await db.from('syllabus_nodes').select('id,level,parent_id,title_ta,title_en').in('id',ids).eq('is_active',true);
    if(nodeError) throw nodeError;
    if(!nodes.some(n=>n.id===unit&&n.level==='unit') || (q.syllabus.lesson_id && !nodes.some(n=>n.id===q.syllabus.lesson_id&&n.level==='lesson'&&n.parent_id===unit))) return fail('Unit/lesson missing or not in the same active hierarchy.');
    const exams=q.exam_mappings.filter(m=>typeof m==='string'||m.is_relevant).map(m=>typeof m==='string'?m:m.exam_id);
    if(!exams.length) return fail('At least one relevant exam required');
    const {data:active,error:examError}=await db.from('exams').select('id').in('id',exams).eq('is_active',true);
    if(examError) throw examError;
    if(exams.some(id=>!active.some(e=>e.id===id))) return fail('An examination mapping is inactive or missing.');
    const token=releaseToken({q,current,nodes:[...nodes].sort((a,b)=>a.id.localeCompare(b.id)),actor:user.id});
    if(body.mode==='preview') return NextResponse.json({token,question:q,current,nodes,operation:current?'replace unpublished draft':'insert new question'});
    if(body.attest!==true||body.token!==token) return fail('Preview changed or confirmation missing. Preview again.',409);
    const now=new Date().toISOString();
    const history=Array.isArray(current?.workflow?.history)?current.workflow.history:[];
    const payload={...q,created_by:current?.created_by||user.id,created_at:current?.created_at||now,updated_at:now,
      version:current?(typeof current.version==='number'?current.version:1)+1:1,
      workflow:{status:'published',verification_status:'verified',verified_by:user.id,verified_at:now,verification_comments:current?.workflow?.verification_comments??[],history:[...history,{from_status:current?.workflow?.status??'',to_status:'published',action:'controlled_release',by_id:user.id,by_name:profile.full_name||'Admin',reason:'Admin confirmed source, question, answer, explanation and syllabus; Tamil-only release.',timestamp:now}]}};
    const result=current?await db.from('questions').update(payload).eq('id',q.id).eq('updated_at',current.updated_at).eq('workflow->>status',current.workflow.status).eq('is_archived',false).is('deleted_at',null).select('id').maybeSingle():await db.from('questions').insert(payload).select('id').single();
    if(result.error?.code==='23505'||(!result.error&&!result.data)) return fail('Concurrent change detected. Nothing was overwritten.',409);
    if(result.error) throw result.error;
    await logAuditEvent(db,{userId:user.id,action:'controlled_release',entityType:'question',entityId:q.id,details:{review:q.source.release_review,operation:current?'replace_draft':'insert'}});
    return NextResponse.json({success:true,id:q.id});
  } catch(error) { console.error('Controlled release failed',error); return fail('Database or request failure. Check current status before retrying.',500); }
}
