import json,csv,re,hashlib
from pathlib import Path
from collections import Counter,defaultdict
from mapping_review import TOC,unit_id,unit_number,syllabus_group
ROOT=Path('Prepared-Bank/deep-review'); OUT=ROOT/'syllabus-audit'; OUT.mkdir(exist_ok=True)
def read(p):return [json.loads(x) for x in (ROOT/p).read_text(encoding='utf8').splitlines() if x.strip()]
def write(p,rows):
 with (OUT/p).open('w',encoding='utf8') as f:
  for r in rows:f.write(json.dumps(r,ensure_ascii=False)+'\n')
questions=read('canonical-drafts.ndjson'); idx={x['id']:x for x in read('hybrid/review-index.ndjson')}; packet=json.loads((ROOT/'review-release/approval-candidates.json').read_text(encoding='utf8')); reviewed={x['record']['id']:x for x in packet['candidates']}
rows=[]; coverage=defaultdict(Counter); subjects=Counter(); groups=Counter()
for q in questions:
 s=q['syllabus'];sub=s.get('subject_id');subjects[sub]+=1
 if sub!='general_tamil':continue
 group=syllabus_group(s); unit=unit_number(s.get('unit_id')); target=None; flags=[]; r=idx[q['id']]
 if group not in TOC:flags.append('unknown_textbook_group')
 elif unit is None:flags.append('no_specific_iyal')
 elif unit>len(TOC[group][1]):flags.append('iyal_not_in_supplied_2025_edition')
 else:
  target=unit_id(group,unit);coverage[(group,unit)]['raw_mapped']+=1
  if s.get('unit_id')!=target:flags.append('legacy_unit_identifier')
  lesson=s.get('lesson_id')
  if lesson and not lesson.startswith(target+'-l'):flags.append('lesson_identifier_needs_check')
  if not lesson:flags.append('no_specific_lesson')
 # Retrieval is not authoritative: consensus is a triage hint only.
 ranked=r['evidence'][:3]; iyals=[e.get('iyal') for e in ranked if e.get('iyal')]; common=Counter(iyals).most_common(1)
 evidence_iyal=common[0][0] if common and common[0][1]>=2 and not r['weak_retrieval'] else None
 if unit and evidence_iyal and unit!=evidence_iyal:flags.append('retrieval_suggests_other_iyal')
 c=reviewed.get(q['id']);new_unit=c['record']['syllabus'].get('unit_id') if c else None
 if c and c['review']['state']!='insufficient_evidence':
  u=unit_number(new_unit)
  if group in TOC and u and u<=len(TOC[group][1]):
   coverage[(group,u)]['reviewed_proposals']+=1
   if not c['blockers']:coverage[(group,u)]['approval_ready']+=1
 groups.update(flags)
 rows.append({'id':q['id'],'group':group,'original_unit_id':s.get('unit_id'),'original_lesson_id':s.get('lesson_id'),'expected_identifier_for_claimed_iyal':target,'evidence_consensus_iyal_hint':evidence_iyal,'reviewed_unit_id':new_unit,'flags':flags})
write('mapping-queue.ndjson',rows)
coverage_rows=[]
for group,(_,starts) in TOC.items():
 for unit,printed in enumerate(starts,1):
  c=coverage[(group,unit)];coverage_rows.append({'textbook_group':group,'iyal':unit,'first_printed_page':printed,'raw_mapped':c['raw_mapped'],'reviewed_proposals':c['reviewed_proposals'],'approval_ready':c['approval_ready']})
with (OUT/'textbook-coverage.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.DictWriter(f,fieldnames=coverage_rows[0]);w.writeheader();w.writerows(coverage_rows)
# Official paper-level sources verified on 20 Dec 2026. Not per-question verification.
PAPERS={
 'https://www.tnpsc.gov.in/Document/Answerkeyfinalresult/2019_19_GR_IV_FINANS_KEY.pdf':{'year':2019,'qb_code':'CCS4T/19','date':'2019-09-01','version':'A','specimen_booklet_url':'https://tnpsc.gov.in/Tentative/Document/10_09_2019_GT.pdf'},
 'https://www.tnpsc.gov.in/Document/Answerkeyfinalresult/07_22_GR_IV_FINAL_KEY.pdf':{'year':2022,'qb_code':'CCS4T/2022','date':'2022-07-24','version':'A','specimen_booklet_url':'https://www.tnpsc.gov.in/Tentative/Document/CCS4T_2022_OPT.pdf'},
 'https://www.tnpsc.gov.in/Document/Answerkeyfinalresult/01_2024_Final%20_Answer_Key_GT_GE.pdf':{'year':2024,'qb_code':'CCSE4GT/2024','date':'2024-06-09','version':'A','specimen_booklet_url':'https://www.tnpsc.gov.in/Tentative/Document/01_2024_GR_IV_GENERAL_TAMIL.pdf'},
}
claims=read('pyq-claims.ndjson'); pyq=[]
for c in claims:
 p=PAPERS.get(c.get('candidate_final_key'))
 pyq.append({**c,'paper_reference_confirmed':bool(p),'paper_metadata':p,'verified':False,'next_required':'Exact official question text and options, question number and booklet version; compare against matching final key.'})
write('pyq-provenance-queue.ndjson',pyq)
summary={'canonical_questions':len(questions),'subject_counts':dict(subjects),'tamil_mapping_reviewed':len(rows),'mapping_flags':dict(groups),'supplied_textbook_iyals':len(coverage_rows),'iyals_with_raw_records':sum(r['raw_mapped']>0 for r in coverage_rows),'iyals_with_approval_ready_records':sum(r['approval_ready']>0 for r in coverage_rows),'iyals_without_approval_ready_records':[f'{r["textbook_group"]}: Iyal {r["iyal"]}' for r in coverage_rows if not r['approval_ready']],'source_bank_scope':'Prepared-Bank only; not live DB or comprehensive official syllabus coverage','pyq_claims_raw_pre_dedup':len(claims),'official_paper_reference_confirmed':sum(x['paper_reference_confirmed'] for x in pyq),'official_papers_located':len(PAPERS),'individual_pyqs_verified':0,'pyq_reason_counts':dict(Counter(x['reason'] for x in pyq)),'official_exam_subject_gaps':['general_science','geography','history_indian_national_movement','indian_economy_tn_development','tn_history_culture_socio_political_movements','aptitude_mental_ability'],'official_syllabus_source_urls':['https://www.tnpsc.gov.in/static_pdf/syllabus/final_g4_syll_english.pdf','https://www.tnpsc.gov.in/document/english/07_2026%20Dated_11.08.2026%20English%20version.pdf']}
(OUT/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8'); print(json.dumps(summary,ensure_ascii=False,indent=2))
