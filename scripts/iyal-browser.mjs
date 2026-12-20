import fs from 'node:fs';
import assert from 'node:assert/strict';
import {normalizeQuestionRecord} from '../src/lib/question-import.ts';
import {answerIssues} from '../src/lib/bank-quality.ts';
import {QuestionSchema} from '../src/lib/schemas/question.ts';
const dir='Prepared-Bank/deep-review/iyal/';
const read=file=>fs.readFileSync(dir+file+'.ndjson','utf8').split('\n').filter(Boolean).map(s=>JSON.parse(s));
const rows=read('review-index');
const reviewed=read('answer-reviewed'), matched=read('passage-matched'), pending=read('pending');
const proof=new Map(read('evidence').map(r=>[r.id,r]));
const bank=new Map(read('../canonical-drafts').map(q=>[q.id,q]));
const records=[...reviewed,...matched,...pending];
assert.equal(new Set(records.map(r=>r.id)).size,records.length);
assert.deepEqual(new Set(records.map(r=>r.id)),new Set(bank.keys()));
const cards=new Map();
for(const row of [...reviewed,...matched]){
  const q=normalizeQuestionRecord(row);
  assert.equal(q.workflow.status,'draft');
  assert.deepEqual(answerIssues(q),[],q.id);
  assert.ok(QuestionSchema.safeParse({...q,version:1}).success,q.id);
  assert.equal(q.texts.ta.options.find(o=>o.id===q.answer.correct_option_id).text,proof.get(q.id).answer);
  cards.set(q.id,q);
}
for(const r of rows){
  const e=proof.get(r.id);
  r.state=r.checked?'Answer checked':e?'Completion match':'Pending';
  r.options=(cards.get(r.id)??normalizeQuestionRecord(bank.get(r.id))).texts.ta.options;
  r.pdf=e?.source.pdf_page;
  r.file=e?.source.local_book;
  r.url=e?.source.url;
  delete r.fingerprint;
  for(const p of r.pages) assert.ok(fs.existsSync((r.group.startsWith('GS')?'Social Science Books/':'Tamil Books/')+p.file));
}
rows.sort((a,b)=>a.state.localeCompare(b.state)||Number(!!b.edited)-Number(!!a.edited)||a.group.localeCompare(b.group,'en',{numeric:true})||(a.book_unit||a.unit)-(b.book_unit||b.unit));
function display(){
  const get=id=>document.getElementById(id);
  const group=get('group'),unit=get('unit'),status=get('status'),term=get('term');
  const label=g=>g.startsWith('GS')?'Polity · Class '+g.slice(2):'Tamil · Class '+g.replace('-',' · Term ');
  const groups=[...new Set(rows.map(r=>r.group))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  for(const g of groups)group.add(new Option(label(g),g));
  const modes={
    'Answer checked':r=>r.checked,
    'Completion match':r=>r.state==='Completion match',
    'Pending':r=>r.state==='Pending',
    'Inspected – evidence gap':r=>!!r.review_hold,
    'Rewritten':r=>r.edited,
    'Corrected calculations':r=>r.original_answer && r.answer!==r.original_answer && r.question.includes('மாத்திரை'),
    'Different option on page':r=>r.signal==='other_option_only' && r.state==='Pending',
    'Iyal outside book':r=>r.flags.includes('iyal_not_in_book'),
    'Exam label to check':r=>r.exam_label&&!r.flags.includes('unverified_pyq'),
    'All records':()=>true
  };
  for(const m of Object.keys(modes))status.add(new Option(m,m));
  let offset=0;
  const add=(parent,tag,text)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
  function render(){
    const selected=rows.filter(r=>(!group.value||group.value===r.group)&&modes[status.value](r));
    const units=[...new Set(selected.map(r=>r.book_unit||r.unit))].sort((a,b)=>a-b);
    const old=unit.value;
    unit.replaceChildren(new Option('All iyals',''));
    for(const u of units)unit.add(new Option(u?'Iyal '+u:'Other / GS',String(u)));
    if(units.includes(Number(old)))unit.value=old;
    const needle=term.value.toLowerCase().trim();
    const filtered=selected.filter(r=>(!unit.value||unit.value===String(r.book_unit||r.unit))&&
      [r.id,r.question,r.answer,r.evidence].join(' ').toLowerCase().includes(needle));
    const list=get('cards');
    list.replaceChildren();
    get('count').textContent=(filtered.length?offset+1:0)+'–'+Math.min(offset+20,filtered.length)+' of '+filtered.length;
    get('back').disabled=!offset;
    get('next').disabled=offset+20>=filtered.length;
    for(const r of filtered.slice(offset,offset+20)){
      const card=add(list,'article','');
      const u=r.book_unit||r.unit;
      add(card,'small',label(r.group)+(u?' · Iyal '+u:'')+' · '+r.id);
      add(card,'h3',r.question);
      const opts=add(card,'div','');
      opts.className='options';
      for(const o of r.options){
        const opt=add(opts,'div',o.id+'  '+o.text);
        if(o.id===r.key)opt.className='key';
      }
      if(r.original_answer && r.original_answer!==r.answer)add(card,'p','Previous answer · '+r.original_answer+' → Revised · '+r.answer);
      add(card,'strong',r.state+(r.edited?' · Revised wording':''));
      if(r.evidence)add(card,'p',r.evidence);
      if(r.review_hold)add(card,'em',r.review_hold);
      if(r.book_unit&&r.book_unit!==r.unit)add(card,'p','Source mapping · '+(r.unit?'Iyal '+r.unit:'Unassigned')+' → textbook Iyal '+r.book_unit);
      if(r.exam_label||r.flags.includes('unverified_pyq'))add(card,'em','Exam provenance unverified');
      const link=(file,page,title)=>{
        const a=add(card,'a',title);
        a.href='../../../'+(r.group.startsWith('GS')?'Social Science Books/':'Tamil Books/')+encodeURIComponent(file)+'#page='+page;
        a.target='_blank';a.rel='noopener';
      };
      if(r.pdf)link(r.file,r.pdf,r.reference);
      else if(r.url)add(card,'a','UN · Goal 5').href=r.url;
      else {
        add(card,'p','Search suggestions only · '+r.signal.replaceAll('_',' '));
        for(const p of r.pages)link(p.file,p.pdf,p.file+' · PDF '+p.pdf+(p.found.length?' · text found for '+p.found.join(', '):''));
      }
    }
  }
  for(const ctrl of [group,status,unit,term])ctrl.oninput=()=>{offset=0;render();};
  get('back').onclick=()=>{offset-=20;render();window.scrollTo(0,0);};
  get('next').onclick=()=>{offset+=20;render();window.scrollTo(0,0);};
  render();
}
const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TNPSC · Textbook review</title>'+
'<style>body{font:16px/1.65 system-ui;margin:auto;padding:3vw;background:#f2f5f5;max-width:1000px;color:#142d3c}small,strong{color:#086764}small{font-weight:bold}h1,h3,p{margin:6px 0}h3{white-space:pre-line;font-size:17px}section{background:#f2f5f5;position:sticky;top:0;padding:12px 0}select,button,input{background:white;border:1px solid #bdcaca;padding:9px;border-radius:8px;margin:3px;max-width:95%}article{background:white;padding:22px;margin:14px 0;box-shadow:0 2px 10px #1836360d;border-radius:16px;overflow-wrap:anywhere}a{color:#155aa0;margin-right:18px;display:inline-block}em{color:#974110;display:block}.options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:6px;margin:14px 0}.options div{background:#f3f6f8;padding:8px;border-radius:7px}.options .key{background:#fff1cc;color:#724800}@media(max-width:560px){section{position:static}}</style>'+
'<small>TNPSC / TEXTBOOK REVIEW</small><h1>Class and iyal review</h1><p>'+reviewed.length+' Tamil-language answers checked · '+matched.length+' additional passage matches · '+pending.length+' pending</p>'+
'<p>Gold shows the draft key. Checked answers use textbook iyals. Pending records use the original mapping. Exam claims and English translations require independent checks.</p>'+
'<section><select id="group" aria-label="Book"><option value="">All books</option></select><select id="status" aria-label="Status"></select><select id="unit" aria-label="Iyal"></select><input id="term" aria-label="Search" placeholder="ID or text"><br><button id="back">Previous</button> <span id="count"></span> <button id="next">Next</button></section><main id="cards"></main>'+
'<script>const rows='+JSON.stringify(rows).replaceAll('<','\\u003c')+';('+display.toString()+')();</script></html>';
fs.writeFileSync(dir+'iyal-review.html',html);
console.log({reviewed:reviewed.length,matched:matched.length,pending:pending.length,total:rows.length});

