'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/context/LanguageContext';
import {
  BookOpen,
  GraduationCap,
  Layers,
  ChevronRight,
  ChevronDown,
  Sparkles,
  FileCheck2,
  Folder,
  FileText,
  Award,
  CheckCircle2,
  Clock,
  Play,
  Flame,
  Timer
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface SyllabusNode {
  id: string;
  parent_id: string | null;
  level: string;
  title_en: string;
  title_ta: string;
  order_index: number;
  node_origin?: string;
  exam_ids?: string[];
  children?: SyllabusNode[];
}

export default function LearnerSyllabusExplorerPage() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const [activeTrack, setActiveTrack] = useState<'tamil_books' | 'samacheer_gs' | 'exam_syllabus'>('tamil_books');
  const [nodes, setNodes] = useState<SyllabusNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [launchingNodeId, setLaunchingNodeId] = useState<string | null>(null);

  // Standard-wise selected state (default: 6th std)
  const [selectedStandardId, setSelectedStandardId] = useState<string>('std-6th');
  const [expandedTerms, setExpandedTerms] = useState<Record<string, boolean>>({
    'std-6th-term-1': true,
    'std-6th-term-2': false,
    'std-6th-term-3': false,
  });
  const [expandedIyals, setExpandedIyals] = useState<Record<string, boolean>>({});
  const [selectedExamId, setSelectedExamId] = useState<'group_4' | 'group_2' | 'group_2a' | 'group_1'>('group_4');
  const [provisionalMode, setProvisionalMode] = useState<boolean>(false);
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({
    'exam-gs-u4-polity': true,
    'exam-ta-u1-grammar': true,
  });

  const supabase = createClient();

  const handleLaunchExam = async (nodeId: string, titleTa: string, titleEn: string) => {
    setLaunchingNodeId(nodeId);
    try {
      const res = await fetch('/api/learner/tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dynamic_mode: true,
          syllabus_node_id: nodeId,
          exam_id: activeTrack === 'exam_syllabus' ? selectedExamId : undefined,
          provisional: activeTrack === 'exam_syllabus' ? provisionalMode : undefined,
          title_ta: titleTa,
          title_en: titleEn,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate test');
      }

      router.push(`/learner/tests/${data.attempt_id}`);
    } catch (err: any) {
      alert(err.message || 'Error creating test');
      setLaunchingNodeId(null);
    }
  };

  const buildTree = (data: SyllabusNode[]): SyllabusNode[] => {
    const map: Record<string, SyllabusNode> = {};
    const roots: SyllabusNode[] = [];
    data.forEach((item) => {
      map[item.id] = { ...item, children: [] };
    });
    data.forEach((item) => {
      if (item.parent_id && map[item.parent_id]) {
        map[item.parent_id].children?.push(map[item.id]);
      } else {
        roots.push(map[item.id]);
      }
    });
    return roots;
  };

  const fetchSyllabus = async () => {
    let hasCache = false;
    if (typeof window !== 'undefined') {
      try {
        const cached = sessionStorage.getItem('tnpsc_syllabus_tree_v5');
        if (cached) {
          setNodes(JSON.parse(cached));
          setLoading(false);
          hasCache = true;
        }
      } catch {
        // Ignore storage read errors
      }
    }

    if (!hasCache) setLoading(true);

    const { data, error } = await supabase
      .from('syllabus_nodes')
      .select('id, parent_id, level, title_en, title_ta, order_index, node_origin, exam_ids')
      .eq('is_active', true)
      .order('order_index', { ascending: true });

    if (!error && data) {
      const roots = buildTree(data as SyllabusNode[]);
      setNodes(roots);
      if (typeof window !== 'undefined') {
        try {
          sessionStorage.setItem('tnpsc_syllabus_tree_v5', JSON.stringify(roots));
        } catch {
          // Ignore storage quota errors
        }
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSyllabus();
  }, []);

  // Filter Tamil school book standards (level === 'class')
  const standards = nodes.filter((n) => n.level === 'class').sort((a, b) => a.order_index - b.order_index);
  const selectedStandard = standards.find((s) => s.id === selectedStandardId) || standards[0];

  // Samacheer GS subject (exam-gs: topic & unit wise across 6th-12th without class split)
  const gsSubject = nodes.find((n) => n.id === 'exam-gs');

  // Filter official 2024 TNPSC exam syllabus subjects (exam-gs, exam-aptitude, exam-tamil-100)
  const officialIds = new Set(['exam-gs', 'exam-aptitude', 'exam-tamil-100']);
  const officialSubjects = nodes
    .filter((n) => n.level === 'subject' && officialIds.has(n.id))
    .sort((a, b) => a.order_index - b.order_index);
  const examSubjects = officialSubjects.length > 0
    ? officialSubjects
    : nodes.filter((n) => n.level === 'subject' && n.id !== 'ss-samacheer').sort((a, b) => a.order_index - b.order_index);

  const toggleTerm = (termId: string) => {
    setExpandedTerms((prev) => ({ ...prev, [termId]: !prev[termId] }));
  };

  const toggleIyal = (iyalId: string) => {
    setExpandedIyals((prev) => ({ ...prev, [iyalId]: !prev[iyalId] }));
  };

  const toggleUnit = (unitId: string) => {
    setExpandedUnits((prev) => ({ ...prev, [unitId]: !prev[unitId] }));
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-28">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0 shadow-md shadow-indigo-500/10">
            <BookOpen className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-white leading-tight">
              {t('பாடத்திட்ட ஆய்வு மையம்', 'Syllabus Explorer')}
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {t(
                'தமிழ் பாடநூல்கள் (6–12), சமச்சீர் GS (தலைப்பு • அலகு) & முழு TNPSC தேர்வுப் பாடத்திட்டம்.',
                'Tamil Textbooks (6th–12th), Samacheer GS (Topic • Unit) & Full TNPSC Exam Syllabus.'
              )}
            </p>
          </div>
        </div>

        {/* Track Switcher (3 Clean Tracks — icon+label stacked on mobile so zero truncation) */}
        <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-slate-900 border border-slate-800 rounded-2xl w-full sm:w-auto shrink-0">
          <button
            onClick={() => setActiveTrack('tamil_books')}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center ${
              activeTrack === 'tamil_books'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <GraduationCap className="w-4 h-4 shrink-0" />
            <span className="leading-tight">{t('தமிழ் (6–12)', 'Tamil (6–12)')}</span>
          </button>
          <button
            onClick={() => setActiveTrack('samacheer_gs')}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center ${
              activeTrack === 'samacheer_gs'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span className="leading-tight">{t('சமச்சீர் GS', 'Samacheer GS')}</span>
          </button>
          <button
            onClick={() => setActiveTrack('exam_syllabus')}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center ${
              activeTrack === 'exam_syllabus'
                ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Award className="w-4 h-4 shrink-0" />
            <span className="leading-tight">{t('TNPSC பாடத்திட்டம்', 'TNPSC Syllabus')}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-16 text-center text-slate-400 text-xs bg-slate-900/60 rounded-3xl border border-slate-800">
          {t('பாடத்திட்டம் ஏற்றப்படுகிறது...', 'Loading syllabus curriculum...')}
        </div>
      ) : activeTrack === 'tamil_books' ? (
        /* TRACK 1: SAMACHEER KALVI TAMIL BOOKS (6th to 12th) */
        <div className="space-y-6">
          {/* Standard Selector Tabs (Clean 7-column bar on all screens, zero truncation) */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2 p-1.5 sm:p-2 bg-slate-900/90 rounded-2xl border border-slate-800">
            {standards.map((std) => {
              const isSelected = selectedStandard?.id === std.id;
              const match = std.id.match(/\d+/) || std.title_en.match(/\d+/);
              const num = match ? match[0] : '';
              const titleMain = lang === 'en'
                ? (num ? `${num}th Standard` : std.title_en)
                : (num ? `${num}-ஆம் வகுப்பு` : std.title_ta.split(' ')[0]);
              const titleSub = lang === 'en'
                ? (num ? `${num}-ஆம் வகுப்பு` : std.title_ta.split(' ')[0])
                : (num ? `${num}th Std` : std.title_en);

              return (
                <button
                  key={std.id}
                  onClick={() => {
                    setSelectedStandardId(std.id);
                    if (std.children && std.children[0]) {
                      setExpandedTerms({ [std.children[0].id]: true });
                    }
                  }}
                  className={`w-full min-w-0 px-1 sm:px-3 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all text-center flex flex-col items-center justify-center space-y-0.5 cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 border border-indigo-500/50'
                      : 'bg-slate-850 hover:bg-slate-800 text-slate-300 border border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <span className="sm:hidden font-bold text-[11px] leading-none">
                    {num ? `${num}th` : titleMain}
                  </span>
                  <span className="hidden sm:block truncate w-full font-semibold text-xs">
                    {titleMain}
                  </span>
                  <span className="hidden sm:block text-[10px] font-normal text-slate-400 truncate w-full">
                    {titleSub}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Standard Overview Banner */}
          {selectedStandard && (
            <div className="p-6 rounded-3xl bg-gradient-to-r from-indigo-950 via-slate-900 to-slate-900 border border-indigo-900/40 shadow-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1">
                <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/30">
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>{t('2025 புதிய சமச்சீர் பாடநூல்', '2025 Samacheer Kalvi Edition')}</span>
                </span>
                <h2 className="text-xl font-bold text-white">
                  {lang === 'en' ? selectedStandard.title_en : selectedStandard.title_ta}
                </h2>
                <p className="text-xs text-slate-400">
                  {selectedStandard.children?.length === 3
                    ? t('3 பருவங்கள் (3 Terms) • அனைத்து இயல்களும் பாடங்களும்', '3 Terms • All Units & Chapters included')
                    : t('முழு பாடநூல் • அனைத்து இயல்களும் பாடங்களும்', 'Full Textbook • All Units & Chapters included')}
                </p>
              </div>

              {/* Full Standard Action Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                <Link
                  href={`/learner/practice?nodeId=${selectedStandard.id}&type=class&title=${encodeURIComponent(lang === 'en' ? selectedStandard.title_en : selectedStandard.title_ta)}`}
                  prefetch={false}
                  className="inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs transition cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{t('பயிற்சி வினாக்கள்', 'Practice Bank')}</span>
                </Link>

                <button
                  onClick={() =>
                    handleLaunchExam(
                      selectedStandard.id,
                      `${selectedStandard.title_ta} - முழுத் தேர்வு`,
                      `${selectedStandard.title_en} - Full Test`
                    )
                  }
                  disabled={launchingNodeId === selectedStandard.id}
                  className="inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition shadow-lg shadow-indigo-600/30 cursor-pointer disabled:opacity-50"
                >
                  <Timer className="w-4 h-4 shrink-0" />
                  <span>
                    {launchingNodeId === selectedStandard.id
                      ? t('தயாராகிறது...', 'Preparing...')
                      : t('மாதிரித் தேர்வு எழுது (Timed Exam)', 'Take Timed Exam')}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Terms, Iyals & Lessons Hierarchy */}
          <div className="space-y-4">
            {selectedStandard?.children?.map((term) => {
              const isTermExpanded = expandedTerms[term.id] !== false;
              const hasMultipleTerms = (selectedStandard.children?.length || 0) > 1;
              const iyals = term.children || [];

              return (
                <div
                  key={term.id}
                  className="rounded-3xl border border-slate-800 bg-slate-900/80 overflow-hidden shadow-lg"
                >
                  {/* Term Header */}
                  <div
                    className="p-5 bg-slate-850/80 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 cursor-pointer"
                    onClick={() => toggleTerm(term.id)}
                  >
                    <div className="flex items-center space-x-3">
                      <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                        {isTermExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">
                          {lang === 'en' ? term.title_en : term.title_ta}
                        </h3>
                        <p className="text-xs text-slate-400 font-mono">
                          {lang === 'en' ? term.title_ta : term.title_en} • ({iyals.length} {t('இயல்கள்', 'Units')})
                        </p>
                      </div>
                    </div>

                    {/* Term-wise Action Buttons */}
                    <div className="flex items-center space-x-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <Link
                        href={`/learner/practice?nodeId=${term.id}&type=term&title=${encodeURIComponent(lang === 'en' ? term.title_en : term.title_ta)}`}
                        prefetch={false}
                        className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
                      >
                        <Sparkles className="w-3 h-3 text-amber-400" />
                        <span>{t('பயிற்சி', 'Practice')}</span>
                      </Link>
                      <button
                        onClick={() =>
                          handleLaunchExam(
                            term.id,
                            `${term.title_ta} - பருவ மாதிரித் தேர்வு`,
                            `${term.title_en} - Term Test`
                          )
                        }
                        disabled={launchingNodeId === term.id}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-indigo-600/30 border border-indigo-500/40 hover:bg-indigo-600/50 text-indigo-200 text-xs font-semibold transition cursor-pointer"
                      >
                        <Timer className="w-3 h-3" />
                        <span>
                          {launchingNodeId === term.id
                            ? t('தயாராகிறது...', 'Preparing...')
                            : hasMultipleTerms
                            ? t('பருவத் தேர்வு', 'Term Test')
                            : t('முழுத் தேர்வு', 'Full Test')}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Inside Term: Iyals */}
                  {isTermExpanded && (
                    <div className="p-4 sm:p-6 space-y-4">
                      {iyals.map((iyal) => {
                        const isIyalExpanded = expandedIyals[iyal.id] !== false;
                        const lessons = iyal.children || [];

                        return (
                          <div
                            key={iyal.id}
                            className="rounded-2xl border border-slate-800/90 bg-slate-950/60 overflow-hidden space-y-3 p-4"
                          >
                            {/* Iyal Header Bar */}
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-3 border-b border-slate-800/80">
                              <div
                                className="flex items-center space-x-2.5 cursor-pointer"
                                onClick={() => toggleIyal(iyal.id)}
                              >
                                <div className="p-1.5 rounded-lg bg-slate-800 text-slate-300">
                                  {isIyalExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                </div>
                                <div>
                                  <span className="font-bold text-sm text-indigo-200">
                                    {lang === 'en' ? iyal.title_en : iyal.title_ta}
                                  </span>
                                  <span className="block text-[10px] text-slate-500 font-mono">
                                    {lessons.length} {t('பாடப்பகுதிகள் (Lessons)', 'Lessons')}
                                  </span>
                                </div>
                              </div>

                              {/* Iyal-wise Action Buttons */}
                              <div className="flex items-center space-x-2 self-start sm:self-auto">
                                <Link
                                  href={`/learner/practice?nodeId=${iyal.id}&type=unit&title=${encodeURIComponent(lang === 'en' ? iyal.title_en : iyal.title_ta)}`}
                                  prefetch={false}
                                  className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
                                >
                                  <span>{t('பயிற்சி', 'Practice')}</span>
                                </Link>
                                <button
                                  onClick={() =>
                                    handleLaunchExam(
                                      iyal.id,
                                      `${iyal.title_ta} - இயல் தேர்வு`,
                                      `${iyal.title_en} - Iyal Test`
                                    )
                                  }
                                  disabled={launchingNodeId === iyal.id}
                                  className="inline-flex items-center space-x-1 px-3 py-1 rounded-xl bg-emerald-500/20 border border-emerald-500/40 hover:bg-emerald-500/30 text-emerald-300 text-xs font-semibold transition cursor-pointer"
                                >
                                  <Timer className="w-3 h-3" />
                                  <span>
                                    {launchingNodeId === iyal.id ? t('தயாராகிறது...', 'Preparing...') : t('இயல் தேர்வு', 'Unit Test')}
                                  </span>
                                </button>
                              </div>
                            </div>

                            {/* Lessons List inside Iyal (No truncate, full lesson name clearly visible) */}
                            {isIyalExpanded && (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                                {lessons.map((les) => (
                                  <div
                                    key={les.id}
                                    className="p-3 sm:p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800/90 hover:border-slate-700 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-sm"
                                  >
                                    {/* Full Lesson Title - NEVER TRUNCATED! */}
                                    <div className="flex items-start space-x-2.5 min-w-0 flex-1">
                                      <div className="w-7 h-7 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                                        <FileText className="w-3.5 h-3.5" />
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <h4 className="text-xs sm:text-sm font-bold text-white leading-snug break-words">
                                          {lang === 'en' ? les.title_en : les.title_ta}
                                        </h4>
                                        <p className="text-[11px] text-slate-400 font-mono mt-0.5 leading-tight break-words">
                                          {lang === 'en' ? les.title_ta : les.title_en}
                                        </p>
                                      </div>
                                    </div>

                                    {/* Lesson-wise Action Buttons: Single-line, never wrapping */}
                                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800/60 w-full sm:w-auto justify-end">
                                      <Link
                                        href={`/learner/practice?nodeId=${les.id}&type=lesson&title=${encodeURIComponent(lang === 'en' ? les.title_en : les.title_ta)}`}
                                        prefetch={false}
                                        className="flex-1 sm:flex-none inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition text-center whitespace-nowrap"
                                      >
                                        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>{t('பயிற்சி', 'Practice')}</span>
                                      </Link>
                                      <button
                                        onClick={() =>
                                          handleLaunchExam(
                                            les.id,
                                            `${les.title_ta} - பாடம் தேர்வு`,
                                            `${les.title_en} - Lesson Test`
                                          )
                                        }
                                        disabled={launchingNodeId === les.id}
                                        className="flex-1 sm:flex-none inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 border border-indigo-500/40 text-xs font-bold transition cursor-pointer text-center disabled:opacity-50 whitespace-nowrap"
                                      >
                                        <Timer className="w-3.5 h-3.5 shrink-0" />
                                        <span>
                                          {launchingNodeId === les.id ? t('தயாராகிறது...', 'Preparing...') : t('தேர்வு', 'Test')}
                                        </span>
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : activeTrack === 'samacheer_gs' ? (
        /* TRACK 2: SAMACHEER GS (TOPIC -> UNIT -> FULL GS, NO CLASS SPLIT) */
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-gradient-to-r from-emerald-950 via-slate-900 to-slate-900 border border-emerald-900/40 shadow-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                <Layers className="w-3.5 h-3.5" />
                <span>{t('சமச்சீர் பொது அறிவு (6–12 ஒருங்கிணைப்பு)', 'Samacheer GS (Unified 6th–12th)')}</span>
              </span>
              <h2 className="text-xl font-bold text-white">
                {t('பொது அறிவு - தலைப்பு & அலகு வாரியான பயிற்சி', 'General Studies — Topic & Unit-Wise Prep')}
              </h2>
              <p className="text-xs text-slate-400">
                {t(
                  'வகுப்பு வாரியான குழப்பமின்றி, நேரடியாகத் தலைப்பு (Topic), அலகு (Unit) மற்றும் முழு GS தேர்வுகளை எழுதலாம்.',
                  'Directly practice or take timed tests by Topic, by Unit, or Full GS — unified across 6th–12th Samacheer.'
                )}
              </p>
            </div>

            {gsSubject && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  href={`/learner/practice?nodeId=${gsSubject.id}&type=subject&title=${encodeURIComponent(lang === 'en' ? gsSubject.title_en : gsSubject.title_ta)}`}
                  prefetch={false}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs transition-all"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t('முழு GS பயிற்சி', 'Practice Full GS')}</span>
                </Link>
                <button
                  onClick={() =>
                    handleLaunchExam(
                      gsSubject.id,
                      `${gsSubject.title_ta} - முழு GS தேர்வு`,
                      `${gsSubject.title_en} - Full GS Test`
                    )
                  }
                  disabled={launchingNodeId === gsSubject.id}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all shadow-lg shadow-emerald-600/25 cursor-pointer disabled:opacity-50"
                >
                  <Timer className="w-3.5 h-3.5" />
                  <span>
                    {launchingNodeId === gsSubject.id
                      ? t('தயாராகிறது...', 'Preparing...')
                      : t('முழு GS தேர்வு (Timed)', 'Full GS Test')}
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3">
            {gsSubject?.children?.map((unit) => {
              const topics = unit.children || [];
              const isUnitExpanded = !!expandedUnits[unit.id];

              return (
                <div
                  key={unit.id}
                  className="rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 transition-all overflow-hidden"
                >
                  <div className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div
                      className="space-y-1 flex-1 cursor-pointer"
                      onClick={() => toggleUnit(unit.id)}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-bold">
                          {unit.level.toUpperCase()}
                        </span>
                        <span className="text-[11px] text-slate-400 flex items-center gap-1">
                          {isUnitExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                          {topics.length} {t('தலைப்புகள்', 'Topics')}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-100">
                        {lang === 'en' ? unit.title_en : unit.title_ta}
                      </h3>
                      <p className="text-xs text-slate-400">
                        {lang === 'en' ? unit.title_ta : unit.title_en}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        href={`/learner/practice?nodeId=${unit.id}&type=unit&title=${encodeURIComponent(lang === 'en' ? unit.title_en : unit.title_ta)}`}
                        prefetch={false}
                        className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition-all"
                      >
                        <Sparkles className="w-3 h-3 text-amber-400" />
                        <span>{t('அலகு பயிற்சி', 'Practice Unit')}</span>
                      </Link>
                      <button
                        onClick={() =>
                          handleLaunchExam(
                            unit.id,
                            `${unit.title_ta} - அலகு தேர்வு`,
                            `${unit.title_en} - Unit Test`
                          )
                        }
                        disabled={launchingNodeId === unit.id}
                        className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                      >
                        <Timer className="w-3 h-3" />
                        <span>{launchingNodeId === unit.id ? '...' : t('அலகு தேர்வு', 'Unit Test')}</span>
                      </button>
                    </div>
                  </div>

                  {isUnitExpanded && topics.length > 0 && (
                    <div className="px-5 pb-4 pt-2 border-t border-slate-800/70 bg-slate-950/50 space-y-2">
                      {topics.map((topic) => (
                        <div
                          key={topic.id}
                          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-xl bg-slate-900/90 border border-slate-800/70 hover:border-emerald-500/40 transition-all"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-200">
                              {lang === 'en' ? topic.title_en : topic.title_ta}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {lang === 'en' ? topic.title_ta : topic.title_en}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Link
                              href={`/learner/practice?nodeId=${topic.id}&type=topic&title=${encodeURIComponent(lang === 'en' ? topic.title_en : topic.title_ta)}`}
                              prefetch={false}
                              className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-semibold transition-all"
                            >
                              <Sparkles className="w-3 h-3 text-amber-400" />
                              <span>{t('பயிற்சி', 'Practice')}</span>
                            </Link>
                            <button
                              onClick={() =>
                                handleLaunchExam(
                                  topic.id,
                                  `${topic.title_ta} - தலைப்புத் தேர்வு`,
                                  `${topic.title_en} - Topic Test`
                                )
                              }
                              disabled={launchingNodeId === topic.id}
                              className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 text-[11px] font-bold transition-all cursor-pointer disabled:opacity-50"
                            >
                              <Play className="w-3 h-3" />
                              <span>{launchingNodeId === topic.id ? '...' : t('தலைப்புத் தேர்வு', 'Topic Test')}</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* TRACK 3: OFFICIAL TNPSC EXAM NOTIFICATION SYLLABUS (FULL SYLLABUS: PART A + PART B + PART C) */
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-2">
            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
              <Award className="w-3.5 h-3.5" />
              <span>{t('TNPSC அதிகாரப்பூர்வ தேர்வு முறை (12.12.2024 அறிவிக்கை)', 'Official TNPSC Syllabus Notification (2024)')}</span>
            </span>
            <h2 className="text-xl font-bold text-white">
              {t('குரூப் 4 & குரூப் 2/2A தேர்வு பாடத்திட்டம்', 'Group 4 & Group 2/2A Examination Syllabus')}
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              {t(
                'பகுதி அ: பொது அறிவு (75 வினாக்கள்) • பகுதி ஆ: திறனறிவு (25 வினாக்கள்) • பகுதி இ: பொதுத் தமிழ் (100 வினாக்கள்). தலைப்பு வாரியாக, அலகு வாரியாக அல்லது முழுப் பகுதியாகத் தேர்வு எழுதலாம்.',
                'Part A: General Studies (75 Qs) • Part B: Aptitude (25 Qs) • Part C: General Tamil (100 Qs). Practice or take Timed Tests by Topic, by Unit, or Full Part.'
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {([
                { id: 'group_4', ta: 'குரூப் 4 (Code 496)', en: 'Group IV (Code 496)' },
                { id: 'group_2', ta: 'குரூப் 2 முதல்நிலை (Code 495)', en: 'Group II Prelims (Code 495)' },
                { id: 'group_2a', ta: 'குரூப் 2A முதல்நிலை (Code 495)', en: 'Group IIA Prelims (Code 495)' },
                { id: 'group_1', ta: 'குரூப் 1 முதல்நிலை (Code 497)', en: 'Group I Prelims (Code 497)' },
              ] as const).map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => setSelectedExamId(ex.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    selectedExamId === ex.id
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-950/70 text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {lang === 'en' ? ex.en : ex.ta}
                </button>
              ))}
              <button
                onClick={() => setProvisionalMode((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  provisionalMode
                    ? 'bg-indigo-600 text-white border-indigo-400'
                    : 'bg-slate-950/70 text-emerald-300 border-emerald-500/40 hover:border-emerald-400'
                }`}
              >
                {provisionalMode
                  ? t('தற்காலிகப் பயிற்சி முறை (Provisional: High-Confidence)', 'Provisional Practice (High-Confidence Auto-Proposed)')
                  : t('உறுதிப்படுத்தப்பட்ட முறை (Reviewed Only)', 'Confirmed Mode (Reviewed Only)')}
              </button>
            </div>
          </div>

          <div className="space-y-6">
            {examSubjects
              .filter((sub) => !sub.exam_ids || sub.exam_ids.length === 0 || sub.exam_ids.includes(selectedExamId))
              .map((sub) => (
              <div key={sub.id} className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <h3 className="text-lg font-bold text-white">
                      {lang === 'en' ? sub.title_en : sub.title_ta}
                    </h3>
                    <p className="text-xs text-slate-400 font-mono">
                      {lang === 'en' ? sub.title_ta : sub.title_en}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                    <Link
                      href={`/learner/practice?nodeId=${sub.id}&examId=${selectedExamId}&provisional=${provisionalMode}&type=subject&title=${encodeURIComponent(lang === 'en' ? sub.title_en : sub.title_ta)}`}
                      prefetch={false}
                      className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs transition-all"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>{t('முழுப் பகுதி பயிற்சி', 'Practice All')}</span>
                    </Link>

                    <button
                      onClick={() =>
                        handleLaunchExam(
                          sub.id,
                          `${sub.title_ta} - முழுத் தேர்வு`,
                          `${sub.title_en} - Full Test`
                        )
                      }
                      disabled={launchingNodeId === sub.id}
                      className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-all shadow-lg shadow-amber-500/20 cursor-pointer disabled:opacity-50"
                    >
                      <Timer className="w-3.5 h-3.5" />
                      <span>
                        {launchingNodeId === sub.id
                          ? t('தயாராகிறது...', 'Preparing...')
                          : t('முழுப் பகுதி தேர்வு (Timed)', 'Full Part Test')}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Units List with Expandable Topics */}
                <div className="space-y-3">
                  {sub.children?.map((unit) => {
                    const topics = (unit.children || []).filter(
                      (tp) => !tp.exam_ids || tp.exam_ids.length === 0 || tp.exam_ids.includes(selectedExamId)
                    );
                    const isUnitExpanded = !!expandedUnits[unit.id];

                    return (
                      <div
                        key={unit.id}
                        className="rounded-2xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 transition-all overflow-hidden"
                      >
                        <div className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <div
                            className="space-y-1 flex-1 cursor-pointer"
                            onClick={() => toggleUnit(unit.id)}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-slate-900 text-amber-400/90 border border-slate-800 font-bold">
                                {unit.level.toUpperCase()}
                              </span>
                              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                                {isUnitExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                {topics.length} {t('தலைப்புகள்', 'Topics')}
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-slate-100">
                              {lang === 'en' ? unit.title_en : unit.title_ta}
                            </h4>
                            <p className="text-xs text-slate-400 leading-relaxed">
                              {lang === 'en' ? unit.title_ta : unit.title_en}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <Link
                              href={`/learner/practice?nodeId=${unit.id}&examId=${selectedExamId}&provisional=${provisionalMode}&type=unit&title=${encodeURIComponent(lang === 'en' ? unit.title_en : unit.title_ta)}`}
                              prefetch={false}
                              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition-all"
                            >
                              <Sparkles className="w-3 h-3 text-amber-400" />
                              <span>{t('அலகு பயிற்சி', 'Practice Unit')}</span>
                            </Link>

                            <button
                              onClick={() =>
                                handleLaunchExam(
                                  unit.id,
                                  `${unit.title_ta} - அலகு தேர்வு`,
                                  `${unit.title_en} - Unit Test`
                                )
                              }
                              disabled={launchingNodeId === unit.id}
                              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                            >
                              <Timer className="w-3 h-3" />
                              <span>
                                {launchingNodeId === unit.id
                                  ? '...'
                                  : t('அலகு தேர்வு (Unit Test)', 'Unit Test')}
                              </span>
                            </button>
                          </div>
                        </div>

                        {/* Expandable Topics inside the Unit */}
                        {isUnitExpanded && topics.length > 0 && (
                          <div className="px-4 pb-4 pt-2 border-t border-slate-800/70 bg-slate-900/40 space-y-2">
                            {topics.map((topic) => {
                              const subtopics = topic.children || [];
                              return (
                                <div
                                  key={topic.id}
                                  className="rounded-xl bg-slate-950/80 border border-slate-800/70 hover:border-indigo-500/40 transition-all overflow-hidden"
                                >
                                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3">
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <p className="text-xs font-semibold text-slate-200">
                                          {lang === 'en' ? topic.title_en : topic.title_ta}
                                        </p>
                                        {topic.node_origin === 'editorial_practice' && (
                                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 shrink-0">
                                            {t('கூடுதல் பயிற்சி', 'Editorial')}
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-[11px] text-slate-500 truncate">
                                        {lang === 'en' ? topic.title_ta : topic.title_en}
                                      </p>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      <Link
                                        href={`/learner/practice?nodeId=${topic.id}&examId=${selectedExamId}&provisional=${provisionalMode}&type=topic&title=${encodeURIComponent(lang === 'en' ? topic.title_en : topic.title_ta)}`}
                                        prefetch={false}
                                        className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-semibold transition-all"
                                      >
                                        <Sparkles className="w-3 h-3 text-amber-400" />
                                        <span>{t('பயிற்சி', 'Practice')}</span>
                                      </Link>

                                      <button
                                        onClick={() =>
                                          handleLaunchExam(
                                            topic.id,
                                            `${topic.title_ta} - தலைப்புத் தேர்வு`,
                                            `${topic.title_en} - Topic Test`
                                          )
                                        }
                                        disabled={launchingNodeId === topic.id}
                                        className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-indigo-600/25 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 text-[11px] font-bold transition-all cursor-pointer disabled:opacity-50"
                                      >
                                        <Play className="w-3 h-3" />
                                        <span>
                                          {launchingNodeId === topic.id
                                            ? '...'
                                            : t('தலைப்புத் தேர்வு', 'Topic Test')}
                                        </span>
                                      </button>
                                    </div>
                                  </div>

                                  {subtopics.length > 0 && (
                                    <div className="px-3 pb-2.5 pt-1.5 border-t border-slate-800/50 bg-slate-900/30 space-y-1.5">
                                      {subtopics.map((st) => (
                                        <div
                                          key={st.id}
                                          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pl-3 py-1.5 border-l-2 border-indigo-500/30"
                                        >
                                          <div className="min-w-0">
                                            <p className="text-[11px] font-medium text-slate-300">
                                              {lang === 'en' ? st.title_en : st.title_ta}
                                            </p>
                                            <p className="text-[10px] text-slate-500 truncate">
                                              {lang === 'en' ? st.title_ta : st.title_en}
                                            </p>
                                          </div>
                                          <div className="flex items-center gap-1.5 shrink-0">
                                            <Link
                                              href={`/learner/practice?nodeId=${st.id}&examId=${selectedExamId}&provisional=${provisionalMode}&type=subtopic&title=${encodeURIComponent(lang === 'en' ? st.title_en : st.title_ta)}`}
                                              prefetch={false}
                                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold"
                                            >
                                              {t('பயிற்சி', 'Practice')}
                                            </Link>
                                            <button
                                              onClick={() =>
                                                handleLaunchExam(
                                                  st.id,
                                                  `${st.title_ta} - தேர்வு`,
                                                  `${st.title_en} - Test`
                                                )
                                              }
                                              disabled={launchingNodeId === st.id}
                                              className="px-2 py-1 rounded bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white text-[10px] font-bold cursor-pointer disabled:opacity-50"
                                            >
                                              {launchingNodeId === st.id ? '...' : t('தேர்வு', 'Test')}
                                            </button>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
