'use client';

import { useState, useRef, useEffect, useCallback, useMemo, Suspense } from'react';
import { useSearchParams, useRouter } from'next/navigation';
import Link from'next/link';
import { normalizeOptionId, isMatchingOption } from '@/lib/option-utils';
import { useLanguage } from'@/context/LanguageContext';
import {
  Sparkles,
  Flame,
  CheckCircle2,
  XCircle,
  RotateCcw,
  BookOpen,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  Award,
  Filter,
  Check,
  Languages
} from'lucide-react';

interface QuestionOption {
  id: string;
  text: string;
}

interface QuestionItem {
  id: string;
  kind?: string;
  difficulty?: string;
  subject?: string;
  previous_year?: {
  is_pyq?: boolean;
  is_previous_year?: boolean;
  pyq_verification_status?: string;
  exam_name?: string;
  year?: string | number;
  };
  texts: {
  ta: {
  question?: string;
  options?: any;
  explanation?: string;
  blocks?: Array<{ type: string; content: string }>;
  };
  en?: {
  question?: string;
  options?: any;
  explanation?: string;
  blocks?: Array<{ type: string; content: string }>;
  };
  };
  answer: {
  correct_option_id: string;
  correct_key?: string;
  };
  syllabus?: {
  subject_id?: string;
  standard?: number;
  node_id?: string;
  node_title?: string;
  };
  source?: {
  book?: string;
  term?: string;
  unit?: string;
  page_number?: number;
  citation?: string;
  };
  tags?: string[];
  is_in_vault?: boolean;
}

function isTamilSubject(q: QuestionItem): boolean {
  const subj = (q.syllabus?.subject_id || q.subject ||'').toLowerCase();
  const title = (q.syllabus?.node_title ||'').toLowerCase();
  const tags = (q.tags || []).map((t) => t.toLowerCase());
  return (
  subj.includes('tamil') ||
  subj ==='general_tamil'||
  title.includes('தமிழ்') ||
  title.includes('இலக்கியம்') ||
  title.includes('இலக்கணம்') ||
  title.includes('திருக்குறள்') ||
  tags.some((t) => t.includes('tamil'))
  );
}

function getQuestionContent(q: QuestionItem, lang:'ta'|'en'): string {
  // If the question is General Tamil / Tamil literature, keep Tamil text
  if (isTamilSubject(q)) {
  const textObj = q.texts?.ta || q.texts?.en || {};
  return textObj.question || textObj.blocks?.[0]?.content ||'வினா உரை இல்லை';
  }

  // For General Studies / Aptitude / Polity / History / Science:
  const textObj = q.texts?.[lang] || q.texts?.ta || q.texts?.en || {};
  if (textObj.question) return textObj.question;
  if (textObj.blocks?.[0]?.content) return textObj.blocks[0].content;
  return'வினா உரை இல்லை (Question text unavailable)';
}

function getOptionsArray(q: QuestionItem, lang:'ta'|'en'): QuestionOption[] {
  const useLang = isTamilSubject(q) ?'ta': lang;
  const textObj = q.texts?.[useLang] || q.texts?.ta || q.texts?.en || {};
  const opts = textObj.options;
  if (!opts) return [];

  if (Array.isArray(opts)) {
  return opts.map((o: any, i: number) => ({
  id: normalizeOptionId(o.id, i),
  text: String(o.text || o.content ||''),
  }));
  }

  if (typeof opts ==='object') {
  return Object.entries(opts).map(([key, val]) => ({
  id: normalizeOptionId(key),
  text: typeof val ==='string'? val : String((val as any)?.text ||''),
  }));
  }

  return [];
}

function getExplanation(q: QuestionItem, lang:'ta'|'en'): string {
  const useLang = isTamilSubject(q) ?'ta': lang;
  const textObj = q.texts?.[useLang] || q.texts?.ta || q.texts?.en || {};
  return textObj.explanation || (lang ==='en'?'No explanation provided.':'விளக்கம் சேர்க்கப்படவில்லை.');
}

