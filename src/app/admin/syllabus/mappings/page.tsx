'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import masterTaxonomy from '@/data/general_tamil_syllabus_master.json';
import { CheckCircle2, XCircle, RefreshCw, ArrowLeft, Layers, ShieldAlert } from 'lucide-react';

interface MappingRow {
  id: string;
  question_id: string;
  syllabus_node_id: string;
  track: string;
  confidence: string;
  mapping_method: string;
  mapping_evidence: { matched_signals?: string[]; secondary_topic_ids?: string[] };
  verification_status: string;
  questions: {
    id: string;
    kind: string;
    difficulty: string;
    syllabus: any;
    texts: any;
    workflow: { status?: string; verification_status?: string };
    is_archived: boolean;
  };
  syllabus_nodes: {
    id: string;
    title_ta: string;
    title_en: string;
    level: string;
    node_origin: string;
  };
}

interface CoverageRow {
  unit_id: string;
  unit_weight: number;
  topic_id: string;
  topic_title_ta: string;
  topic_title_en: string;
  node_origin: string;
  raw_mapped: number;
  high_confidence: number;
  medium_confidence: number;
  low_confidence: number;
  manually_reviewed: number;
  published_active_total: number;
  published_active_reviewed: number;
  factually_verified: number;
  verified_pyq_count: number;
  coverage_status: string;
}

const TARGET_NODES: Array<{ id: string; label: string }> = [];
for (const u of masterTaxonomy.units) {
  for (const t of u.topics) {
    TARGET_NODES.push({ id: t.id, label: `${u.unit_number}. ${t.title_ta}` });
    for (const st of t.subtopics || []) {
      TARGET_NODES.push({ id: st.id, label: `  ↳ ${st.title_ta}` });
    }
  }
}

