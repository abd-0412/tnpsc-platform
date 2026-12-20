type Lang = {question?:string; explanation?:string; options?:Record<string,string> | (string | {id:string;text:string})[]};
export type BankItem = {
  id:string; texts?:{ta?:Lang; en?:Lang}; answer?:{correct_key?:string;correct_option_id?:string};
  source?:Record<string,unknown>; previous_year?:Record<string,unknown>;
  syllabus?:Record<string,string>; workflow?:{status?:string};
  difficulty?:string; is_archived?:boolean; deleted_at?:string|null;
  exam_mappings?:(string | {exam_id:string;is_relevant?:boolean})[];
};
export type SyllabusRow = {id:string; parent_id:string|null; level:string;title_en:string;title_ta:string;exam_ids?:string[]};
const clean = (x:unknown) => String(x ?? '').normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();
const flags = (v:unknown) => v === true || v === 'true';
function choices(lang?:Lang) {
  const options = lang?.options ?? {};
  return Array.isArray(options) ? options.map((o,i)=>typeof o==='string' ?
    {id:String.fromCharCode(65+i),text:o}:o) :
    Object.entries(options).map(([id,text])=>({id,text}));
}

export function answerIssues(q:BankItem) {
  const errors:string[]=[];
  const key=q.answer?.correct_option_id || q.answer?.correct_key;
  const ta=choices(q.texts?.ta);
  if(!clean(q.texts?.ta?.question)) errors.push('Missing Tamil prompt');
  if(q.answer?.correct_key && key!==q.answer.correct_key) errors.push('Conflicting keys');
  for(const lang of [q.texts?.ta,q.texts?.en]) {
    if(!lang || (lang===q.texts?.en && !clean(lang.question))) continue;
    const opts=choices(lang);
    const ids=new Set(opts.map(o=>o?.id));
    if((key || opts.length) && (!key || !ids.has(key) || ids.size<2 || ids.size!==opts.length ||
       opts.some(o=>!clean(o?.text) || !clean(o?.id)))) errors.push('Invalid options or key');
    if(lang===q.texts?.en && (ta.length!==opts.length || ta.some(o=>!ids.has(o?.id)))) errors.push('Translation key mismatch');
  }
  const en=choices(q.texts?.en);
  const sameSet=ta.length>1 && en.length===ta.length &&
    JSON.stringify(ta.map(o=>clean(o?.text)).sort())===JSON.stringify(en.map(o=>clean(o?.text)).sort());
  if (sameSet && ta.some(o=>clean(o?.text)!==clean(en.find(t=>t?.id===o?.id)?.text)))
    errors.push('Bilingual option order mismatch');
  return [...new Set(errors)];
}