function PracticeSession() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { lang, setLang, t } = useLanguage();

  const nodeIdParam = searchParams.get('nodeId') ||'';
  const examIdParam = searchParams.get('examId') || searchParams.get('exam') || '';
  const provisionalParam = searchParams.get('provisional') ==='true';
  const nodeTitleParam = searchParams.get('title') ||'';
  const initialSmartMode = searchParams.get('smartMode');

  // Filter States
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [pyqOnly, setPyqOnly] = useState<boolean>(false);
  const [smartMode, setSmartMode] = useState<'all'|'unseen'|'wrong'>(
  initialSmartMode ==='unseen'|| initialSmartMode ==='wrong'? initialSmartMode :'all'
  );
  const [limitChoice, setLimitChoice] = useState<string>(() => {
    const requested = searchParams.get('limit');
    return requested && ['10', '25', '50', '84', '100', 'all'].includes(requested) ? requested : nodeIdParam ? 'all' : '50';
  });

  // Session States
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAnswerRevealed, setIsAnswerRevealed] = useState(false);
  const [vaultMap, setVaultMap] = useState<Record<string, boolean>>({});
  const [vaultLoading, setVaultLoading] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Performance tally
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [answeredMap, setAnsweredMap] = useState<Record<string, { selected: string; isCorrect: boolean }>>({});
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [palettePage, setPalettePage] = useState(0);
  const answeredIds = useRef(new Set<string>());


  const [practiceError, setPracticeError] = useState('');
  const pendingHistory = useRef(new Set<Promise<void>>());
  const latestRequest = useRef(0);
  const practiceRequest = useRef<AbortController | null>(null);

  // Fetch practice questions from dedicated API
  const loadQuestions = useCallback(async () => {
  const requestId = ++latestRequest.current;
  practiceRequest.current?.abort();
  const controller = new AbortController();
  practiceRequest.current = controller;
  setPracticeError('');
  setLoading(true);
  setSessionCompleted(false);
  setCurrentIndex(0);
  setSelectedOption(null);
  setIsAnswerRevealed(false);
  setCorrectCount(0);
  setWrongCount(0);
  setAnsweredMap({});
  answeredIds.current.clear();
  setPalettePage(0);

  try {
  const params = new URLSearchParams();
  if (nodeIdParam) params.set('nodeId', nodeIdParam);
  if (examIdParam) params.set('examId', examIdParam);
  if (provisionalParam) params.set('provisional', 'true');
  if (selectedSubject !=='all') params.set('subject', selectedSubject);
  if (selectedClass !=='all') params.set('class', selectedClass);
  if (selectedDifficulty !=='all') params.set('difficulty', selectedDifficulty);
  if (pyqOnly) params.set('pyqOnly','true');
  if (smartMode !=='all') params.set('smartMode', smartMode);
  params.set('limit', limitChoice);

  await Promise.all(pendingHistory.current);
  if (controller.signal.aborted) return;
  const res = await fetch(`/api/learner/practice?${params.toString()}`, {signal: controller.signal});
  const data = await res.json();

  if (requestId !== latestRequest.current) return;
  if (!res.ok) throw new Error(data.error);
  const qList: QuestionItem[] = data.questions || [];
  setQuestions(qList);

  // Prepopulate mistake vault bookmark state
  const initialVault: Record<string, boolean> = {};
  qList.forEach((q) => {
  if (q.is_in_vault) initialVault[q.id] = true;
  });
  setVaultMap(initialVault);
  } catch (err) {
  if (requestId !== latestRequest.current) return;
  setQuestions([]);
  setPracticeError('Could not load practice. Please retry.');
  console.error('Failed to load practice questions:', err);
  } finally {
  if (requestId === latestRequest.current) setLoading(false);
  }
  }, [nodeIdParam, examIdParam, provisionalParam, selectedSubject, selectedClass, selectedDifficulty, pyqOnly, smartMode, limitChoice]);

  useEffect(() => {
  loadQuestions();
  return () => { practiceRequest.current?.abort(); latestRequest.current++; };
  }, [loadQuestions]);

  const currentQ = questions[currentIndex];

  // Options memoization for current question
  const options = useMemo(() => {
  if (!currentQ) return [];
  return getOptionsArray(currentQ, lang);
  }, [currentQ, lang]);

  // Handle option selection
  const handleSelectOption = (optId: string) => {
  if (isAnswerRevealed || !currentQ || loading || sessionCompleted || answeredIds.current.has(currentQ.id)) return;
  answeredIds.current.add(currentQ.id);

  const pending = fetch('/api/learner/practice', {
    method: 'POST', keepalive: true,
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({questionId: currentQ.id}),
  }).then(response => {
    if (!response.ok) throw new Error('History write failed');
  }).catch(() => setPracticeError('History not saved. This question may appear again.'))
    .finally(() => pendingHistory.current.delete(pending));
  pendingHistory.current.add(pending);
  setSelectedOption(optId);
  setIsAnswerRevealed(true);

  const isCorrect = isMatchingOption(currentQ.answer?.correct_option_id || currentQ.answer?.correct_key, optId);
  if (isCorrect) {
  setCorrectCount((c) => c + 1);
  } else {
  setWrongCount((w) => w + 1);
  }

  setAnsweredMap((prev) => ({
  ...prev,
  [currentQ.id]: { selected: optId, isCorrect },
  }));
  };

  const jumpTo = (index: number) => {
    if (index < 0 || index >= questions.length) return;
    setCurrentIndex(index);
    const answer = answeredMap[questions[index].id];
    setSelectedOption(answer?.selected ?? null);
    setIsAnswerRevealed(!!answer);
    setPaletteOpen(false);
  };
  const finish = () => {
    const skipped = questions.length - answeredIds.current.size;
    if (skipped > 0 && !window.confirm('Finish with ' + skipped + ' unanswered questions?')) return;
    setSessionCompleted(true);
  };
  const handleNext = () => currentIndex < questions.length - 1 ? jumpTo(currentIndex + 1) : finish();
  const handlePrev = () => jumpTo(currentIndex - 1);

  // Toggle Mistake Vault Bookmark
  const handleToggleVault = async (questionId: string) => {
  if (vaultLoading) return;
  setVaultLoading(true);

  const isCurrentlySaved = !!vaultMap[questionId];
  try {
  if (isCurrentlySaved) {
  // Remove from vault
  const res = await fetch(`/api/learner/mistakes?question_id=${encodeURIComponent(questionId)}`, {
  method:'DELETE',
  });
  if (!res.ok) throw new Error('Bookmark update failed');
  if (res.ok) {
  setVaultMap((prev) => ({ ...prev, [questionId]: false }));
  }
  } else {
  // Add to vault
  const res = await fetch('/api/learner/mistakes', {
  method:'POST',
  headers: {'Content-Type':'application/json'},
  body: JSON.stringify({ question_id: questionId }),
  });
  if (!res.ok) throw new Error('Bookmark update failed');
  if (res.ok) {
  setVaultMap((prev) => ({ ...prev, [questionId]: true }));
  }
  }
  } catch (err) {
  setPracticeError('Mistake Vault could not be updated. Please retry.');
  } finally {
  setVaultLoading(false);
  }
  };

  // Keyboard shortcut listener
  useEffect(() => {
  const handleKeyDown = (e: KeyboardEvent) => {
  // Don't trigger if user is typing in an input
  if (loading || sessionCompleted || paletteOpen || e.ctrlKey || e.altKey || e.metaKey || (e.target as HTMLElement)?.closest('input,textarea,select,button,[contenteditable=true]')) {
  return;
  }

  if (e.key ==='ArrowRight') {
  e.preventDefault();
  if (isAnswerRevealed) handleNext();
  } else if (e.key ==='ArrowLeft') {
  e.preventDefault();
  handlePrev();
  } else if (['1','2','3','4'].includes(e.key) && !isAnswerRevealed && options.length > 0) {
  const idx = parseInt(e.key, 10) - 1;
  if (options[idx]) handleSelectOption(options[idx].id);
  } else if (['a','b','c','d'].includes(e.key.toLowerCase()) && !isAnswerRevealed) {
  const letter = e.key.toUpperCase();
  const match = options.find((o) => o.id === letter);
  if (match) handleSelectOption(match.id);
  }
  };

  window.addEventListener('keydown', handleKeyDown);
  return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, isAnswerRevealed, options, questions.length, answeredMap, loading, sessionCompleted, paletteOpen]);

  const totalAttempted = correctCount + wrongCount;
  const accuracyRate = totalAttempted > 0 ? Math.round((correctCount / totalAttempted) * 100) : 0;

  if (loading) {
  return (
  <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
  <div className="w-8 h-8 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin"/>
  <p className="text-xs text-slate-400 font-medium">
  {t('வினா வங்கி ஏற்றப்படுகிறது...','Loading practice questions...')}
  </p>
  </div>
  );
  }

  const activeFilterCount =
    (selectedSubject !== 'all' ? 1 : 0) +
    (selectedClass !== 'all' ? 1 : 0) +
    (selectedDifficulty !== 'all' ? 1 : 0) +
    (pyqOnly ? 1 : 0) +
    (limitChoice !== 'all' ? 1 : 0);

  return (
  <div className="max-w-4xl mx-auto space-y-4 sm:space-y-5 pb-20 lg:pb-6">
  <div className="flex items-center justify-between gap-2 flex-wrap">
    <span className="text-xs text-slate-400">{totalAttempted}/{questions.length} answered</span>
    <button aria-pressed={focusMode} onClick={() => setFocusMode(!focusMode)} className="ui-panel !p-2 text-xs font-semibold">{focusMode ? 'Exit focus' : 'Focus mode'}</button>
  </div>
  {/* Top Header & Collapsible Filter Bar */}
  <div className={focusMode ? 'hidden' : 'ui-panel space-y-3 sm:space-y-4'}>
  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
  <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
  <Link
  href="/learner/syllabus"
  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors shrink-0 active:scale-95"
  title={t('பாடத்திட்டத்திற்குத் திரும்பு','Back to Syllabus')}
  >
  <ArrowLeft className="w-4 h-4"/>
  </Link>
  <div className="min-w-0 flex-1">
  <span className="text-[10px] uppercase font-mono font-bold text-indigo-400 block leading-none">
  {t('உடனடி பயிற்சி','Practice')}
  </span>
  <h1 className="text-xs sm:text-base font-bold text-white mt-0.5 truncate">
  {nodeTitleParam || t('TNPSC வினா வங்கி','TNPSC Practice Bank')}
  </h1>
  </div>
  </div>

  {/* Quick Metrics + Mobile Filter Toggle */}
  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
  {/* Live Tally Badges */}
  <div className="flex items-center space-x-1.5 px-2 sm:px-3 py-1 rounded-full bg-slate-950 border border-slate-800 text-[11px] sm:text-xs font-semibold">
  <span className="inline-flex items-center gap-0.5 text-emerald-400 font-bold"><CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />{correctCount}</span>
  <span className="text-slate-700">|</span>
  <span className="inline-flex items-center gap-0.5 text-rose-400 font-bold"><XCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5" />{wrongCount}</span>
  <span className="text-slate-700 hidden sm:inline">|</span>
  <span className="text-amber-400 font-bold hidden sm:inline">{accuracyRate}%</span>
  </div>

  {/* Mobile Filter Drawer Toggle */}
  <button
  type="button"
  aria-expanded={filtersOpen}
  onClick={() => setFiltersOpen(!filtersOpen)}
  className={`md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer active:scale-95 ${
  filtersOpen || activeFilterCount > 0
  ? 'bg-indigo-600 text-white border-indigo-500'
  : 'bg-slate-800 text-slate-200 border-slate-700'
  }`}
  >
  <Filter className="w-3.5 h-3.5" />
  <span>{activeFilterCount > 0 ? `${t('வடிகட்டி','Filters')} (${activeFilterCount})` : t('வடிகட்டி','Filters')}</span>
  </button>

  {/* Desktop Language Switch (mobile uses global top bar) */}
  <div className="hidden md:flex items-center p-0.5 bg-slate-800/80 border border-slate-700 rounded-xl text-xs font-semibold">
  <button
  onClick={() => setLang('ta')}
  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
  lang ==='ta'?'bg-indigo-600 text-white':'text-slate-400 hover:text-white'
  }`}
  >
  தமிழ்
  </button>
  <button
  onClick={() => setLang('en')}
  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
  lang ==='en'?'bg-indigo-600 text-white':'text-slate-400 hover:text-white'
  }`}
  >
  English
  </button>
  </div>
  </div>
  </div>

  {/* Active Node Banner */}
  {nodeTitleParam && (
  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 text-xs font-tamil">
  <div className="flex items-center space-x-2 min-w-0">
  <span className="w-2 h-2 rounded-full bg-indigo-400 shrink-0 animate-pulse"/>
  <span className="truncate">
  <strong>{nodeTitleParam}</strong>
  </span>
  <span className="text-indigo-400 font-mono text-[11px] shrink-0 font-bold">
  ({questions.length})
  </span>
  </div>
  <Link
  href="/learner/practice"
  className="inline-flex items-center px-2.5 py-1 rounded-lg bg-indigo-900/60 hover:bg-indigo-900 text-indigo-300 hover:text-white text-[11px] font-bold border border-indigo-700/50 shrink-0 transition"
  >
  <span>{t('முழு வங்கி','All Bank')}</span>
  </Link>
  </div>
  )}

  {/* Smart Zero-Waste Mode Pills (Horizontally scrollable on small mobile) */}
  <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
  {[
  { id:'all', ta:'அனைத்தும்', en:'All'},
  { id:'unseen', ta:'புதியவை (Unseen)', en:'Unseen Only'},
  { id:'wrong', ta:'தவறு செய்தவை', en:'Wrong / Traps'},
  ].map((mode) => (
  <button
  key={mode.id}
  type="button"
  onClick={() => setSmartMode(mode.id as'all'|'unseen'|'wrong')}
  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer border shrink-0 ${
  smartMode === mode.id
  ?'bg-indigo-600 text-white border-indigo-500 shadow-sm shadow-indigo-600/25'
  :'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-slate-200'
  }`}
  >
  {lang ==='ta'? mode.ta : mode.en}
  </button>
  ))}
  </div>

  {/* Filter Dropdowns (Collapsible on mobile, always visible on md+) */}
  <div className={`${filtersOpen ? 'grid' : 'hidden md:grid'} grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3 pt-1`}>
  <div>
  <label className="text-[11px] font-semibold text-slate-400 block mb-1">
  {t('பாடம்','Subject')}
  </label>
  <select
  value={selectedSubject}
  onChange={(e) => setSelectedSubject(e.target.value)}
  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
  >
  <option value="all">{t('அனைத்துப் பாடங்கள் (All Subjects)','All Subjects')}</option>
  <option value="general_tamil">{t('பொதுத்தமிழ் (General Tamil)','General Tamil')}</option>
  <option value="indian_polity">{t('இந்திய அரசியலமைப்பு (Polity)','Indian Polity')}</option>
  <option value="aptitude">{t('கணிதம் & திறனறிவு (Aptitude)','Aptitude & Mental Ability')}</option>
  <option value="unit_8">{t('அலகு 8: தமிழக வரலாறு & பண்பாடு','Unit 8: TN History & Culture')}</option>
  </select>
  </div>

  <div>
  <label className="text-[11px] font-semibold text-slate-400 block mb-1">
  {t('வகுப்பு','Standard')}
  </label>
  <select
  value={selectedClass}
  onChange={(e) => setSelectedClass(e.target.value)}
  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
  >
  <option value="all">{t('அனைத்து வகுப்புகள் (All Standards)','All Standards')}</option>
  <option value="6">{t('6-ஆம் வகுப்பு (6th Standard)','6th Standard')}</option>
  <option value="7">{t('7-ஆம் வகுப்பு (7th Standard)','7th Standard')}</option>
  <option value="8">{t('8-ஆம் வகுப்பு (8th Standard)','8th Standard')}</option>
  <option value="9">{t('9-ஆம் வகுப்பு (9th Standard)','9th Standard')}</option>
  <option value="10">{t('10-ஆம் வகுப்பு (10th Standard)','10th Standard')}</option>
  <option value="11">{t('11-ஆம் வகுப்பு (11th Standard)','11th Standard')}</option>
  <option value="12">{t('12-ஆம் வகுப்பு (12th Standard)','12th Standard')}</option>
  </select>
  </div>

  <div>
  <label className="text-[11px] font-semibold text-slate-400 block mb-1">
  {t('கடினத்தன்மை','Difficulty')}
  </label>
  <select
  value={selectedDifficulty}
  onChange={(e) => setSelectedDifficulty(e.target.value)}
  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
  >
  <option value="all">{t('அனைத்து நிலைகள் (All Levels)','All Levels')}</option>
  <option value="easy">{t('எளியது (Easy)','Easy')}</option>
  <option value="medium">{t('நடுத்தரம் (Medium)','Medium')}</option>
  <option value="hard">{t('கடினம் (Hard)','Hard')}</option>
  </select>
  </div>

  <div>
  <label className="text-[11px] font-semibold text-slate-400 block mb-1">
  {t('வினாக்கள் எண்ணிக்கை','Question Count')}
  </label>
  <select
  value={limitChoice}
  onChange={(e) => setLimitChoice(e.target.value)}
  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-semibold"
  >
  <option value="all">{t('முழுவதும் (அனைத்து வினாக்களும்)','All Questions (Full)')}</option>
  <option value="10">{t('10 வினாக்கள்', '10 Questions')}</option>
  <option value="25">{t('25 வினாக்கள் (Quick 25)','25 Questions')}</option>
  <option value="50">{t('50 வினாக்கள் (Standard 50)','50 Questions')}</option>
  <option value="84">{t('84 வினாக்கள் (முழு அலகு / Iyal)','84 Questions')}</option>
  <option value="100">{t('100 வினாக்கள் (100 Questions)','100 Questions')}</option>
  </select>
  </div>

  <div>
  <label className="text-[11px] font-semibold text-slate-400 block mb-1">
  {t('வினா வடிகட்டி','Question Filter')}
  </label>
  <button
  type="button"
  onClick={() => setPyqOnly(!pyqOnly)}
  className={`w-full py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1.5 cursor-pointer ${
  pyqOnly
  ?'bg-amber-500/20 text-amber-300 border border-amber-500/50 shadow-sm shadow-amber-500/20'
  :'bg-slate-800 border border-slate-700 text-slate-400 hover:text-slate-200'
  }`}
  >
  <Sparkles className={`w-3.5 h-3.5 ${pyqOnly ?'text-amber-400 fill-amber-400':'text-slate-400'}`} />
  <span>{pyqOnly ? t('PYQ மட்டும் (Active)','PYQs Only (Active)') : t('அனைத்து வினாக்கள்','All Questions')}</span>
  </button>
  </div>
  </div>
  </div>

  {practiceError && <div role="alert" className="p-3 text-amber-400">
    {practiceError} <button onClick={loadQuestions} className="underline">Reload practice</button>
  </div>}
  {/* Main Content Area */}
  {practiceError && !questions.length ? null : questions.length === 0 ? (
  <div className="p-12 text-center text-slate-400 text-xs bg-slate-900/80 rounded-3xl border border-slate-800 space-y-4 max-w-lg mx-auto my-8">
  <Sparkles className="w-10 h-10 text-amber-400 mx-auto opacity-70"/>
  <h2 className="text-base font-bold text-white">
  {t('இப்பிரிவில் வினாக்கள் கண்டறியப்படவில்லை','No Questions Found for Selected Filters')}
  </h2>
  <p className="text-slate-400 leading-relaxed">
  {t(
'தேர்ந்தெடுக்கப்பட்ட வடிகட்டிகளுக்கு வினாக்கள் இல்லை. வடிகட்டிகளை மாற்றி முயற்சிக்கவும்.',
'No practice questions match the selected filters. Please reset filters to view all questions.'
  )}
  </p>
  <button
  onClick={() => {
  setSelectedSubject('all');
  setSelectedClass('all');
  setSelectedDifficulty('all');
  setPyqOnly(false);
  setSmartMode('all');
  setLimitChoice('all');
  }}
  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition cursor-pointer"
  >
  {t('அனைத்து வினாக்களையும் காட்டு (Reset Filters)','Reset Filters')}
  </button>
  </div>
  ) : sessionCompleted ? (
  /* Session Completed Congratulatory Screen */
  <div className="p-8 sm:p-10 rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl text-center space-y-6 animate-in zoom-in-95">
  <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
  <Award className="w-8 h-8"/>
  </div>

  <div>
  <h2 className="text-xl sm:text-2xl font-bold text-white">
  {t('பயிற்சி அமர்வு நிறைவடைந்தது!','Practice Session Completed!')}
  </h2>
  <p className="text-xs text-slate-400 mt-1">
  {t('உங்கள் துல்லியத்தை சரிபார்த்து தவறுகளை பெட்டகத்தில் திருத்தவும்.','Check your performance summary and review flagged questions in Mistake Vault.')}
  </p>
  </div>

  <p className="text-sm text-slate-400">{totalAttempted} answered / {questions.length} total | {questions.length-totalAttempted} skipped</p>
  {/* Scorecard Grid */}
  <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
  <span className="text-[10px] text-slate-500 uppercase block">{t('சரியானவை','Correct')}</span>
  <strong className="text-lg text-emerald-400 font-bold">{correctCount}</strong>
  </div>
  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
  <span className="text-[10px] text-slate-500 uppercase block">{t('தவறானவை','Incorrect')}</span>
  <strong className="text-lg text-rose-400 font-bold">{wrongCount}</strong>
  </div>
  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
  <span className="text-[10px] text-slate-500 uppercase block">{t('துல்லியம்','Accuracy')}</span>
  <strong className="text-lg text-amber-400 font-bold">{accuracyRate}%</strong>
  </div>
  </div>

  <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
  <button
  onClick={loadQuestions}
  className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-lg shadow-indigo-600/30 transition cursor-pointer"
  >
  <RotateCcw className="w-4 h-4"/>
  <span>{t('மீண்டும் பயிற்சி செய்','Practice Again')}</span>
  </button>

  <Link
  href="/learner/mistake-vault"
  className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-xs border border-amber-500/30 transition"
  >
  <Flame className="w-4 h-4"/>
  <span>{t('தவறு திருத்த பெட்டகம்','Mistake Vault')}</span>
  </Link>

  <Link
  href="/learner/tests"
  className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition"
  >
  <CheckCircle2 className="w-4 h-4"/>
  <span>{t('நேர மாதிரித் தேர்வு எழுது','Take Timed Mock Test')}</span>
  </Link>
  </div>
  </div>
  ) : (
  /* Interactive Question Card */
  <div className="space-y-4">
  <div className="ui-panel !p-3 flex flex-wrap items-center justify-between gap-2">
    <button aria-expanded={paletteOpen} onClick={() => {setPaletteOpen(!paletteOpen); setPalettePage(Math.floor(currentIndex/60));}} className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-bold">Questions ({totalAttempted}/{questions.length})</button>
    <button onClick={finish} className="rounded-lg bg-indigo-600 text-white px-3 py-2 text-xs font-bold">Finish session</button>
    {paletteOpen && <div className="w-full space-y-2">
      <div className="flex flex-wrap gap-2 text-xs text-slate-400"><span className="text-emerald-400">Correct</span><span className="text-rose-400">Incorrect</span><span>Unanswered</span></div>
      <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5">
        {questions.slice(palettePage*60, palettePage*60+60).map((q, i) => {
          const idx = palettePage*60+i; const result = answeredMap[q.id];
          return <button key={q.id} aria-current={idx===currentIndex?'step':undefined} aria-label={'Question '+(idx+1)+(result ? result.isCorrect?' correct':' incorrect':' unanswered')} onClick={()=>jumpTo(idx)} className={'min-h-9 rounded-lg border text-xs font-semibold '+(idx===currentIndex?'ring-2 ring-indigo-400 ':'')+(result?result.isCorrect?'bg-emerald-500/20 text-emerald-400 border-emerald-500/50':'bg-rose-500/20 text-rose-400 border-rose-500/50':'border-slate-700')}>{idx+1}</button>;
        })}
      </div>
      {questions.length>60 && <div className="flex items-center justify-between text-xs"><button disabled={!palettePage} onClick={()=>setPalettePage(p=>p-1)} className="p-2 disabled:opacity-40">Previous page</button><span>{palettePage+1}/{Math.ceil(questions.length/60)}</span><button disabled={(palettePage+1)*60>=questions.length} onClick={()=>setPalettePage(p=>p+1)} className="p-2 disabled:opacity-40">Next page</button></div>}
    </div>}
  </div>
  {/* Progress Indicator */}
  <div role="progressbar" aria-label="Question position" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={currentIndex + 1} className="w-full h-2 rounded-full overflow-hidden" style={{background: "var(--ui-raised)"}}>
  <div
  className="bg-indigo-500 h-full transition-all duration-300"
  style={{ width:`${((currentIndex + 1) / questions.length) * 100}%`}}
  />
  </div>

  <div className="ui-panel space-y-5 sm:space-y-6">
  {/* Question Counter & Vault Action */}
  <div className="flex items-center justify-between gap-2 text-xs pb-2.5 sm:pb-3 border-b border-slate-800">
  <div className="flex items-center space-x-2 min-w-0">
  <span className="font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20 shrink-0">
  {currentIndex + 1} / {questions.length}
  </span>
  <span className="font-mono text-[10px] text-amber-400 font-semibold hidden sm:inline">
  {currentQ.id}
  </span>
  {(currentQ.previous_year?.is_pyq || currentQ.previous_year?.is_previous_year) && (
  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/40 text-amber-300 font-bold text-[10px] shadow-sm truncate">
  <Sparkles className="w-2.5 h-2.5 text-amber-400 fill-amber-400 shrink-0"/>
  <span className="truncate">
  {currentQ.previous_year?.pyq_verification_status === 'verified' ? (currentQ.previous_year.year ? `PYQ ${currentQ.previous_year.year}` : 'Verified PYQ') : t('சரிபார்க்கப்படாத முந்தைய ஆண்டு வினா', 'Unverified PYQ claim')}
  </span>
  </span>
  )}
  </div>

  {/* Mistake Vault Bookmark Button */}
  <button
  onClick={() => handleToggleVault(currentQ.id)}
  disabled={vaultLoading}
  className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-semibold transition cursor-pointer shrink-0 active:scale-95 ${
  vaultMap[currentQ.id]
  ?'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
  :'bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 border border-slate-700'
  }`}
  title={t('தவறு பெட்டகத்தில் சேர்','Bookmark to Mistake Vault')}
  >
  <Flame className={`w-3.5 h-3.5 ${vaultMap[currentQ.id] ?'text-amber-400 fill-amber-400':'text-slate-400'}`} />
  <span>
  {vaultMap[currentQ.id]
  ? t('சேமிக்கப்பட்டது','Saved')
  : t('சேர்','Save')}
  </span>
  </button>
  </div>

  {/* Question Text */}
  <div className="space-y-2">
  <p className={`ui-reading font-semibold ${isTamilSubject(currentQ) || lang ==='ta'?'font-tamil':''}`}>
  {getQuestionContent(currentQ, lang)}
  </p>
  </div>

  {/* Options List */}
  <div className="space-y-2.5 sm:space-y-3 pt-1">
  {options.map((opt) => {
  const isSelected = selectedOption === opt.id;
  const isCorrectOption = isMatchingOption(currentQ.answer?.correct_option_id || currentQ.answer?.correct_key, opt.id);

  let optionStyle =
'bg-slate-850 hover:bg-slate-800 border-slate-800 text-slate-200 hover:border-slate-700 active:scale-[0.99]';

  if (isAnswerRevealed) {
  if (isCorrectOption) {
  optionStyle ='bg-emerald-500/20 border-emerald-500/60 text-emerald-300 font-bold shadow-lg shadow-emerald-500/10';
  } else if (isSelected) {
  optionStyle ='bg-rose-500/20 border-rose-500/60 text-rose-300 font-semibold';
  } else {
  optionStyle ='bg-slate-900/40 border-slate-800/60 text-slate-500 opacity-60';
  }
  }

  return (
  <button
  key={opt.id}
  type="button"
  aria-pressed={isSelected}
  disabled={isAnswerRevealed}
  onClick={() => handleSelectOption(opt.id)}
  className={`ui-question-option ui-option-text w-full p-3.5 sm:p-4 rounded-xl border text-left transition-colors flex items-center justify-between cursor-pointer gap-3 ${optionStyle}`}
  >
  <div className="flex items-center space-x-3.5 min-w-0 flex-1">
  <span className={`w-8 h-8 rounded-xl border flex items-center justify-center font-black text-xs shrink-0 font-mono transition-colors shadow-sm ${
  isAnswerRevealed && isCorrectOption
  ?'bg-emerald-500 text-slate-950 border-emerald-400'
  : isAnswerRevealed && isSelected
  ?'bg-rose-500 text-white border-rose-400'
  :'bg-slate-900 border-slate-700 text-slate-200'
  }`}>
  {opt.id}
  </span>
  <span className={`text-sm sm:text-base leading-relaxed break-words flex-1 min-w-0 ${isTamilSubject(currentQ) || lang ==='ta'?'font-tamil':''}`}>
  {opt.text}
  </span>
  </div>

  {isAnswerRevealed && isCorrectOption && (
  <div className="flex items-center space-x-1 shrink-0 text-emerald-400 text-xs font-bold font-mono">
  <CheckCircle2 className="w-5 h-5"/>
  <span className="hidden sm:inline">{t('சரியான விடை','Correct')}</span>
  </div>
  )}
  {isAnswerRevealed && isSelected && !isCorrectOption && (
  <div className="flex items-center space-x-1 shrink-0 text-rose-400 text-xs font-bold font-mono">
  <XCircle className="w-5 h-5"/>
  <span className="hidden sm:inline">{t('தவறு','Wrong')}</span>
  </div>
  )}
  </button>
  );
  })}
  </div>

  {/* Instant Solution & Textbook Citation Callout */}
  {isAnswerRevealed && (
  <div className="ui-inset p-4 sm:p-5 space-y-3">
  <div className="flex items-center justify-between gap-2">
  <span className="text-xs font-bold text-amber-400 flex items-center space-x-1.5 min-w-0 truncate">
  <BookOpen className="w-4 h-4 shrink-0"/>
  <span className="truncate">{t('பாடப்புத்தக விளக்கம் (Explanation)','Textbook Citation & Explanation')}</span>
  </span>
  <span className="text-[11px] font-mono font-bold uppercase bg-slate-900 border border-slate-800 px-2.5 py-0.5 rounded-lg text-emerald-400 shrink-0 whitespace-nowrap">
  {t('விடை','Key')}: {currentQ.answer?.correct_option_id}
  </span>
  </div>

  <p className={`ui-explanation text-slate-300 whitespace-pre-line ${isTamilSubject(currentQ) || lang ==='ta'?'font-tamil':''}`}>
  {getExplanation(currentQ, lang)}
  </p>

  {currentQ.source && (currentQ.source.book || currentQ.source.citation) && (
  <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[11px] text-slate-400 font-mono">
  <span className="break-words">
  {t('ஆதாரம்:','Citation:')} {currentQ.source.book || currentQ.source.citation}
  {currentQ.source.page_number ?`(${t('பக்கம்','Page')} ${currentQ.source.page_number})`:''}
  </span>
  {currentQ.difficulty && (
  <span className="text-[10px] text-amber-400 shrink-0">
  {t('நிலை:','Level:')} {currentQ.difficulty}
  </span>
  )}
  </div>
  )}
  </div>
  )}

  {/* Desktop Bottom Navigation Buttons */}
  <div className="hidden md:flex items-center justify-between pt-5 border-t border-slate-800 gap-4">
  <button
  disabled={currentIndex === 0}
  onClick={handlePrev}
  className="inline-flex items-center justify-center space-x-1.5 px-5 py-3 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-sm font-semibold disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer border border-slate-700"
  >
  <ChevronLeft className="w-4 h-4 shrink-0"/>
  <span>{t('முந்தைய','Previous')}</span>
  </button>

  <div className="text-[11px] text-slate-500 font-mono">
  Question <strong className="text-white">{currentIndex + 1}</strong> of {questions.length}
  </div>

  <button
  onClick={handleNext}
  className="inline-flex items-center justify-center space-x-1.5 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-sm font-bold shadow-lg shadow-indigo-600/30 transition cursor-pointer"
  >
  <span>
  {currentIndex === questions.length - 1
  ? t('முடி (Finish)','Finish')
  : t('அடுத்தது (Next)','Next')}
  </span>
  <ChevronRight className="w-4 h-4 shrink-0"/>
  </button>
  </div>
  </div>

  {/* Mobile Sticky Thumb-Zone Action Bar (Fixed above Mobile Bottom Nav) */}
  <div className="md:hidden fixed ui-practice-actions left-0 right-0 z-30 px-3 py-2 bg-slate-950/95 backdrop-blur-md border-t border-slate-800/90 flex items-center gap-2">
  <button
  disabled={currentIndex === 0}
  onClick={handlePrev}
  className="flex-1 inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold border border-slate-700 disabled:opacity-30 active:scale-95 transition"
  >
  <ChevronLeft className="w-4 h-4 shrink-0"/>
  <span>{t('முந்தைய','Prev')}</span>
  </button>
  <span className="text-[11px] font-mono text-slate-400 px-2 shrink-0">
  {currentIndex + 1}/{questions.length}
  </span>
  <button
  onClick={handleNext}
  className="flex-[1.4] inline-flex items-center justify-center gap-1 py-2.5 px-4 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow-lg shadow-indigo-600/30 active:scale-95 transition"
  >
  <span>
  {currentIndex === questions.length - 1
  ? t('முடி','Finish')
  : t('அடுத்தது','Next')}
  </span>
  <ChevronRight className="w-4 h-4 shrink-0"/>
  </button>
  </div>
  </div>
  )}
  </div>
  );
}

export default function PracticePage() {
  return (
  <Suspense fallback={<div className="min-h-screen bg-slate-950"/>}>
  <PracticeSession />
  </Suspense>
  );
}
