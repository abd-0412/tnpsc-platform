'use client';

import { useState, useEffect, useCallback, useMemo } from'react';
import Link from'next/link';
import { useLanguage } from'@/context/LanguageContext';
import {
  Zap,
  Timer,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ArrowRight,
  Sparkles,
  BookOpen,
  Play,
  Trophy,
} from'lucide-react';

interface DrillQuestion {
  id: string;
  subject?: string;
  syllabus?: {
  subject_id?: string;
  node_title?: string;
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
  };
  source?: {
  book?: string;
  term?: string;
  page_number?: number;
  };
  tags?: string[];
}

const DRILL_TOPICS = [
  {
  id:'all',
  ta:'கலப்பு விரைவுத் தேர்வு (15 Qs)',
  en:'Mixed Rapid-Fire (15 Qs)',
  descTa:'அனைத்துப் பாடங்களிலிருந்தும் 5 நிமிட வேகப் பயிற்சி',
  descEn:'5-minute speed sprint across all TNPSC subjects',
  },
  {
  id:'general_tamil',
  ta:'பொதுத்தமிழ் (திருக்குறள் / இலக்கணம்)',
  en:'General Tamil (Thirukkural & Grammar)',
  descTa:'திருக்குறள், சொல்லும் பொருளும், ஆசிரியர் – நூல்',
  descEn:'Thirukkural, vocabulary, grammar & scholars',
  },
  {
  id:'indian_polity',
  ta:'இந்திய அரசியலமைப்பு (Polity)',
  en:'Indian Polity & Articles',
  descTa:'சட்டப்பிரிவுகள், திருத்தங்கள் & ஆளுமை',
  descEn:'Constitutional articles, amendments & governance',
  },
  {
  id:'aptitude',
  ta:'கணிதம் & திறனறிவு (Aptitude)',
  en:'Aptitude Speed Drill',
  descTa:'எளிய கணிதம் & தர்க்க வினாக்கள்',
  descEn:'Quick quantitative & reasoning problems',
  },
  {
  id:'unit_8',
  ta:'அலகு 8: தமிழக வரலாறு & பண்பாடு',
  en:'Unit 8: TN History & Culture',
  descTa:'சங்க காலம் முதல் சுதந்திரப் போராட்டம் வரை',
  descEn:'Sangam age, literature & freedom movement in TN',
  },
];

function getQuestionText(q: DrillQuestion, lang:'ta'|'en'): string {
  const subj = (q.syllabus?.subject_id ||'').toLowerCase();
  const useLang = subj.includes('tamil') ?'ta': lang;
  const obj = q.texts?.[useLang] || q.texts?.ta || q.texts?.en || {};
  return obj.question || obj.blocks?.[0]?.content ||'Question unavailable';
}

function getOptions(q: DrillQuestion, lang:'ta'|'en'): Array<{ id: string; text: string }> {
  const subj = (q.syllabus?.subject_id ||'').toLowerCase();
  const useLang = subj.includes('tamil') ?'ta': lang;
  const obj = q.texts?.[useLang] || q.texts?.ta || q.texts?.en || {};
  const opts = obj.options;
  if (!opts) return [];
  if (Array.isArray(opts)) {
  return opts.map((o: any) => ({ id: String(o.id ||''), text: String(o.text || o.content ||'') }));
  }
  if (typeof opts ==='object') {
  return Object.entries(opts).map(([k, v]) => ({
  id: k,
  text: typeof v ==='string'? v : String((v as any)?.text ||''),
  }));
  }
  return [];
}

function getExplanationText(q: DrillQuestion, lang:'ta'|'en'): string {
  const subj = (q.syllabus?.subject_id ||'').toLowerCase();
  const useLang = subj.includes('tamil') ?'ta': lang;
  const obj = q.texts?.[useLang] || q.texts?.ta || q.texts?.en || {};
  return obj.explanation ||'';
}