export function reviewBank(items:BankItem[],nodes:SyllabusRow[],exam='') {
  const index=new Map(nodes.map(n=>[n.id,n]));
  const coverage=nodes.filter(n=>!exam || !n.exam_ids?.length || n.exam_ids.includes(exam))
    .map(n=>({...n,published:0,pending:0,flagged:0}));
  const counts=new Map(coverage.map(n=>[n.id,n]));
  const signatures=new Map<string,{id:string;key:string;english:string;englishSet:string}>();
  const duplicates=new Map<string,string>();
  const rows=[];
  for(const q of items) {
    if(q.is_archived || q.deleted_at || q.workflow?.status==='rejected') continue;
    if(exam && q.syllabus?.exam_scope!=='all_groups' && !q.exam_mappings?.some(m=>
      typeof m==='string'?m===exam:m.exam_id===exam && m.is_relevant!==false)) continue;
    const issues=answerIssues(q);
    const critical=issues.length>0;
    const source=q.source ?? {};
    const pyq=q.previous_year ?? {};
    const ta=q.texts?.ta;
    const opts=choices(ta);
    const texts=opts.map(o=>clean(o?.text));
    const key=q.answer?.correct_option_id || q.answer?.correct_key;
    if(!opts.length && !key) issues.push('Review non-MCQ answer');
    if(new Set(texts).size!==texts.length) issues.push('Repeated option text');
    if(!clean(source.book || source.book_name)) issues.push('Missing book');
    if(!/^[1-9]\d*$/.test(clean(source.page_number || source.page)) &&
       !/\bpage\s+[1-9]\d*/i.test(clean(source.reference))) issues.push('Missing page');
    if(!clean(source.evidence)) issues.push('Missing source evidence');
    if(clean(ta?.explanation).length<25 || texts.includes(clean(ta?.explanation))) issues.push('Review explanation');
    if(q.texts?.en?.question && !clean(q.texts.en.explanation)) issues.push('Missing English explanation');
    if(flags(pyq.claim_pending)) issues.push('Unverified PYQ claim');
    if(flags(pyq.is_pyq)||flags(pyq.is_previous_year)) {
      if(!clean(pyq.exam_name || pyq.exam) || !/^(19|20)\d{2}$/.test(clean(pyq.year)) ||
         !/^[1-9]\d*$/.test(clean(pyq.question_number)) ||
         !/^https:\/\/([a-z0-9-]+\.)*tnpsc\.gov\.in\//.test(clean(pyq.official_url))) issues.push('Incomplete PYQ citation');
    }
    const prompt=clean(ta?.question);
    if(prompt && opts.length) {
      const sig=JSON.stringify([prompt,[...texts].sort()]);
      const selected=clean(opts.find(o=>o?.id===key)?.text);
      const translated=choices(q.texts?.en);
      const english=clean(translated.find(o=>o?.id===key)?.text);
      const englishSet=JSON.stringify(translated.map(o=>clean(o?.text)).sort());
      const prior=signatures.get(sig);
      if(prior) {
        const label=prior.key!==selected || (english && prior.english && englishSet===prior.englishSet && english!==prior.english)
          ?'Possible answer conflict':'Possible duplicate';
        for(const id of [prior.id,q.id]) if(!duplicates.has(id)||label==='Possible answer conflict') duplicates.set(id,label);
      } else signatures.set(sig,{id:q.id,key:selected,english,englishSet});
    }
    const mapped=new Set<string>();
    for(const level of ['class','subject','term','unit','lesson','chapter','topic','subtopic']) {
      let id:string|undefined=q.syllabus?.[level+'_id'];
      if(!id) continue;
      if(!index.has(id) && ['lesson','unit','topic','subtopic'].includes(level)) issues.push('Unknown '+level);
      while(id && index.has(id) && !mapped.has(id)) {
        mapped.add(id);
        id=index.get(id)?.parent_id ?? undefined;
      }
    }
    if(![...mapped].some(id=>counts.has(id) && ['unit','lesson','chapter','topic','subtopic'].includes(index.get(id)!.level)))
      issues.push('No detailed mapping');
    rows.push({id:q.id,issues,critical,mapped,status:q.workflow?.status || 'draft',difficulty:q.difficulty || 'unknown',
      title:String(ta?.question || '').slice(0,110)});
  }
  const questions=rows.map(({mapped,issues,critical,...row})=>{
    const duplicate=duplicates.get(row.id);
    if(duplicate) issues.push(duplicate);
    for(const id of mapped) {
      const node=counts.get(id);
      if(!node) continue;
      if(row.status==='published') node.published++;
      else node.pending++;
      if(issues.length) node.flagged++;
    }
    const score=critical?0:Math.max(0,100-issues.length*10);
    return {...row,issues,score};
  });
  return {coverage,questions:questions.sort((a,b)=>a.score-b.score)};
}


export type Sample = {question_id:string; samples:number; correct:number};
export function difficultySignals(samples:Sample[]) {
  const result=new Map<string,string>();
  for(const {question_id,samples:n,correct} of samples) {
    if(n<20 || correct<0 || correct>n) continue;
    const rate=correct/n;
    const label=rate>=0.8?'easy':rate>=0.5?'medium':'hard';
    result.set(question_id,correct+'/'+n+' first attempts correct ('+label+')');
  }
  return result;
}
