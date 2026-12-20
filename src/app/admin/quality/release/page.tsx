'use client';
import {useState} from 'react';
import Link from 'next/link';

type Candidate={record:any;review:{state:string;original_key:string;proposed_key:string;rationale:string};blockers:string[]};
const box='rounded-xl border border-slate-700 bg-slate-900 p-4 space-y-3';
const button='rounded-lg bg-amber-400 px-4 py-2 font-semibold text-slate-950 disabled:opacity-40';
function TextPanel({record}:{record:any}) {
  const ta=record?.texts?.ta;
  const options=Array.isArray(ta?.options)?ta.options.map((v:any,i:number)=>typeof v==='string'?{id:String.fromCharCode(65+i),text:v}:v):Object.entries(ta?.options??{}).map(([id,text])=>({id,text}));
  const key=record?.answer?.correct_option_id??record?.answer?.correct_key;
  return <div className="space-y-2 text-sm"><p className="whitespace-pre-wrap font-medium text-white">{ta?.question??ta?.blocks?.map((b:any)=>b.content).join('\n')}</p>
    {options.map((o:any)=><p key={o.id} className={o.id===key?'text-emerald-300':'text-slate-300'}>{o.id}. {o.text}</p>)}
    <p className="text-emerald-300">Answer: {key}</p><p className="whitespace-pre-wrap">{ta?.explanation}</p><p className="text-xs text-slate-400">{record?.syllabus?.unit_id} / {record?.syllabus?.lesson_id||'Unit only'}</p>
  </div>;
}
export default function ReleasePage(){
  const [items,setItems]=useState<Candidate[]>([]); const [selected,setSelected]=useState('');
  const [filter,setFilter]=useState('ready'); const [search,setSearch]=useState(''); const [explanation,setExplanation]=useState('');
  const [preview,setPreview]=useState<any>(null); const [attest,setAttest]=useState(false); const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState(''); const [done,setDone]=useState<string[]>([]);
  const candidate=items.find(c=>c.record.id===selected);
  const visible=items.filter(c=>(filter==='all'||(filter==='held'?c.blockers.length>0:!c.blockers.length&&!done.includes(c.record.id)))&&(`${c.record.id} ${c.record.texts?.ta?.question??c.record.texts?.ta?.blocks?.[0]?.content??''}`).toLowerCase().includes(search.toLowerCase()));
  function choose(c:Candidate){setSelected(c.record.id);setExplanation(c.record.texts?.ta?.explanation??'');setPreview(null);setAttest(false);setMessage('');}
  async function load(file:File|undefined){if(!file)return;try{const p=JSON.parse(await file.text());if(p.format!=='tnpsc-review-release-v1'||!Array.isArray(p.candidates)||p.candidates.some((c:any)=>typeof c.record?.id!=='string'||!Array.isArray(c.blockers)||!c.review)||new Set(p.candidates.map((c:any)=>c.record.id)).size!==p.candidates.length)throw Error('Invalid review packet');setItems(p.candidates);setSelected('');setPreview(null);setAttest(false);setDone([]);setMessage('Packet loaded. No database changes made.');}catch(e){setMessage(String(e));}}
  async function submit(mode:'preview'|'approve'){
    if(!candidate||busy)return;setBusy(true);setMessage('');if(mode==='preview'){setPreview(null);setAttest(false);}
    try{const response=await fetch('/api/admin/questions/release',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,candidate,explanation,token:preview?.token,attest})}); const data=await response.json();if(!response.ok)throw Error(data.error??'Request failed');if(mode==='preview')setPreview(data);else{setDone(old=>[...old,candidate.record.id]);setMessage(`Published ${candidate.record.id}.`);setPreview(null);setAttest(false);}}catch(e){setMessage(String(e));setPreview(null);setAttest(false);}finally{setBusy(false);}
  }
  return <main className="space-y-5 text-slate-200">
    <header><Link href="/admin/quality" className="text-sm text-amber-400">← Quality & coverage</Link><h1 className="mt-2 text-2xl font-bold text-white">Controlled question release</h1><p className="text-sm text-slate-400 mt-1">Review the evidence and approve individually. Published or archived questions cannot be overwritten here.</p></header>
    <section className={box}><label className="block font-medium">Load reviewed question packet</label><input disabled={busy} type="file" accept=".json,application/json" onChange={e=>void load(e.target.files?.[0])} className="block max-w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-700 file:px-3 file:py-2 file:text-white"/><p className="text-xs text-slate-400 break-all">Prepared-Bank/deep-review/review-release/approval-candidates.json</p>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm"><span>Total: {items.length}</span><span className="text-emerald-300">Ready for review: {items.filter(c=>!c.blockers.length&&!done.includes(c.record.id)).length}</span><span className="text-amber-300">Held: {items.filter(c=>c.blockers.length).length}</span><span>Published this session: {done.length}</span></div></section>
    {message&&<p role="status" className="rounded-lg bg-slate-800 p-3 text-sm break-words">{message}</p>}
    {!!items.length&&<div className="grid gap-4 lg:grid-cols-[minmax(250px,1fr)_minmax(0,2fr)]">
      <section className={box}><div className="flex flex-wrap gap-2"><select aria-label="Review queue" value={filter} onChange={e=>setFilter(e.target.value)} className="bg-slate-800 border border-slate-700 rounded px-2 py-1"><option value="ready">Ready</option><option value="held">Held</option><option value="all">All</option></select><input aria-label="Search" placeholder="Search ID or question" value={search} onChange={e=>setSearch(e.target.value)} className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-800 px-2"/></div>
        <div className="max-h-[65vh] overflow-y-auto space-y-1">{visible.map(c=><button disabled={busy} key={c.record.id} onClick={()=>choose(c)} className={`block w-full text-left rounded p-2 text-sm ${selected===c.record.id?'bg-slate-700':'hover:bg-slate-800'}`}><span className="block text-xs text-slate-400">{c.record.id}{done.includes(c.record.id)?' · Published':c.blockers.length?' · Held':''}</span><span className="line-clamp-2">{c.record.texts?.ta?.question??c.record.texts?.ta?.blocks?.[0]?.content}</span></button>)}{!visible.length&&<p className="text-sm text-slate-500">No matching questions.</p>}</div></section>
      <section className={box}>{!candidate?<p className="text-slate-400">Select a question to inspect.</p>:<>
        <h2 className="font-bold text-white">{candidate.record.id}</h2><TextPanel record={candidate.record}/>
        <p className="text-sm">Review: {candidate.review.state.replaceAll('_',' ')} · {candidate.review.original_key} → {candidate.review.proposed_key}</p>
        <div className="rounded-lg bg-slate-800 p-3 text-sm space-y-2"><p className="font-semibold">Textbook evidence</p><p>{candidate.record.source?.local_book??'No local textbook'} · PDF page {candidate.record.source?.pdf_page??'—'} · Printed page {candidate.record.source?.page_number??'—'}</p><p className="whitespace-pre-wrap">{candidate.record.source?.evidence}</p><p className="text-slate-400">{candidate.review.rationale}</p></div>
        {!!candidate.blockers.length?<ul className="text-sm list-disc pl-5 text-amber-300">{candidate.blockers.map(b=><li key={b}>{b}</li>)}</ul>:<>
          <label className="block text-sm font-medium">Tamil explanation (confirm or correct)</label><textarea disabled={busy} className="w-full min-h-28 rounded border border-slate-700 bg-slate-800 p-2 text-sm" value={explanation} onChange={e=>{setExplanation(e.target.value);setPreview(null);setAttest(false);}}/>
          <button disabled={busy||done.includes(candidate.record.id)} className={button} onClick={()=>void submit('preview')}>{busy?'Checking…':'Preview database release'}</button>
          {preview&&<div className="border-t border-slate-700 pt-3 space-y-3"><h3 className="font-bold">Operation: {preview.operation}</h3><p className="text-sm text-amber-300">Tamil-only; unverified English and PYQ claims are excluded.</p><p className="text-sm">Syllabus: {preview.nodes.map((n:any)=>n.title_ta||n.title_en).join(' / ')}</p><p className="text-sm">Exams: {preview.question.exam_mappings.filter((m:any)=>typeof m==='string'||m.is_relevant).map((m:any)=>typeof m==='string'?m:m.exam_id).join(', ')}</p>
            {preview.current&&<div className="rounded bg-slate-800 p-3"><h4 className="font-semibold mb-2">Existing unpublished record</h4><TextPanel record={preview.current}/>{preview.current.texts?.en&&<p className="text-amber-300 text-xs mt-2">Existing English text will be replaced by Tamil-only content.</p>}</div>}
            <div className="rounded bg-slate-800 p-3"><h4 className="font-semibold mb-2">Final learner content</h4><TextPanel record={preview.question}/></div>
            <label className="flex items-start gap-2 text-sm"><input disabled={busy} type="checkbox" checked={attest} onChange={e=>setAttest(e.target.checked)}/>I checked the cited textbook, full question/options, answer, explanation, syllabus and exam assignment. I approve this exact Tamil-only version for learners.</label><button disabled={busy||!attest} className={button} onClick={()=>void submit('approve')}>Approve & publish this question</button></div>}
        </>}
      </>}</section>
    </div>}
  </main>;
}

