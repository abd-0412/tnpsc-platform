'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarDays, BookOpen, CheckCircle2, Clock, Target, Flame, ArrowRight, RotateCcw, ClipboardList, Plus, X, AlertCircle } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { ActionLink, Panel, PageHeading, SectionHeading } from '@/components/ui/PortalDesign';
import { cleanWeeklySelection, suggestWeeklyTopics, coverage, topicPracticeHref, MAX_WEEKLY_TOPICS, type StudyTopic, type StudyStatus, type StudyAttempt, type WeakArea, type StudyDomain } from '@/lib/study-plan';

type Payload = {
  accountId:string; examId:string; exams:{id:string;title_en:string;title_ta:string}[];
  week:{start:string;end:string;today:string;dayIndex:number}; topics:StudyTopic[];
  readiness:{score:number|null;accuracy:number|null;coverage:number|null;tests:number;questions:number};
  resume:StudyAttempt|null; dueCount:number; weak:WeakArea[]; weakAvailable:boolean;weakSample:number;
};
const storageKey=(data:Payload)=>'tnpsc.weekly-plan.v1:'+data.accountId+':'+data.examId+':'+data.week.start;

export default function StudyPlanPage(){
  const {lang,t}=useLanguage();
  const router=useRouter();
  const [launching,setLaunching]=useState(false);
  const [launchError,setLaunchError]=useState('');
  const [data,setData]=useState<Payload|null>(null);
  const [selectedExam,setSelectedExam]=useState('');
  const [ids,setIds]=useState<string[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [saveError,setSaveError]=useState('');
  const [storageFailed,setStorageFailed]=useState(false);
  const [pending,setPending]=useState<string|null>(null);
  const [provisional,setProvisional]=useState(false);
  const [editing,setEditing]=useState(false);
  const [query,setQuery]=useState('');
  const [domain,setDomain]=useState<StudyDomain|'all'>('all');
  const [reload,setReload]=useState(0);

  useEffect(()=>{
    const ctrl=new AbortController();
    setLoading(true);setError('');setSaveError('');setLaunchError('');setEditing(false);setProvisional(false);
    fetch('/api/learner/study-plan'+(selectedExam?'?examId='+encodeURIComponent(selectedExam):''),{signal:ctrl.signal,cache:'no-store'})
      .then(async res=>{
        const payload=await res.json();if(!res.ok)throw Error(payload.error||'Unable to load');
        if(ctrl.signal.aborted)return;
        let saved: string[]|null=null;
        try{const raw=localStorage.getItem(storageKey(payload));if(raw!==null)saved=cleanWeeklySelection(JSON.parse(raw),payload.topics);}
        catch{setStorageFailed(true);}
        const next=saved??suggestWeeklyTopics(payload.topics);
        try{localStorage.setItem(storageKey(payload),JSON.stringify(next));setStorageFailed(false);}catch{setStorageFailed(true);}
        setIds(next);setData(payload);setLoading(false);
      }).catch(err=>{if(!ctrl.signal.aborted){setError(err.message);setLoading(false);}});
    return ()=>ctrl.abort();
  },[selectedExam,reload]);

  const saveSelection=useCallback((next:string[])=>{
    if(!data)return;
    const valid=cleanWeeklySelection(next,data.topics);setIds(valid);
    try{localStorage.setItem(storageKey(data),JSON.stringify(valid));setStorageFailed(false);}catch{setStorageFailed(true);}
  },[data]);

  async function changeStatus(topic:StudyTopic,status:StudyStatus){
    if(pending||!data)return;
    setPending(topic.id);setSaveError('');
    try{
      const res=await fetch('/api/learner/tracker',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({syllabus_node_id:topic.id,status})});
      const result=await res.json();if(!res.ok)throw Error(result.error||'Save failed');
      setData(prev=>prev?{...prev,topics:prev.topics.map(n=>n.id===topic.id?{...n,status}:n)}:prev);
    }catch(err){setSaveError(err instanceof Error?err.message:'Save failed');}
    finally{setPending(null);}
  }

  async function launchTopicTest(topic:StudyTopic) {
    if(launching||!data)return;
    setLaunching(true);setLaunchError('');
    try{
      const res=await fetch('/api/learner/tests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        dynamic_mode:true,syllabus_node_id:topic.id,exam_id:data.examId,provisional,
        title_en:topic.title_en+' - Topic test',title_ta:topic.title_ta+' - பாடத் தேர்வு',
      })});
      const result=await res.json();
      if(!res.ok||typeof result.attempt_id!=='string')throw Error(result.error||'Unable to create test');
      router.push('/learner/tests/'+encodeURIComponent(result.attempt_id));
    }catch(err){setLaunchError(err instanceof Error?err.message:'Unable to create test');setLaunching(false);}
  }

  const title=(n:{title_en:string|null;title_ta:string|null})=>lang==='ta'?n.title_ta||n.title_en||'Test':n.title_en||n.title_ta||'Test';
  const domainLabel=(d:StudyDomain)=>d==='tamil'?t('தமிழ்','Tamil'):d==='gs'?t('பொது அறிவு','General Studies'):t('திறனறிவு','Aptitude');
  const statusLabel=(s:StudyStatus)=>s==='completed'?t('முடிந்தது','Completed'):s==='in_progress'?t('படித்துக்கொண்டிருக்கிறேன்','In progress'):t('தொடங்கவில்லை','Not started');
  const date=(s:string)=>new Date(s+'T00:00:00Z').toLocaleDateString(lang==='ta'?'ta-IN':'en-IN',{day:'numeric',month:'short',timeZone:'UTC'});
  const progressBar=(value:number|null,label:string)=><div className="h-2 rounded-full overflow-hidden" style={{background:'var(--ui-raised)'}} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value??0}><div className="h-full rounded-full" style={{width:(value??0)+'%',background:'var(--ui-accent)'}}/></div>;

  return <div className="ui-page">
    <PageHeading title={t('எனது படிப்புத் திட்டம்','My study plan')} description={t('வார இலக்குகள், தொடர்ந்த பயிற்சி, மீள்பார்வை','Weekly goals, focused practice and revision')} actions={<ActionLink href="/learner" icon={ArrowRight}>{t('முகப்பு','Dashboard')}</ActionLink>}/>
    {loading?<Panel><p role="status" className="ui-muted">{t('திட்டம் ஏற்றப்படுகிறது…','Loading your plan…')}</p></Panel>:error?<Panel><div role="alert" className="flex gap-2 items-center"><AlertCircle className="w-5 h-5 shrink-0"/>{error}</div><button className="ui-button mt-3" onClick={()=>setReload(n=>n+1)}>{t('மீண்டும் முயல்க','Retry')}</button></Panel>:data&&(()=>{
      const byId=new Map(data.topics.map(n=>[n.id,n]));
      const selected=ids.map(id=>byId.get(id)).filter((n):n is StudyTopic=>!!n);
      const complete=coverage(selected), overall=coverage(data.topics);
      const next=selected.find(n=>n.status==='in_progress')||selected.find(n=>n.status==='not_started');
      const r=data.readiness;
      // Recalculate just the coverage component when a manually tracked topic changes.
      const readinessScore=r.tests>=3&&r.questions>=50&&r.accuracy!==null&&overall.percent!==null?Math.round(.7*r.accuracy+.3*overall.percent):null;
      const available=data.topics.filter(n=>(domain==='all'||n.domain===domain)&&(!query||[n.title_en,n.title_ta,n.unitEn,n.unitTa].join(' ').toLowerCase().includes(query.toLowerCase())));
      const practice=(nodeId:string,name:string,mode:'all'|'unseen'|'wrong'='all')=>topicPracticeHref(nodeId,data.examId,name,provisional,mode);
      return <>
        <Panel className="flex flex-wrap items-end gap-3">
          <label className="flex-1 min-w-0 basis-[180px] text-sm font-semibold">{t('இலக்குத் தேர்வு','Target exam')}<select className="ui-field w-full mt-1 px-3" disabled={!!pending||launching} value={data.examId} onChange={e=>setSelectedExam(e.target.value)}>{data.exams.map(ex=><option value={ex.id} key={ex.id}>{title(ex)}</option>)}</select></label>
          <label className="flex items-start gap-2 text-sm py-2 min-w-0"><input type="checkbox" disabled={launching} checked={provisional} onChange={e=>setProvisional(e.target.checked)}/>{t('தற்காலிக உயர் நம்பகத்தன்மை பயிற்சி','Include high-confidence provisional mappings')}</label>
          <p className="ui-muted w-full text-xs">{t('உறுதிசெய்த இணைப்புகள் மட்டுமே இயல்புநிலையில் பயன்படுத்தப்படும். சில பாடங்களில் பயிற்சி கேள்விகள் இன்னும் கிடைக்காமல் இருக்கலாம்.','Confirmed mappings only by default. Some syllabus topics may not have published practice questions yet.')}</p>
        </Panel>
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4">
          <Panel className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3 flex-wrap"><div><span className="ui-muted flex items-center gap-2"><CalendarDays className="w-4 h-4"/>{date(data.week.start)} – {date(data.week.end)}</span><h2 className="ui-section-title mt-1">{t('இந்த வார இலக்கு','This week’s goals')}</h2></div><strong className="ui-metric-value">{complete.complete}/{complete.total}</strong></div>
            {progressBar(complete.percent,t('வார முன்னேற்றம்','Weekly progress'))}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {([{name:t('திங்கள் – வெள்ளி','Mon – Fri'),detail:t('நெகிழ்வான படிப்பு இலக்குகள்','Flexible study goals'),active:data.week.dayIndex<5},{name:t('சனி','Saturday'),detail:t('விடுபட்ட பாடங்கள் / மீள்பார்வை','Catch-up & revision'),active:data.week.dayIndex===5},{name:t('ஞாயிறு','Sunday'),detail:t('வாரத் தேர்வு','Weekly test'),active:data.week.dayIndex===6}]).map(day=><div key={day.name} className="ui-inset p-3" style={day.active?{borderColor:'var(--ui-accent)'}:undefined}><div className="font-semibold text-sm">{day.name}{day.active&&<span className="ui-muted ml-1">· {t('இன்று','Today')}</span>}</div><div className="ui-muted mt-1 text-xs">{day.detail}</div></div>)}
            </div>
            <div className="flex flex-wrap gap-2">
              {next&&<ActionLink primary href={practice(next.id,title(next), 'unseen')} icon={BookOpen}>{t('அடுத்த பாடம்','Next topic')}</ActionLink>}
              {next&&<button type="button" className="ui-button" disabled={launching} onClick={()=>launchTopicTest(next)}><ClipboardList className="w-4 h-4"/>{launching?t('உருவாக்கப்படுகிறது…','Creating test…'):t('பாடத் தேர்வு','Topic test')}</button>}
              <ActionLink href="/learner/mistake-vault" icon={Flame}>{t('மீள்பார்வை','Revision')} ({data.dueCount})</ActionLink>
              <ActionLink href={'/learner/tests?exam='+encodeURIComponent(data.examId)} icon={ClipboardList}>{t('வாரத் தேர்வு','Weekly test')}</ActionLink>
            </div>
            {launchError&&<p role="alert" className="text-sm" style={{color:'var(--ui-danger)'}}>{launchError}</p>}
            <p className="ui-muted text-xs">{t('வாரத் தேர்வை நீங்களே தொடங்கலாம்; இது தானாக புதிய தேர்வு உருவாக்காது.','Start a weekly test when ready; this plan does not automatically create a test.')}</p>
          </Panel>
          <Panel className="flex flex-col gap-3">
            <SectionHeading title={t('தொடர்ந்து படிக்க','Continue learning')}/>
            {data.resume?<div className="ui-inset p-4"><p className="ui-muted">{t('தொடங்கிய தேர்வு','Test in progress')}</p><h3 className="font-semibold mt-1 break-words">{title(data.resume)}</h3><div className="mt-3"><ActionLink primary href={'/learner/tests/'+encodeURIComponent(data.resume.id)}>{t('தேர்வை தொடர்க','Resume test')}</ActionLink></div></div>:null}
            {next?<div className="ui-inset p-4"><p className="ui-muted">{t('அடுத்த வாரப் பாடம்','Next planned topic')}</p><h3 className="font-semibold mt-1 break-words">{title(next)}</h3><p className="ui-muted text-xs mt-1">{statusLabel(next.status)}</p><div className="mt-3"><ActionLink href={practice(next.id,title(next),'unseen')}>{t('புதிய வினாக்கள்','Practice unseen questions')}</ActionLink></div></div>:<p className="ui-muted">{selected.length?t('வாரப் பாடங்கள் முடிந்தன!','Weekly topics completed!'):t('வார இலக்குகளைத் தேர்வு செய்யவும்.','Choose your weekly topics below.')}</p>}
          </Panel>
        </div>
        <Panel>
          <SectionHeading title={t('வாரப் பாடங்கள்','Weekly topic checklist')} action={<button type="button" onClick={()=>setEditing(v=>!v)} className="ui-button" disabled={!!pending}><Plus className="w-4 h-4"/>{editing?t('மூடு','Close editor'):t('இலக்குகளை மாற்று','Edit goals')}</button>}/>
          <p className="ui-muted text-sm mb-3">{t('நீங்கள் படித்து முடித்ததை மட்டும் முடிந்தது எனக் குறிக்கவும். பாட நிலை உங்கள் கணக்கில் சேமிக்கப்படும்; வாரத் தேர்வு பட்டியல் இந்த உலாவியில் மட்டும் சேமிக்கப்படும்.','Mark a topic complete only after studying it. Topic status syncs to your account; this week’s selection is saved in this browser.')}</p>
          {storageFailed&&<div role="alert" className="ui-muted mb-3">{t('உலாவி சேமிப்பு கிடைக்கவில்லை. பட்டியல் மீண்டும் திறக்கும்போது இழக்கப்படலாம்.','Browser storage unavailable. Weekly selections may be lost on reload.')}</div>}
          {saveError&&<p role="alert" className="text-sm mb-3" style={{color:'var(--ui-danger)'}}>{saveError}</p>}
          <div className="grid gap-2">{selected.map(n=><div key={n.id} className="ui-inset p-3 flex flex-wrap items-center gap-3">
            <span className="ui-icon">{n.status==='completed'?<CheckCircle2/>:n.status==='in_progress'?<Clock/>:<BookOpen/>}</span>
            <div className="min-w-0 flex-1 basis-[170px]"><div className="ui-muted text-xs">{domainLabel(n.domain)} · {lang==='ta'?n.unitTa:n.unitEn}</div><h3 className="font-semibold text-sm break-words">{title(n)}</h3></div>
            <select aria-label={title(n)+' '+t('நிலை','status')} className="ui-field px-2 text-sm max-w-full" value={n.status} disabled={!!pending} onChange={e=>changeStatus(n,e.target.value as StudyStatus)}>{(['not_started','in_progress','completed'] as const).map(s=><option key={s} value={s}>{statusLabel(s)}</option>)}</select>
            <ActionLink href={practice(n.id,title(n))}>{t('பயிற்சி','Practice')}</ActionLink>
            {editing&&<button className="ui-button" aria-label={t('நீக்கு','Remove')+' '+title(n)} onClick={()=>saveSelection(ids.filter(id=>id!==n.id))}><X className="h-4 w-4"/></button>}
          </div>)}</div>
          {!selected.length&&<p className="ui-muted py-3">{t('இந்த வாரத்திற்கு பாடங்கள் தேர்வு செய்யப்படவில்லை.','No topics selected this week.')}</p>}
          {editing&&<div className="mt-4 border-t border-[var(--ui-border)] pt-4 space-y-3">
            <div className="flex flex-wrap gap-2 items-center"><input className="ui-field min-w-[150px] flex-1 px-3" value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('பாடம் தேடுக','Search syllabus topics')}/><select className="ui-field px-3" value={domain} onChange={e=>setDomain(e.target.value as StudyDomain|'all')}><option value="all">{t('அனைத்தும்','All subjects')}</option>{(['tamil','gs','aptitude'] as const).map(d=><option key={d} value={d}>{domainLabel(d)}</option>)}</select><button className="ui-button" onClick={()=>saveSelection(suggestWeeklyTopics(data.topics))}><RotateCcw className="w-4 h-4"/>{t('பரிந்துரைகள்','Suggest goals')}</button></div>
            <p className="ui-muted text-xs">{ids.length}/{MAX_WEEKLY_TOPICS} {t('இலக்குகள் தேர்வு','goals selected')}</p>
            <div className="max-h-80 overflow-y-auto grid gap-1">{available.map(n=><label key={n.id} className="ui-inset p-3 flex items-start gap-3 cursor-pointer"><input type="checkbox" className="mt-1" checked={ids.includes(n.id)} disabled={!ids.includes(n.id)&&ids.length>=MAX_WEEKLY_TOPICS} onChange={e=>saveSelection(e.target.checked?[...ids,n.id]:ids.filter(id=>id!==n.id))}/><span className="min-w-0"><span className="font-medium text-sm block break-words">{title(n)}</span><span className="ui-muted text-xs">{domainLabel(n.domain)} · {lang==='ta'?n.unitTa:n.unitEn} · {statusLabel(n.status)}</span></span></label>)}</div>
            {!available.length&&<p className="ui-muted">{t('பாடங்கள் இல்லை','No matching topics')}</p>}
          </div>}
        </Panel>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel>
            <SectionHeading title={t('பாடத்திட்ட முன்னேற்றம்','Syllabus completion')}/>
            <div className="ui-metric-value">{overall.percent===null?'—':overall.percent+'%'}</div><p className="ui-muted mb-3">{overall.complete}/{overall.total} {t('அதிகாரப்பூர்வ பாடங்கள் முடிந்தன','official leaf topics marked complete')}</p>{progressBar(overall.percent,'Syllabus completion')}
            <div className="mt-4 grid gap-3">{(['tamil','gs','aptitude'] as const).map(d=>{const c=coverage(data.topics.filter(n=>n.domain===d));return c.total?<div key={d}><div className="flex justify-between gap-2 text-sm mb-1"><span>{domainLabel(d)}</span><span>{c.complete}/{c.total}</span></div>{progressBar(c.percent,domainLabel(d))}</div>:null;})}</div>
            <p className="ui-muted text-xs mt-3">{t('சுயமாக குறிக்கப்பட்ட நிறைவு; பாட அறிவின் உறுதிப்படுத்தல் அல்ல.','Self-reported completion, not proof of mastery.')}</p>
          </Panel>
          <Panel>
            <SectionHeading title={t('தயார்நிலை மதிப்பீடு','Exam readiness estimate')}/>
            <div className="flex items-center gap-3"><span className="ui-icon"><Target/></span><div className="ui-metric-value">{readinessScore===null?'—':readinessScore+'/100'}</div></div>
            <p className="ui-muted my-3">{readinessScore===null?t('குறைந்தது 3 தேர்வுகள், 50 வினாக்கள் மற்றும் பாடத்திட்டத் தரவு தேவை.','Requires at least 3 completed target-exam tests, 50 questions and syllabus data.'):t('70% தேர்வு துல்லியம் + 30% குறிக்கப்பட்ட பாட நிறைவு.','70% recent test accuracy + 30% marked syllabus completion.')}</p>
            <div className="grid grid-cols-2 gap-2"><div className="ui-inset p-3"><strong>{r.accuracy===null?'—':r.accuracy+'%'}</strong><p className="ui-muted text-xs">{t('சரியான விடைகள் / மொத்த வினாக்கள்','Correct / total questions')}</p></div><div className="ui-inset p-3"><strong>{r.tests} · {r.questions}</strong><p className="ui-muted text-xs">{t('கடைசி 10 தேர்வுகள் / வினாக்கள்','Last 10 tests / questions')}</p></div></div>
            <p className="ui-muted text-xs mt-3">{t('இது அதிகாரப்பூர்வ மதிப்பெண் அல்லது தேர்ச்சி கணிப்பு அல்ல.','This is a study indicator, not an official score or pass prediction.')}</p>
          </Panel>
        </div>
        <Panel>
          <SectionHeading title={t('கவனம் தேவைப்படும் பகுதிகள்','Areas to improve')} action={<Link href="/learner/analytics" className="ui-link">{t('பகுப்பாய்வு','Analytics')}<ArrowRight className="w-4 h-4"/></Link>}/>
          <p className="ui-muted text-xs mb-3">{t('கடைசி 5 தேர்வுகளின் அதிகபட்சம் 100 விடைகள் வீதம்; குறைந்தது 5 தனித்தனி கேள்விகள், 70% கீழ் துல்லியம்.','Up to 100 answered items per latest 5 target-exam tests; at least 5 distinct questions and accuracy below 70%.')}</p>
          {!data.weakAvailable?<p className="ui-muted" role="status">{t('பலவீனப் பகுதிகளை இப்போது கணக்கிட முடியவில்லை.','Weak-area analysis is temporarily unavailable.')}</p>:data.weak.length?<div className="grid gap-2">{data.weak.map(w=><div className="ui-inset p-3 flex flex-wrap items-center gap-3" key={w.id}><div className="flex-1 min-w-0 basis-[150px]"><h3 className="font-semibold text-sm break-words">{title(w)}</h3><p className="ui-muted text-xs">{w.kind==='topic'?t('உறுதிசெய்த தலைப்பு','Reviewed topic'):t('பாட அளவிலான சான்று','Subject-level evidence')} · {w.correct}/{w.sample} {t('சரி','correct')} · {w.accuracy}%</p></div><ActionLink href={practice(w.nodeId,title(w),'wrong')}>{t('தவறுகளைப் பயிற்சி','Practice mistakes')}</ActionLink></div>)}</div>:<p className="ui-muted">{t('போதுமான தனித்தனி விடைகள் இல்லையோ அல்லது பலவீனப் பகுதி கண்டறியப்படவில்லையோ.','Not enough distinct mapped answers, or no weak areas detected in the sample.')}</p>}
          <div className="mt-4"><ActionLink href="/learner/mistake-vault" icon={Flame}>{t('மீள்பார்வைக்கான வினாக்கள்','Due revision questions')} ({data.dueCount})</ActionLink></div>
        </Panel>
      </>;
    })()}
  </div>;
}