export default function RapidFireDrillsPage() {
  const { lang, t } = useLanguage();

  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [smartMode, setSmartMode] = useState<'all'|'unseen'|'wrong'>('unseen');
  const [phase, setPhase] = useState<'lobby'|'active'|'summary'>('lobby');
  const [loading, setLoading] = useState(false);

  const [questions, setQuestions] = useState<DrillQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(300); // 5 minutes

  const startDrill = useCallback(async () => {
  setLoading(true);
  try {
  const params = new URLSearchParams();
  if (selectedTopic !=='all') params.set('subject', selectedTopic);
  if (smartMode !=='all') params.set('smartMode', smartMode);
  params.set('limit','15');

  const res = await fetch(`/api/learner/practice?${params.toString()}`);
  const data = await res.json();
  const fetched: DrillQuestion[] = data.questions || [];

  if (fetched.length === 0) {
  alert(
  lang ==='ta'
  ?'இந்தப் பிரிவில் வினாக்கள் இல்லை."All Questions"அல்லது வேறு தலைப்பைத் தேர்ந்தெடுக்கவும்.'
  :'No questions found for this filter. Try switching to All Questions or another topic.'
  );
  setLoading(false);
  return;
  }

  setQuestions(fetched);
  setCurrentIdx(0);
  setSelectedOpt(null);
  setCorrectCount(0);
  setWrongCount(0);
  setSecondsLeft(300);
  setPhase('active');
  } catch (err) {
  console.error('Failed to start drill:', err);
  } finally {
  setLoading(false);
  }
  }, [selectedTopic, smartMode, lang]);

  // 5-minute countdown timer
  useEffect(() => {
  if (phase !=='active') return;
  if (secondsLeft <= 0) {
  setPhase('summary');
  return;
  }
  const timer = setInterval(() => {
  setSecondsLeft((s) => s - 1);
  }, 1000);
  return () => clearInterval(timer);
  }, [phase, secondsLeft]);

  const currentQ = questions[currentIdx];
  const options = useMemo(() => (currentQ ? getOptions(currentQ, lang) : []), [currentQ, lang]);

  const handleTapOption = (optId: string) => {
  if (selectedOpt !== null || !currentQ) return;
  setSelectedOpt(optId);
  if (optId === currentQ.answer?.correct_option_id) {
  setCorrectCount((c) => c + 1);
  } else {
  setWrongCount((w) => w + 1);
  }
  };

  const handleNext = () => {
  if (currentIdx + 1 >= questions.length) {
  setPhase('summary');
  } else {
  setCurrentIdx((i) => i + 1);
  setSelectedOpt(null);
  }
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const totalAnswered = correctCount + wrongCount;
  const accuracy = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;

  if (phase ==='lobby') {
  return (
  <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6 pb-4">
  <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-amber-950/40 via-slate-900 to-indigo-950/40 border border-amber-500/30 space-y-2">
  <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
  <Zap className="w-4 h-4 fill-amber-400"/>
  <span>{t('5-நிமிட விரைவுப் பயிற்சி','5-Minute Rapid-Fire Micro-Drill')}</span>
  </div>
  <h1 className="text-xl sm:text-3xl font-black text-white font-tamil">
  {t('தினசரி வேகப் பயிற்சி (15 வினாக்கள் • 5 நிமிடம்)','Daily Speed Sprint (15 Questions • 5 Mins)')}
  </h1>
  <p className="text-xs sm:text-sm text-slate-300 font-tamil">
  {t(
'ஓய்வு நேரத்தில் அல்லது பயணத்தில் வேகமாக 15 வினாக்கள் பயிற்சி செய்யுங்கள்.',
'Fast, distraction-free 15-question sprint built for quick mobile or desktop practice.'
  )}
  </p>
  </div>

  {/* Smart Filter */}
  <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
  {[
  { id:'unseen', ta:'புதிய வினாக்கள் மட்டும்', en:'Unseen Only'},
  { id:'wrong', ta:'தவறு செய்தவை மட்டும்', en:'Wrong / Traps Only'},
  { id:'all', ta:'அனைத்து வினாக்கள்', en:'All Questions'},
  ].map((m) => (
  <button
  key={m.id}
  onClick={() => setSmartMode(m.id as'all'|'unseen'|'wrong')}
  className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition cursor-pointer ${
  smartMode === m.id
  ?'bg-amber-500/20 text-amber-300 border-amber-500/50'
  :'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
  }`}
  >
  {lang ==='ta'? m.ta : m.en}
  </button>
  ))}
  </div>

  {/* Topic Cards */}
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
  {DRILL_TOPICS.map((topic) => {
  const active = selectedTopic === topic.id;
  return (
  <button
  key={topic.id}
  onClick={() => setSelectedTopic(topic.id)}
  className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
  active
  ?'bg-indigo-600/20 border-indigo-500 shadow-lg shadow-indigo-600/10'
  :'bg-slate-900/80 border-slate-800 hover:border-slate-700'
  }`}
  >
  <div className="flex items-center justify-between gap-2">
  <h3 className="text-sm font-bold text-white font-tamil">
  {lang ==='ta'? topic.ta : topic.en}
  </h3>
  {active && <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0"/>}
  </div>
  <p className="text-xs text-slate-400 mt-1 font-tamil">
  {lang ==='ta'? topic.descTa : topic.descEn}
  </p>
  </button>
  );
  })}
  </div>

  <button
  onClick={startDrill}
  disabled={loading}
  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/20 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
  >
  <Play className="w-4 h-4 fill-slate-950"/>
  <span>{loading ? t('தயாராகிறது...','Loading Drill...') : t('5-நிமிட பயிற்சியைத் தொடங்கு','Start 5-Min Drill')}</span>
  </button>
  </div>
  );
  }

  if (phase ==='summary') {
  const timeUsed = 300 - secondsLeft;
  return (
  <div className="max-w-lg mx-auto my-8 p-8 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-6 shadow-2xl">
  <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center mx-auto">
  <Trophy className="w-8 h-8 text-amber-400"/>
  </div>
  <div>
  <h2 className="text-2xl font-black text-white font-tamil">
  {t('விரைவுப் பயிற்சி முடிந்தது!','Sprint Complete!')}
  </h2>
  <p className="text-xs text-slate-400 mt-1">
  {Math.floor(timeUsed / 60)}m {timeUsed % 60}s • {totalAnswered}/{questions.length} {t('வினாக்கள்','Questions')}
  </p>
  </div>

  <div className="grid grid-cols-3 gap-3">
  <div className="p-3 rounded-2xl bg-emerald-950/30 border border-emerald-500/30">
  <span className="text-[10px] text-emerald-300 uppercase font-bold block">{t('சரி','Correct')}</span>
  <span className="text-2xl font-black text-emerald-400 font-mono">{correctCount}</span>
  </div>
  <div className="p-3 rounded-2xl bg-rose-950/30 border border-rose-500/30">
  <span className="text-[10px] text-rose-300 uppercase font-bold block">{t('தவறு','Wrong')}</span>
  <span className="text-2xl font-black text-rose-400 font-mono">{wrongCount}</span>
  </div>
  <div className="p-3 rounded-2xl bg-indigo-950/30 border border-indigo-500/30">
  <span className="text-[10px] text-indigo-300 uppercase font-bold block">{t('துல்லியம்','Accuracy')}</span>
  <span className="text-2xl font-black text-indigo-300 font-mono">{accuracy}%</span>
  </div>
  </div>

  <div className="flex flex-col sm:flex-row gap-3">
  <button
  onClick={startDrill}
  className="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
  >
  <RotateCcw className="w-4 h-4"/>
  <span>{t('மீண்டும் ஒரு Drill','Another 5-Min Drill')}</span>
  </button>
  <Link
  href="/learner"
  className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-2"
  >
  <span>{t('முகப்பு செல்ல','Back to Home')}</span>
  </Link>
  </div>
  </div>
  );
  }

  return (
  <div className="max-w-3xl mx-auto space-y-5 pb-16">
  {/* Top Bar */}
  <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3">
  <div className="flex items-center gap-3">
  <span className="text-xs font-mono font-bold text-indigo-400">
  Q {currentIdx + 1} / {questions.length}
  </span>
  <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-mono font-bold"><CheckCircle2 className="w-3.5 h-3.5" />{correctCount}</span>
  <span className="inline-flex items-center gap-1 text-xs text-rose-400 font-mono font-bold"><XCircle className="w-3.5 h-3.5" />{wrongCount}</span>
  </div>

  <div
  className={`flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-xs font-bold border ${
  secondsLeft <= 60
  ?'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
  :'bg-amber-500/15 text-amber-300 border-amber-500/30'
  }`}
  >
  <Timer className="w-3.5 h-3.5"/>
  <span>
  {String(mins).padStart(2,'0')}:{String(secs).padStart(2,'0')}
  </span>
  </div>
  </div>

  {/* Question Card */}
  {currentQ && (
  <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-5 shadow-xl">
  {currentQ.source?.book && (
  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-lg">
  <BookOpen className="w-3.5 h-3.5"/>
  <span>{currentQ.source.book}</span>
  </div>
  )}

  <h2 className="text-base sm:text-lg font-bold text-white leading-relaxed font-tamil">
  {getQuestionText(currentQ, lang)}
  </h2>

  <div className="space-y-2.5">
  {options.map((opt) => {
  const isCorrectOpt = opt.id === currentQ.answer?.correct_option_id;
  const isSelected = opt.id === selectedOpt;
  const revealed = selectedOpt !== null;

  let btnStyle ='bg-slate-800/80 border-slate-700 text-slate-200 hover:border-indigo-500/60';
  if (revealed) {
  if (isCorrectOpt) {
  btnStyle ='bg-emerald-950/50 border-emerald-500 text-emerald-200';
  } else if (isSelected) {
  btnStyle ='bg-rose-950/50 border-rose-500 text-rose-200';
  } else {
  btnStyle ='bg-slate-900/50 border-slate-800 text-slate-500';
  }
  }

  return (
  <button
  key={opt.id}
  onClick={() => handleTapOption(opt.id)}
  disabled={revealed}
  className={`w-full p-3.5 rounded-xl border text-left text-xs sm:text-sm font-medium flex items-center justify-between gap-3 transition cursor-pointer ${btnStyle}`}
  >
  <span className="font-tamil leading-relaxed">
  <strong className="font-mono uppercase mr-2">{opt.id}.</strong>
  {opt.text}
  </span>
  {revealed && isCorrectOpt && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0"/>}
  {revealed && isSelected && !isCorrectOpt && <XCircle className="w-4 h-4 text-rose-400 shrink-0"/>}
  </button>
  );
  })}
  </div>

  {selectedOpt !== null && (
  <div className="space-y-4 pt-2 border-t border-slate-800">
  {getExplanationText(currentQ, lang) && (
  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 font-tamil leading-relaxed">
  <span className="font-bold text-indigo-400 block mb-1">
  {t('விளக்கம்:','Explanation:')}
  </span>
  {getExplanationText(currentQ, lang)}
  </div>
  )}

  <button
  onClick={handleNext}
  className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition"
  >
  <span>
  {currentIdx + 1 >= questions.length
  ? t('முடிவுகளைப் பார்','Finish & View Score')
  : t('அடுத்த வினா','Next Question')}
  </span>
  <ArrowRight className="w-4 h-4"/>
  </button>
  </div>
  )}
  </div>
  )}
  </div>
  );
}

