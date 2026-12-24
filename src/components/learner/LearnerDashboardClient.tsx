'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, ClipboardList, Flame, Gauge, Layers, Target, Trophy, WifiOff, Zap } from 'lucide-react';
import { ActionLink, MetricCard, NavigationRow, PageHeading, Panel, SectionHeading } from '@/components/ui/PortalDesign';

interface Props {
  profile: any;
  totalAttempts: number;
  avgAccuracy: string;
  avgScore: string;
  dueRevisionsCount: number;
  activeExams: any[];
  resumeAttempt?: {id:string;title_en:string|null;title_ta:string|null} | null;
}
type DailyGoal = {
  currentStreak?: number;
  streakStatus?: string;
  today?: { completedQuestions?: number; targetQuestions?: number; percentage?: number; subjectBreakdown?: { tamil?: number; aptitude?: number; generalStudies?: number } };
};

export default function LearnerDashboardClient({ profile, totalAttempts, avgAccuracy, avgScore, dueRevisionsCount, activeExams, resumeAttempt }: Props) {
  const { lang, t } = useLanguage();
  const [goal, setGoal] = useState<DailyGoal | null>(null);
  const [goalFailed, setGoalFailed] = useState(false);
  const [dateLabel, setDateLabel] = useState('');
  useEffect(() => {
    setDateLabel(new Date().toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'Asia/Kolkata' }));
  }, [lang]);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/learner/daily-goal', { signal: controller.signal })
      .then(async res => { const data = await res.json(); if (!res.ok || data.error) throw new Error('Goal unavailable'); setGoal(data); })
      .catch(error => { if (error.name !== 'AbortError') setGoalFailed(true); });
    return () => controller.abort();
  }, []);
  const today = goal?.today;
  const completed = today?.completedQuestions ?? 0;
  const target = today?.targetQuestions ?? 0;
  const percent = target > 0 ? Math.max(0, Math.min(100, Math.round(completed / target * 100))) : 0;
  const goalDone = target > 0 && completed >= target;
  const name = profile?.full_name;
  const greeting = name ? t(`வணக்கம், ${name}`, `Welcome, ${name}`) : t('வணக்கம்', 'Welcome');
  const count = (n: number) => n.toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN');

  return (
    <div className="ui-page">
      <PageHeading title={greeting} description={dateLabel || t('இன்றைய பயிற்சி', 'Your study space')}
        actions={<ActionLink href="/learner/syllabus" icon={BookOpen}>{t('பாடத்திட்டம்', 'Browse syllabus')}</ActionLink>} />

      <Panel className="flex flex-wrap items-center gap-4">
        <span className="ui-icon"><CalendarDays aria-hidden="true"/></span>
        <div className="flex-1 min-w-[150px]"><h2 className="ui-section-title">{t('எனது வாரத் திட்டம்','Your weekly study plan')}</h2><p className="ui-muted mt-1">{t('வார இலக்குகள், சனிக்கிழமை மீள்பார்வை, ஞாயிறு தேர்வு.','Flexible weekly topics, Saturday catch-up and Sunday test.')}</p></div>
        <ActionLink primary href="/learner/study-plan" icon={ArrowRight}>{t('திட்டத்தைத் திற','Open study plan')}</ActionLink>
      </Panel>
      {resumeAttempt&&<NavigationRow href={'/learner/tests/'+encodeURIComponent(resumeAttempt.id)} icon={ClipboardList} title={t('தேர்வை தொடர்க','Resume unfinished test')} detail={lang==='ta'?resumeAttempt.title_ta||resumeAttempt.title_en:resumeAttempt.title_en||resumeAttempt.title_ta}/>}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-4">
        <Panel className="flex flex-col gap-5">
          <SectionHeading title={t('இன்றைய இலக்கு', 'Today’s study goal')}
            action={<Link className="ui-link" href="/learner/tracker"><CalendarDays className="w-4 h-4" />{t('இலக்குகள்', 'Goals & streaks')}</Link>} />
          {goal ? <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><div className="ui-metric-value">{count(completed)} <span className="ui-muted">/ {count(target)}</span></div><div className="ui-muted">{t('முடித்த வினாக்கள்', 'Questions completed')}</div></div>
              <span className="flex items-center gap-1.5 font-semibold text-sm" style={{ color: 'var(--ui-warning)' }}><Flame className="w-5 h-5" />{goal.currentStreak ?? 0} {t('நாள் தொடர்', 'day streak')}</span>
            </div>
            <div role="progressbar" aria-label={t('இன்றைய இலக்கு', 'Daily question goal')} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--ui-raised)' }}>
              <div className="h-full rounded-full" style={{ width: percent + '%', background: goalDone ? 'var(--ui-success)' : 'var(--ui-accent)' }} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[[t('தமிழ்','Tamil'), today?.subjectBreakdown?.tamil], [t('பொது அறிவு','GS'), today?.subjectBreakdown?.generalStudies], [t('கணிதம்','Aptitude'), today?.subjectBreakdown?.aptitude]].map(([label, value]) =>
                <div key={String(label)} className="ui-inset p-2.5 text-center min-w-0"><span className="ui-muted block">{label}</span><strong className="text-base">{value ?? 0}</strong></div>)}
            </div>
            {goalDone && <p className="flex items-center gap-2 text-sm font-semibold" style={{ color:'var(--ui-success)' }}><CheckCircle2 className="w-4 h-4" />{t('இன்றைய இலக்கு நிறைவடைந்தது', 'Daily goal completed')}</p>}
          </> : <p className="ui-muted" role="status">{goalFailed ? t('இலக்கு விவரங்களை ஏற்ற முடியவில்லை.','Daily progress is unavailable.') : t('இலக்கு விவரங்கள் ஏற்றப்படுகின்றன…','Loading daily progress…')}</p>}
          <div className="flex flex-wrap gap-2 mt-auto">
            <ActionLink href="/learner/practice?smartMode=unseen&limit=25" primary icon={BookOpen}>{t('பயிற்சியைத் தொடங்கு', 'Start practice')}</ActionLink>
            <ActionLink href="/learner/tests" icon={ClipboardList}>{t('மாதிரித் தேர்வு', 'Mock tests')}</ActionLink>
          </div>
        </Panel>
        <Panel className="flex flex-col">
          <SectionHeading title={t('அடுத்த பயிற்சி', 'Study next')} />
          <div className="grid gap-2.5">
            <NavigationRow href="/learner/mistake-vault" icon={Flame} title={t('தவறுகளை மீள்பார்வை செய்','Review mistakes')}
              detail={dueRevisionsCount ? t(`${dueRevisionsCount} வினாக்கள் மீள்பார்வைக்கு உள்ளன`,`${dueRevisionsCount} questions due`) : t('மீள்பார்வை நிலுவையில் இல்லை','No revisions due')} />
            <NavigationRow href="/learner/practice?smartMode=unseen&limit=25" icon={BookOpen} title={t('புதிய வினாக்கள்','Unseen questions')} detail={t('25 வினாக்கள்','25-question session')} />
            <NavigationRow href="/learner/drills" icon={Zap} title={t('விரைவுப் பயிற்சி','Rapid drill')} detail={t('குறுகிய நேரப் பயிற்சி','Short timed drills')} />
          </div>
        </Panel>
      </div>

      <Panel>
        <SectionHeading title={t('விரைவுப் பயிற்சி','Quick practice')} action={<Link className="ui-link" href="/learner/practice">{t('தனிப்பயன் பயிற்சி','Custom practice')}<ArrowRight className="w-4 h-4" /></Link>} />
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[10, 25, 50].map(n => <Link key={n} href={`/learner/practice?smartMode=unseen&limit=${n}`} className="ui-button flex-col min-h-20"><span className="ui-metric-value">{n}</span><span>{t('புதிய வினாக்கள்','Unseen questions')}</span></Link>)}
        </div>
      </Panel>

      <section>
        <SectionHeading title={t('உங்கள் முன்னேற்றம்','Your performance')} action={<Link href="/learner/analytics" className="ui-link">{t('விரிவான பகுப்பாய்வு','Analytics')}<ArrowRight className="w-4 h-4" /></Link>} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <MetricCard icon={ClipboardList} label={t('முடித்த தேர்வுகள்','Completed tests')} value={totalAttempts} href="/learner/history" />
          <MetricCard icon={Target} label={t('சராசரி துல்லியம்','Average accuracy')} value={totalAttempts ? avgAccuracy + '%' : '—'} href="/learner/analytics" />
          <MetricCard icon={Gauge} label={t('சராசரி மதிப்பெண்','Average score')} value={totalAttempts ? avgScore : '—'} href="/learner/analytics" />
          <MetricCard icon={Flame} label={t('மீள்பார்வை வினாக்கள்','Due for revision')} value={dueRevisionsCount} href="/learner/mistake-vault" />
        </div>
      </section>

      <Panel>
        <SectionHeading title={t('தேர்வுகள்','Target examinations')} action={<Link href="/learner/exams" className="ui-link">{t('அனைத்துத் தேர்வுகளும்','View exams')}<ArrowRight className="w-4 h-4" /></Link>} />
        {activeExams.length ? <div className="grid sm:grid-cols-2 gap-3">{activeExams.map(exam => (
          <div key={exam.id} className="ui-inset p-4 min-w-0 flex flex-col gap-3">
            <div className="flex items-start gap-3"><span className="ui-icon"><Trophy /></span><div className="min-w-0 flex-1"><h3 className="font-semibold break-words">{lang === 'ta' ? exam.title_ta || exam.title_en : exam.title_en || exam.title_ta}</h3>{exam.code && <p className="ui-muted">{exam.code}</p>}</div></div>
            <div className="grid grid-cols-2 gap-2 mt-auto"><ActionLink href={`/learner/practice?examId=${encodeURIComponent(exam.id)}`}>{t('பயிற்சி','Practice')}</ActionLink><ActionLink href={`/learner/tests?exam=${encodeURIComponent(exam.id)}`}>{t('தேர்வுகள்','Tests')}</ActionLink></div>
          </div>
        ))}</div> : <p className="ui-muted">{t('தேர்வுகள் இல்லை','No active exams available.')}</p>}
      </Panel>

      <section>
        <SectionHeading title={t('கற்றல் கருவிகள்','Study tools')} />
        <div className="grid sm:grid-cols-2 gap-3">
          <NavigationRow href="/learner/capsules" icon={Layers} title={t('பாடச் சுருக்கங்கள்','Study capsules')} detail={t('விரைவாக மீள்பார்வை செய்ய','Review key points')} />
          <NavigationRow href="/learner/tracker" icon={CalendarDays} title={t('இலக்குகள் மற்றும் தொடர்கள்','Goals & streaks')} />
          <NavigationRow href="/learner/offline" icon={WifiOff} title={t('இணையமில்லா பயிற்சி','Offline study')} />
          <NavigationRow href="/learner/history" icon={ClipboardList} title={t('தேர்வு வரலாறு','Test history')} />
        </div>
      </section>
    </div>
  );
}
