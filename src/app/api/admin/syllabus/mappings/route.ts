import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import masterTaxonomy from '@/data/general_tamil_syllabus_master.json';

export const dynamic = 'force-dynamic';

async function requireActiveAdmin(supabase: any) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized', status: 401 };

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, is_active')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'admin' || !profile.is_active) {
    return { error: 'Forbidden. Active admin role required.', status: 403 };
  }
  return { user, profile };
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const auth = await requireActiveAdmin(supabase);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const sp = request.nextUrl.searchParams;
    const status = sp.get('status') || 'needs_manual_review';
    const track = sp.get('track') || 'official_exam';
    const nodeId = sp.get('nodeId') || '';
    const includeCoverage = sp.get('coverage') === 'true';
    const grouped = sp.get('grouped') === 'true';
    const limit = Math.min(100, Math.max(1, parseInt(sp.get('limit') || '30', 10) || 30));

    let query = supabase
      .from('question_syllabus_mappings')
      .select(
        'id, question_id, syllabus_node_id, track, exam_ids, confidence, mapping_method, mapping_evidence, verification_status, reviewed_by, reviewed_at, updated_at, questions!inner(id, kind, difficulty, syllabus, texts, workflow, is_archived, previous_year), syllabus_nodes!inner(id, title_ta, title_en, level, node_origin)'
      )
      .order('updated_at', { ascending: false })
      .limit(limit);

    if (status !== 'all') query = query.eq('verification_status', status);
    if (track !== 'all') query = query.eq('track', track);
    if (nodeId) query = query.eq('syllabus_node_id', nodeId);

    const { data: mappings, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let coverage: any[] | undefined;
    if (includeCoverage) {
      // Load all official_exam + editorial_practice mappings + node parent links
      const { data: allNodes } = await supabase
        .from('syllabus_nodes')
        .select('id, parent_id, level, node_origin, title_ta, title_en')
        .eq('is_active', true);

      const parentMap = new Map<string, string | null>();
      for (const n of allNodes || []) parentMap.set(n.id, n.parent_id);

      const { data: allMappings } = await supabase
        .from('question_syllabus_mappings')
        .select(
          'syllabus_node_id, track, confidence, verification_status, questions!inner(is_archived, workflow, previous_year)'
        )
        .in('track', ['official_exam', 'editorial_practice']);

      // Roll up subtopic mappings to their parent topic
      const topicBuckets = new Map<string, any>();
      const ensureBucket = (tid: string) => {
        if (!topicBuckets.has(tid)) {
          topicBuckets.set(tid, {
            raw_mapped: 0,
            high_confidence: 0,
            medium_confidence: 0,
            low_confidence: 0,
            manually_reviewed: 0,
            published_active_total: 0,
            published_active_reviewed: 0,
            factually_verified: 0,
            verified_pyq_count: 0,
          });
        }
        return topicBuckets.get(tid);
      };

      const topicIds = new Set<string>();
      for (const u of masterTaxonomy.units) {
        for (const t of u.topics) topicIds.add(t.id);
      }

      for (const m of allMappings || []) {
        if (m.verification_status === 'rejected') continue;
        let targetTopicId: string = m.syllabus_node_id;
        if (!topicIds.has(targetTopicId)) {
          const parentId = parentMap.get(targetTopicId);
          if (!parentId) continue;
          targetTopicId = parentId;
        }
        if (!topicIds.has(targetTopicId)) continue;

        const b = ensureBucket(targetTopicId);
        const q: any = m.questions;
        const wf = q?.workflow || {};
        const isPubActive = q && !q.is_archived && wf.status === 'published';
        const isFactVerified = wf.verification_status === 'verified';
        const isReviewed = m.verification_status === 'reviewed';

        b.raw_mapped += 1;
        if (m.confidence === 'high') b.high_confidence += 1;
        else if (m.confidence === 'medium') b.medium_confidence += 1;
        else if (m.confidence === 'low') b.low_confidence += 1;
        if (isReviewed) b.manually_reviewed += 1;
        if (isPubActive) {
          b.published_active_total += 1;
          if (isReviewed) b.published_active_reviewed += 1;
        }
        if (isFactVerified) b.factually_verified += 1;
      }

      coverage = [];
      for (const u of masterTaxonomy.units) {
        for (const t of u.topics) {
          const b = ensureBucket(t.id);
          let statusLabel = 'Pending mapping review';
          if (t.node_origin === 'editorial_practice') {
            statusLabel = 'Editorial practice only';
          } else if (b.raw_mapped === 0 && b.published_active_total === 0) {
            statusLabel = 'Missing';
          } else if (b.published_active_reviewed === 0) {
            statusLabel = 'Pending mapping review';
          } else if (b.published_active_reviewed < 25) {
            statusLabel = 'Low';
          } else if (b.published_active_reviewed < 75 || b.factually_verified < 10) {
            statusLabel = 'Moderate';
          } else {
            statusLabel = 'Sufficient for initial practice';
          }

          coverage.push({
            unit_id: u.id,
            unit_weight: u.question_weight,
            topic_id: t.id,
            topic_title_ta: t.title_ta,
            topic_title_en: t.title_en,
            node_origin: t.node_origin,
            ...b,
            coverage_status: statusLabel,
          });
        }
      }
    }

    let groups: any[] | undefined;
    if (grouped) {
      let gQuery = supabase
        .from('question_syllabus_mappings')
        .select(
          'id, question_id, syllabus_node_id, track, confidence, mapping_method, verification_status, syllabus_nodes!inner(id, title_ta, title_en, node_origin), questions!inner(id, texts, workflow)'
        )
        .limit(500);
      if (status !== 'all') gQuery = gQuery.eq('verification_status', status);
      if (track !== 'all') gQuery = gQuery.eq('track', track);

      const { data: gRows } = await gQuery;
      const gMap = new Map<string, any>();
      for (const r of gRows || []) {
        const key = `${r.syllabus_node_id}::${r.confidence}::${r.mapping_method}`;
        if (!gMap.has(key)) {
          gMap.set(key, {
            group_key: key,
            syllabus_node_id: r.syllabus_node_id,
            node_title_ta: (r.syllabus_nodes as any)?.title_ta || r.syllabus_node_id,
            node_origin: (r.syllabus_nodes as any)?.node_origin || 'official',
            confidence: r.confidence,
            mapping_method: r.mapping_method,
            verification_status: r.verification_status,
            count: 0,
            mapping_ids: [],
            samples: [],
          });
        }
        const g = gMap.get(key);
        g.count += 1;
        g.mapping_ids.push(r.id);
        if (g.samples.length < 3) {
          const q: any = r.questions;
          g.samples.push({
            question_id: r.question_id,
            text_ta: q?.texts?.ta?.question || q?.texts?.ta?.blocks?.[0]?.content || '',
          });
        }
      }
      groups = Array.from(gMap.values()).sort((a, b) => b.count - a.count);
    }

    return NextResponse.json({ mappings: mappings || [], coverage, groups });
  } catch (err: any) {
    console.error('Error loading syllabus mappings:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient();
    const auth = await requireActiveAdmin(supabase);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json().catch(() => null);
    const action = body?.action; // 'approve' | 'correct' | 'reject' | 'batch_approve' | 'batch_reject'

    if (action === 'batch_approve' || action === 'batch_reject') {
      const ids = Array.isArray(body?.mapping_ids)
        ? body.mapping_ids.filter((x: unknown) => typeof x === 'string' && x.trim())
        : [];
      if (ids.length === 0) {
        return NextResponse.json({ error: 'mapping_ids array is required for batch actions.' }, { status: 400 });
      }
      const nextStatus = action === 'batch_approve' ? 'reviewed' : 'rejected';
      const { data: batchUpdated, error: batchErr } = await supabase
        .from('question_syllabus_mappings')
        .update({
          verification_status: nextStatus,
          reviewed_by: auth.user.id,
          reviewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .in('id', ids.slice(0, 200))
        .select('id, verification_status');

      if (batchErr) {
        return NextResponse.json({ error: batchErr.message }, { status: 500 });
      }
      return NextResponse.json({
        updated_count: (batchUpdated || []).length,
        verification_status: nextStatus,
      });
    }

    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const newNodeId = typeof body?.syllabus_node_id === 'string' ? body.syllabus_node_id.trim() : '';

    if (!id || !['approve', 'correct', 'reject'].includes(action)) {
      return NextResponse.json(
        { error: 'Valid mapping id and action (approve | correct | reject) are required.' },
        { status: 400 }
      );
    }

    const updates: Record<string, any> = {
      reviewed_by: auth.user.id,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (action === 'approve') {
      updates.verification_status = 'reviewed';
    } else if (action === 'reject') {
      updates.verification_status = 'rejected';
    } else if (action === 'correct') {
      if (!newNodeId) {
        return NextResponse.json({ error: 'syllabus_node_id is required for correct action.' }, { status: 400 });
      }
      const { data: targetNode, error: nodeErr } = await supabase
        .from('syllabus_nodes')
        .select('id, node_origin, exam_ids')
        .eq('id', newNodeId)
        .single();
      if (nodeErr || !targetNode) {
        return NextResponse.json({ error: 'Target syllabus node not found.' }, { status: 404 });
      }

      updates.syllabus_node_id = newNodeId;
      updates.track = targetNode.node_origin === 'editorial_practice' ? 'editorial_practice' : 'official_exam';
      updates.exam_ids = targetNode.exam_ids || ['group_4', 'group_2', 'group_2a'];
      updates.confidence = 'high';
      updates.mapping_method = 'admin_corrected';
      updates.verification_status = 'reviewed';
    }

    const { data: updated, error: updErr } = await supabase
      .from('question_syllabus_mappings')
      .update(updates)
      .eq('id', id)
      .select('id, question_id, syllabus_node_id, track, verification_status, reviewed_by, reviewed_at')
      .single();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    return NextResponse.json({ mapping: updated });
  } catch (err: any) {
    console.error('Error updating syllabus mapping:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