export default function AdminSyllabusMappingsPage() {
  const [statusFilter, setStatusFilter] = useState('needs_manual_review');
  const [trackFilter, setTrackFilter] = useState('official_exam');
  const [viewMode, setViewMode] = useState<'individual' | 'grouped'>('grouped');
  const [mappings, setMappings] = useState<MappingRow[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [coverage, setCoverage] = useState<CoverageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reassignTarget, setReassignTarget] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/syllabus/mappings?status=${statusFilter}&track=${trackFilter}&coverage=true&grouped=true&limit=30`
      );
      const data = await res.json();
      if (res.ok) {
        setMappings(data.mappings || []);
        setGroups(data.groups || []);
        setCoverage(data.coverage || []);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, trackFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAction = async (id: string, action: 'approve' | 'correct' | 'reject') => {
    setBusyId(id);
    try {
      const res = await fetch('/api/admin/syllabus/mappings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          action,
          syllabus_node_id: action === 'correct' ? reassignTarget[id] : undefined,
        }),
      });
      if (res.ok) {
        await loadData();
      } else {
        const d = await res.json();
        alert(d.error || 'Action failed');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleBatch = async (groupKey: string, mappingIds: string[], action: 'batch_approve' | 'batch_reject') => {
    setBusyId(groupKey);
    try {
      const res = await fetch('/api/admin/syllabus/mappings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, mapping_ids: mappingIds }),
      });
      if (res.ok) {
        await loadData();
      } else {
        const d = await res.json();
        alert(d.error || 'Batch action failed');
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            href="/admin/syllabus"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Syllabus Management</span>
          </Link>
          <h1 className="text-2xl font-black text-white">General Tamil Dual-Track Mapping Review</h1>
          <p className="text-xs text-slate-400 mt-1">
            Review automated syllabus proposals separately from question answer verification and publication.
          </p>
        </div>

        <button
          onClick={loadData}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-slate-700 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 p-4 rounded-2xl bg-slate-900 border border-slate-800">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
        >
          <option value="needs_manual_review">Needs Manual Review</option>
          <option value="auto_proposed">Auto Proposed</option>
          <option value="reviewed">Manually Reviewed</option>
          <option value="rejected">Rejected</option>
          <option value="all">All Statuses</option>
        </select>

        <select
          value={trackFilter}
          onChange={(e) => setTrackFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
        >
          <option value="official_exam">Official Exam Track</option>
          <option value="editorial_practice">Editorial Practice</option>
          <option value="textbook">Textbook Track</option>
          <option value="all">All Tracks</option>
        </select>

        <div className="flex items-center gap-1 ml-auto">
          <button
            onClick={() => setViewMode('grouped')}
            className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              viewMode === 'grouped' ? 'bg-indigo-600 text-white' : 'bg-slate-950 text-slate-400 border border-slate-800'
            }`}
          >
            Grouped Batch Review ({groups.length})
          </button>
          <button
            onClick={() => setViewMode('individual')}
            className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              viewMode === 'individual' ? 'bg-indigo-600 text-white' : 'bg-slate-950 text-slate-400 border border-slate-800'
            }`}
          >
            Individual Queue ({mappings.length})
          </button>
        </div>
      </div>

      {/* Review Queue */}
      <div className="space-y-3">
        {loading ? (
          <div className="p-10 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800">
            Loading mapping review queue...
          </div>
        ) : viewMode === 'grouped' ? (
          groups.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800">
              No mapping groups found for this filter.
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.group_key} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">{g.node_title_ta}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {g.syllabus_node_id} • confidence: {g.confidence} • method: {g.mapping_method} • {g.count} items
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleBatch(g.group_key, g.mapping_ids, 'batch_approve')}
                      disabled={busyId === g.group_key}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      Approve Group ({g.count})
                    </button>
                    <button
                      onClick={() => handleBatch(g.group_key, g.mapping_ids, 'batch_reject')}
                      disabled={busyId === g.group_key}
                      className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      Reject Group
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5 pl-3 border-l-2 border-slate-800">
                  {(g.samples || []).map((s: any) => (
                    <div key={s.question_id} className="text-xs text-slate-300">
                      <span className="font-mono text-indigo-300 mr-2">{s.question_id}</span>
                      <span>{s.text_ta}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )
        ) : mappings.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800">
            No mappings found for this filter.
          </div>
        ) : (
          mappings.map((m) => {
            const taStem =
              m.questions?.texts?.ta?.question ||
              m.questions?.texts?.ta?.blocks?.[0]?.content ||
              '(No Tamil text)';
            const handleBatch = async (groupKey: string, mappingIds: string[], action: 'batch_approve' | 'batch_reject') => {
    setBusyId(groupKey);
    try {
      const res = await fetch('/api/admin/syllabus/mappings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, mapping_ids: mappingIds }),
      });
      if (res.ok) {
        await loadData();
      } else {
        const d = await res.json();
        alert(d.error || 'Batch action failed');
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
              <div
                key={m.id}
                className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono text-indigo-300 font-bold">{m.question_id}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-200 border border-slate-700">
                      {m.verification_status}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30">
                      confidence: {m.confidence}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-slate-950 text-slate-400 border border-slate-800">
                      q_status: {m.questions?.workflow?.status || 'draft'}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-slate-100 leading-relaxed">{taStem}</p>

                <div className="text-xs text-slate-400 space-y-1">
                  <div>
                    <strong className="text-slate-300">Proposed Node:</strong>{' '}
                    {m.syllabus_nodes?.title_ta} ({m.syllabus_node_id})
                  </div>
                  {m.mapping_evidence?.matched_signals && m.mapping_evidence.matched_signals.length > 0 && (
                    <div>
                      <strong className="text-slate-300">Matched Signals:</strong>{' '}
                      <span className="font-mono text-[11px]">
                        {m.mapping_evidence.matched_signals.join(', ')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                  <button
                    onClick={() => handleAction(m.id, 'approve')}
                    disabled={busyId === m.id}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve Mapping</span>
                  </button>

                  <select
                    value={reassignTarget[m.id] || ''}
                    onChange={(e) => setReassignTarget((prev) => ({ ...prev, [m.id]: e.target.value }))}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200 max-w-xs"
                  >
                    <option value="">Reassign to another official topic/subtopic...</option>
                    {TARGET_NODES.map((tn) => (
                      <option key={tn.id} value={tn.id}>
                        {tn.label}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() => handleAction(m.id, 'correct')}
                    disabled={busyId === m.id || !reassignTarget[m.id]}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
                  >
                    Correct &amp; Approve
                  </button>

                  <button
                    onClick={() => handleAction(m.id, 'reject')}
                    disabled={busyId === m.id}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Live Updated Topic-Wise Coverage Report */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-amber-400" />
          <h2 className="text-lg font-bold text-white">Topic-Wise Coverage Report (Live DB Mappings)</h2>
        </div>
        <p className="text-xs text-slate-400 flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            Coverage status requires manually reviewed mappings on active published questions — raw proposals alone never mark a topic sufficient.
          </span>
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3">Topic</th>
                <th className="py-2 px-2">Origin</th>
                <th className="py-2 px-2 text-right">Raw</th>
                <th className="py-2 px-2 text-right">High</th>
                <th className="py-2 px-2 text-right">Reviewed</th>
                <th className="py-2 px-2 text-right">Pub+Rev</th>
                <th className="py-2 px-2 text-right">Fact Ver.</th>
                <th className="py-2 px-2 text-right">PYQ Ver.</th>
                <th className="py-2 pl-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {coverage.map((c) => (
                <tr key={c.topic_id} className="border-b border-slate-800/60 text-slate-200">
                  <td className="py-2 pr-3">
                    <div className="font-semibold">{c.topic_title_ta}</div>
                    <div className="text-[10px] font-mono text-slate-500">{c.topic_id}</div>
                  </td>
                  <td className="py-2 px-2 text-[11px]">{c.node_origin}</td>
                  <td className="py-2 px-2 text-right">{c.raw_mapped}</td>
                  <td className="py-2 px-2 text-right">{c.high_confidence}</td>
                  <td className="py-2 px-2 text-right">{c.manually_reviewed}</td>
                  <td className="py-2 px-2 text-right font-bold">{c.published_active_reviewed}</td>
                  <td className="py-2 px-2 text-right">{c.factually_verified}</td>
                  <td className="py-2 px-2 text-right">{c.verified_pyq_count}</td>
                  <td className="py-2 pl-3">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-semibold">
                      {c.coverage_status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
