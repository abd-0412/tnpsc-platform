import fs from 'node:fs';
import assert from 'node:assert/strict';
import {normalizeQuestionRecord} from '../src/lib/question-import.ts';
import {answerIssues} from '../src/lib/bank-quality.ts';
const path='Prepared-Bank/deep-review/';
const read=name=>fs.readFileSync(path+name+'.ndjson','utf8').trim().split(/\r?\n/).filter(Boolean).map(l=>JSON.parse(l));
const rows=read('review');
const byId=new Map(rows.map(r=>[r.id,r]));
assert.equal(byId.size,rows.length);
const held=new Set(read('held-ids').map(q=>q.id));
const aliases=new Map(read('aliases').map(q=>[q.id,q.canonical_id]));
const seen=new Set();
for(const raw of read('canonical-drafts')){
  const q=normalizeQuestionRecord(raw);
  assert.ok(!seen.has(q.id) && byId.has(q.id) && !aliases.has(q.id));
  seen.add(q.id);
  assert.equal(q.workflow.status,'draft');
  assert.deepEqual(answerIssues(q),[],q.id);
  if(byId.get(q.id).flags.includes('translation_review')) assert.ok(!q.texts.en);
  if(byId.get(q.id).flags.includes('unverified_pyq')) assert.ok(!q.previous_year.is_pyq);
}
assert.equal(seen.size+aliases.size,rows.length);
for(const [id,canonical] of aliases) assert.ok(held.has(id)&&seen.has(canonical));
for(const row of rows) assert.equal(held.has(row.id),row.flags.length>0);
const retained=read('retained-drafts');
assert.equal(retained.length+held.size,rows.length);
for(const q of retained) assert.ok(!held.has(q.id)&&seen.has(q.id));
for(const q of read('corrected-drafts')){
  const row=byId.get(q.id);
  assert.equal(row.corrected_page,q.source.page);
  row.note=q.source.evidence;
  row.title=q.texts.ta.question || q.texts.ta.blocks[0].content;
}
for(const c of read('pyq-claims')){
  const row=byId.get(c.id);
  row.claim=[c.claim.exam_name||c.claim.exam,c.claim.year,c.reason].filter(Boolean).join(' · ');
  row.key=c.candidate_final_key;
}
for(const pair of read('duplicates')){
  for(const id of pair.ids) byId.get(id).comparison=pair.ids.map((key,i)=>key+' → '+pair.english_answers[i]).join('  /  ');
}
rows.sort((a,b)=>Number(!!b.corrected_page)-Number(!!a.corrected_page)||b.flags.length-a.flags.length);
const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TNPSC · Draft review</title>'+
'<style>body{margin:0;background:#f4f6f9;color:#162941;font:16px/1.65 system-ui}main{max-width:990px;margin:auto;padding:4vw}h1{margin:0;letter-spacing:-1px}small{font-weight:bold;color:#156b66}section{position:sticky;top:0;background:#f4f6f9;padding:10px 0}input,select,button{font:inherit;border:1px solid #b6c2cd;background:white;border-radius:9px;padding:6px;margin:3px;max-width:90%}button{cursor:pointer}article{background:white;padding:18px;border-radius:14px;margin:10px 0;overflow-wrap:anywhere;border:1px solid #dbe2ec}b{display:block;margin:8px 0}p{margin:5px 0}em{color:#954313;font-style:normal}a{color:#006b72}</style>'+
'<main><small>TNPSC  /  PHASE 2.1</small><h1>Question review</h1><p>Original IDs are preserved. PDF suggestions are text matches only. Confirm the printed page and question before approval.</p>'+
'<section><select aria-label="Issue" id="issue"><option value="held">Held for review</option><option value="all">All questions</option></select><input id="term" aria-label="Search" placeholder="ID, book, question or page"><button id="back">Previous</button><button id="more">Next</button><div id="count"></div></section><div id="results"></div></main>'+
'<script>const rows='+JSON.stringify(rows).replaceAll('<','\\u003c')+';\n'+
'';
function browser(){
  const el=id=>document.getElementById(id);
  let start=0;
  for(const label of [...new Set(rows.flatMap(x=>x.flags))].sort()){
    el('issue').add(new Option(label.replaceAll('_',' '),label));
  }
  function draw(){
    const filter=el('issue').value;
    const term=el('term').value.trim().toLowerCase();
    const list=rows.filter(r=>(filter==='all'||(filter==='held'?r.flags.length:r.flags.includes(filter)))&&
      [r.id,r.title,r.book,r.original_page,r.corrected_page,r.answer].join(' ').toLowerCase().includes(term));
    el('count').textContent=(list.length?start+1:0)+'–'+Math.min(start+25,list.length)+' of '+list.length;
    el('back').disabled=start===0;
    el('more').disabled=start+25>=list.length;
    el('results').replaceChildren();
    for(const r of list.slice(start,start+25)){
      const card=document.createElement('article');
      const add=(tag,text)=>{const item=document.createElement(tag);item.textContent=text;card.append(item);return item;};
      add('small',r.id+' · '+r.book);
      add('b',r.title);
      add('p','Draft answer · '+r.answer);
      if(r.flags.length)add('em',r.flags.join(' · ').replaceAll('_',' '));
      if(r.alias_of)add('p','Retained ID · '+r.alias_of);
      if(r.comparison)add('p','Original English key results · '+r.comparison);
      if(r.claim)add('p','Unverified claim · '+r.claim);
      if(r.key)add('a','Candidate final key · booklet and question matching required').href=r.key;
      add('p','Original page · '+(r.original_page||'missing'));
      if(r.corrected_page)add('p','Corrected printed page · '+r.corrected_page+' — '+r.note);
      else if(r.candidates.length)add('p','Possible PDF pages · '+r.candidates.map(p=>p.pdf+(p.answer_match?' (answer text found)':'')).join(', '));
      el('results').append(card);
    }
  }
  el('term').oninput=el('issue').onchange=()=>{start=0;draw();};
  el('back').onclick=()=>{start-=25;draw();window.scrollTo(0,0);};
  el('more').onclick=()=>{start+=25;draw();window.scrollTo(0,0);};
  draw();
}
fs.writeFileSync(path+'review.html',html+'('+browser.toString()+')();</script></html>');
console.log('Review checks passed:',rows.length,'original IDs,',seen.size,'canonical drafts,',held.size,'held records.');
