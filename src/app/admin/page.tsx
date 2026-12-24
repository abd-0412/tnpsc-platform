import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, ArrowRight, Award, CheckCircle2, ClipboardList, Database, FileCheck2, History, Layers, PlusCircle, ShieldCheck, UploadCloud, Users } from 'lucide-react';
import { ActionLink, MetricCard, NavigationRow, PageHeading, Panel, SectionHeading } from '@/components/ui/PortalDesign';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile } = await supabase.from('profiles').select('role,is_active').eq('id', user.id).single();
  if (profile?.role !== 'admin' || !profile.is_active) redirect('/learner');

  const [questions, pending, exams, syllabus, tests, users, activeExams] = await Promise.all([
    supabase.from('questions').select('*', { count: 'exact', head: true }),
    supabase.from('questions').select('*', { count: 'exact', head: true }).eq('workflow->>status', 'draft'),
    supabase.from('exams').select('*', { count: 'exact', head: true }),
    supabase.from('syllabus_nodes').select('*', { count: 'exact', head: true }),
    supabase.from('test_templates').select('*', { count: 'exact', head: true }),
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    supabase.from('exams').select('id,title_en,title_ta').eq('is_active', true).order('id'),
  ]);
  const count = (result: { count: number | null; error: unknown }) => result.error || result.count === null ? '—' : result.count.toLocaleString('en-IN');
  const anyError = [questions, pending, exams, syllabus, tests, users, activeExams].some(r => !!r.error);
  return <div className="ui-page ui-admin">
    <PageHeading title="Admin dashboard" description="நிர்வாக மையம்"
      actions={<><ActionLink href="/admin/questions/new" icon={PlusCircle}>வினா சேர் / Add</ActionLink><ActionLink href="/admin/import" icon={UploadCloud} primary>இறக்குமதி / Import</ActionLink></>} />
    {anyError && <p role="status" className="ui-inset p-3 text-sm flex items-center gap-2" style={{color:'var(--ui-warning)'}}><AlertCircle className="w-4 h-4 shrink-0" />Some metrics are unavailable. Refresh to retry.</p>}
    <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3">
      <MetricCard icon={Database} label="மொத்த வினாக்கள் · Questions" value={count(questions)} href="/admin/questions" />
      <MetricCard icon={AlertCircle} label="வரைவு வினாக்கள் · Drafts" value={count(pending)} href="/admin/verification" />
      <MetricCard icon={Award} label="தேர்வுகள் · Exams" value={count(exams)} href="/admin/exams" />
      <MetricCard icon={Layers} label="பாடத்திட்டம் · Syllabus" value={count(syllabus)} href="/admin/syllabus" />
      <MetricCard icon={FileCheck2} label="மாதிரித் தேர்வுகள் · Tests" value={count(tests)} href="/admin/tests" />
      <MetricCard icon={Users} label="பயனர்கள் · Accounts" value={count(users)} href="/admin/users" />
    </div>
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-4">
      <Panel>
        <SectionHeading title="உள்ளடக்கப் பணிகள் / Content workflow" action={<Link className="ui-link" href="/admin/questions">Question bank <ArrowRight className="w-4 h-4" /></Link>} />
        <div className="grid gap-2.5">
          <NavigationRow icon={UploadCloud} href="/admin/import" title="Import questions" detail="Upload, validate and create drafts." />
          <NavigationRow icon={CheckCircle2} href="/admin/verification" title="Verification" detail={pending.error ? 'Draft count unavailable' : `${count(pending)} drafts in the bank`} />
          <NavigationRow icon={Layers} href="/admin/syllabus/mappings" title="Review syllabus mappings" detail="Review proposed mappings separately from question approval." />
          <NavigationRow icon={ShieldCheck} href="/admin/quality/release" title="Controlled release" detail="Review and release eligible questions." />
        </div>
      </Panel>
      <Panel>
        <SectionHeading title="தரம் / Quality & coverage" />
        <div className="grid gap-2.5">
          <NavigationRow icon={ShieldCheck} href="/admin/quality" title="Quality dashboard" detail="Inspect content quality and syllabus gaps." />
          <NavigationRow icon={ClipboardList} href="/admin/pyq" title="Previous year papers" detail="Manage PYQ records and questions." />
          <NavigationRow icon={FileCheck2} href="/admin/tests" title="Test management" detail="Create and manage test templates." />
          <NavigationRow icon={History} href="/admin/audit" title="Audit history" detail="Review recorded content changes." />
        </div>
      </Panel>
    </div>
    <Panel>
      <SectionHeading title="செயலில் உள்ள தேர்வுகள் / Active examinations" action={<Link className="ui-link" href="/admin/exams">Manage exams<ArrowRight className="w-4 h-4" /></Link>} />
      {activeExams.error ? <p className="ui-muted">Exam list unavailable.</p> : !activeExams.data?.length ? <p className="ui-muted">No active examinations configured.</p> : <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{activeExams.data.map(exam => <div className="ui-inset p-4 flex items-start gap-3 min-w-0" key={exam.id}><span className="ui-icon"><Award /></span><div className="min-w-0"><div className="font-semibold text-sm break-words">{exam.title_en || exam.title_ta}</div><div className="ui-muted">{exam.title_ta}</div></div></div>)}</div>}
    </Panel>
  </div>;
}
