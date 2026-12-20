import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {difficultySignals, type Sample, reviewBank, type BankItem, type SyllabusRow} from '@/lib/bank-quality';

async function pages<T>(read:(start:number)=>PromiseLike<{data:T[]|null;error:unknown}>) {
  const rows:T[]=[];
  for (;;) {
    const {data,error}=await read(rows.length);
    if(error || !data) throw new Error('Quality report unavailable. Check database access.');
    if(!data.length) return rows;
    rows.push(...data);
  }
}
const field='rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white max-w-full';
type Params = Record<string,string|undefined>;
export default async function Quality({searchParams}:{searchParams:Promise<Params>}) {
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user) redirect('/login');
  const {data:profile}=await db.from('profiles').select('role,is_active').eq('id',user.id).single();
  if(profile?.role!=='admin'||!profile.is_active) redirect('/');
  const {exam='',issue='',level='lesson',q='',page='1',gap=''}=await searchParams;
  const [bank,nodes,exams]=await Promise.all([
    pages<BankItem>(i=>db.from('questions')
      .select('id,texts,answer,syllabus,source,previous_year,exam_mappings,difficulty,workflow')
      .eq('is_archived',false).is('deleted_at',null).order('id').range(i,i+499)),
    pages<SyllabusRow>(i=>db.from('syllabus_nodes').select('id,parent_id,level,title_en,title_ta,exam_ids')
      .eq('is_active',true).order('id').range(i,i+499)),
    db.from('exams').select('id').eq('is_active',true)
  ]);
  if(exams.error) throw new Error('Exam list unavailable');
  const {questions,coverage}=reviewBank(bank,nodes,exam);
  const selected=coverage.filter(n=>n.level===level);
  const uncovered=selected.filter(n=>!n.published);
  const visible=selected.filter(n=>(!gap||!n.published));
  const problems=[...new Set(questions.flatMap(r=>r.issues))].sort();
  const flagged=questions.filter(r=>r.issues.length);
  const filtered=flagged.filter(r=>(!issue || r.issues.includes(issue)) &&
    (r.id+' '+r.title).toLowerCase().includes(q.trim().toLowerCase()));
  const last=Math.max(1,Math.ceil(filtered.length/25));
  const current=Math.min(last,Math.max(1,parseInt(page)||1));
  const onPage=filtered.slice((current-1)*25,current*25);
  const summary=onPage.length ? await db.rpc('question_difficulty_summary',{ids:onPage.map(r=>r.id)})
    : {data:[],error:null};
  const signals=difficultySignals((summary.data ?? []) as Sample[]);
  const href=(n:number)=>'/admin/quality?'+new URLSearchParams({exam,level,q,issue,gap,page:String(n)});
  return <main className="space-y-6 text-slate-200">
    <header><p className="text-xs uppercase tracking-widest text-amber-400">Question bank</p>
      <h1 className="text-2xl font-bold text-white mt-1">Quality & syllabus coverage</h1><Link href="/admin/quality/release" className="inline-block mt-3 rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950">Review &amp; release questions</Link>
      <p className="text-sm text-slate-400 mt-2">Active records only. Rejected questions are excluded. Coverage follows configured syllabus IDs and their parents.</p>
    </header>
    <form className="flex gap-2 flex-wrap items-center">
      <select className={field} name="exam" aria-label="Exam" defaultValue={exam}><option value="">All exams</option>
        {exams.data.map(e=><option key={e.id}>{e.id}</option>)}</select>
      <select className={field} name="level" aria-label="Coverage level" defaultValue={level}>
        {['class','subject','term','unit','lesson','chapter','topic','subtopic'].map(l=><option key={l}>{l}</option>)}</select>
      <label className="text-sm"><input type="checkbox" name="gap" value="yes" defaultChecked={!!gap}/> Gaps only</label>
      <select className={field} name="issue" aria-label="Issue" defaultValue={issue}><option value="">All issues</option>
        {problems.map(i=><option key={i}>{i}</option>)}</select>
      <input className={field} name="q" defaultValue={q} placeholder="ID or Tamil text" aria-label="Question search"/>
      <button className="bg-amber-400 text-slate-950 font-bold px-4 py-2 rounded-xl">Apply</button>
      <Link href="/admin/quality" className="text-sm underline p-2">Reset</Link>
    </form>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {[['Questions',questions.length],['Needs review',flagged.length],['Published with flags',flagged.filter(r=>r.status==='published').length],
        ['Without published questions',selected.length?uncovered.length+' / '+selected.length:'No nodes']].map(([label,value])=>
        <div key={label} className="bg-slate-900 rounded-2xl p-4 border border-slate-800"><div className="text-xs text-slate-400">{label}</div><strong className="text-2xl">{value}</strong></div>)}
    </div>
    <section><h2 className="font-bold mb-3">Coverage by {level}</h2>
      <div className="max-h-80 overflow-auto border border-slate-800 rounded-xl">
      <table className="w-full text-sm text-left"><thead className="sticky top-0 bg-slate-800"><tr>
        {['Syllabus','Published','Unpublished','Flagged'].map(h=><th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{visible.map(n=><tr key={n.id} className="border-t border-slate-800">
          <td className="p-3">{n.title_ta} · {n.title_en}<div className="text-xs text-slate-400">{n.id}</div></td>
          <td className={n.published?'p-3 text-emerald-400':'p-3 text-amber-400'}>{n.published}</td>
          <td className="p-3">{n.pending}</td><td className="p-3">{n.flagged}</td></tr>)}</tbody></table>
      {!visible.length && <p className="p-4">No matching syllabus entries.</p>}</div></section>
    <section><h2 className="font-bold">Review queue · {filtered.length}</h2>
      <p className="text-xs text-slate-400 my-2">Completeness starts at 100 and loses 10 per flag. Invalid answer structure scores zero. Check the textbook and official paper before approval.</p>
      <p className="text-xs text-slate-400">{summary.error?'Difficulty statistics unavailable.':'Difficulty estimates require 20 distinct learners. Labels remain unchanged.'}</p>
      {onPage.map(r=><Link key={r.id} href={'/admin/questions/'+encodeURIComponent(r.id)+'/edit'}
        className="block py-4 border-b border-slate-800 hover:bg-slate-900 break-words">
        <div className="text-xs text-slate-400">{r.id} · {r.status} · {r.difficulty} · {r.score}/100</div>
        {signals.has(r.id) && <div className="text-xs text-sky-300">{signals.get(r.id)}</div>}
        <p className="my-1">{r.title}</p><p className="text-amber-300 text-xs">{r.issues.join(' · ')} → Edit</p></Link>)}
      <div className="flex gap-4 items-center mt-4">{current>1&&<Link href={href(current-1)}>← Previous</Link>}
        <span>{current} / {last}</span>{current<last&&<Link href={href(current+1)}>Next →</Link>}</div>
    </section>
  </main>;
}

