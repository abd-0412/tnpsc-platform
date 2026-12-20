"""Curated high-risk review: produce draft patches and holds only; never write to DB."""
import copy,json,hashlib,re
from pathlib import Path
from collections import Counter
from bisect import bisect_right
import fitz
ROOT=Path('Prepared-Bank/deep-review')
OUT=ROOT/'high-risk'; OUT.mkdir(exist_ok=True)
TOC={'6-1':(8,[2,20,42]),'6-2':(10,[2,26]),'6-3':(8,[2,24,42]),'7-3':(10,[2,20,46]),'7-1':(8,[2,24,48]),'8':(10,[2,24,48,68,92,114,132,156]),'9':(10,[2,24,50,82,106,130,154]),'10':(10,[2,24,46,72,94,122,144]),'11':(12,[2,22,58,80,110,134])}
def read(f): return [json.loads(s) for s in (ROOT/f).read_text(encoding='utf8').splitlines() if s.strip()]
def digest(q): return hashlib.sha256(json.dumps(q,sort_keys=True,ensure_ascii=False).encode()).hexdigest()
def book(group):
 n,_,term=group.partition('-'); return f'{n}th Tamil'+(f' - Term {term}' if term else '')+'.pdf'
# (book group, PDF page, key, replacement distractors, Tamil rationale, optional prompt)
FIX={
 '6th-t1-u3-076':('6-1',58,'D',{'A':'பசி + இன்றி; படி + அறிவு','C':'பசி + யின்றி; படிப்பு + வறிவு'},'மதிப்பீட்டுப் பகுதியில் பசியின்றி = பசி + இன்றி; படிப்பறிவு = படிப்பு + அறிவு. ஒரே சரியான இணை D.',None),
 '6th-t2-u1-009':('6-2',13,'B',{'A':'இவை + யெட்டும்'},'பாடநூல் மதிப்பீட்டில் இவை + எட்டும் என்பதன் புணர்ச்சி இவையெட்டும். எனவே பிரித்தால் இவை + எட்டும்.',None),
 '6th-t2-u1-020':('6-2',15,'D',{'A':'கண்ணு + இறங்கு','C':'கண் + இறங்கு'},'பாடநூல் மதிப்பீட்டில் கண்ணுறங்கு என்பது கண் + உறங்கு எனப் பிரிகிறது.',None),
 '6th-t2-u1-089':('6-2',19,'D',{'A':'கதிருமுற்றியது'},'பாடநூலில் கதிர் முற்றியதும் என வரும். கதிர் + முற்றியது சேரும்போது கதிர்முற்றியது ஆகும்.',None),
 '6th-t2-u2-010':('6-2',38,'B',{'A':'நாடன்ற','D':'நாடுஅன்ற'},'மதிப்பீட்டில் நாடு + என்ற என்பதன் சரியான புணர்ச்சி நாடென்ற.',None),
 '6th-t2-u2-009':('6-2',38,'D',{'A':'நான் + நிலம்','B':'நா + னிலம்'},'மதிப்பீட்டில் நானிலம் என்பது நான்கு + நிலம் எனப் பிரிகிறது.',None),
 '6th-t2-u2-045':('6-2',45,'D',{'B':'வணிகத்துசாத்து'},'மதிப்பீட்டில் வணிகம் + சாத்து சேர்ந்து வணிகச்சாத்து ஆகிறது.',None),
 '6th-t3-u2-008':('6-3',33,'D',{'A':'தமதுயிர்','B':'தம்உயிர்','C':'தம்முஉயிர்'},'பாடநூல் மதிப்பீட்டில் தம் + உயிர் = தம்முயிர்.',None),
 '6th-t3-u2-076':('6-3',46,'D',{'A':'மாசு + இலை'},'மனத்துக்கண் மாசிலன் என்ற குறளில் மாசு இல்லாதவன் எனப் பொருள். மாசிலன் என்பதை மாசு + இலன் என்று பிரிக்கலாம்.',None),
 '6th-t3-u3-071':('6-3',61,'C',{'A':'உறுப்பு + க்கொடை'},'உறுப்புக் கொடை என்பது உறுப்பு + கொடை; இடையில் க் மிகுந்துள்ளது. பாடநூலில் உறுப்புக் கொடை என்ற தொடர் இடம்பெறுகிறது.',None),
 '7th-t1-u2-132':('7-1',34,'D',{'A':'காடெ + ல்லாம்'},'காடு பாடலின் மதிப்பீட்டில் காடெல்லாம் என்பது காடு + எல்லாம் எனப் பிரிகிறது.',None),
 '8th-u2-q273':('8',56,'A',{'B':'நெடுதேர்'},'பாடநூல் மதிப்பீட்டில் நெடுமை + தேர் என்பதன் சரியான சேர்க்கை நெடுந்தேர்.',None),
 '9th-u1-q114':('9',26,'B',{},'உயிரளபெடை மூன்று வகை: செய்யுளிசை, இன்னிசை, சொல்லிசை அளபெடை.',None),
 '9th-u1-q119':('9',26,'C',{},'ங், ஞ், ண், ந், ம், ன், வ், ய், ல், ள் ஆகிய பத்து மெய்களும் ஃ ஆய்தமும் சேர்த்து பதினொன்று.',None),
 '10th-u1-q114':('9',26,'B',{},'ஒன்பதாம் வகுப்புப் பாடநூலில் உயிரளபெடை மூன்று வகை என்று தரப்பட்டுள்ளது.',None),
 '10th-u1-q120':('9',26,'D',{},'ஒன்பதாம் வகுப்புப் பாடநூலின்படி பத்து மெய்களும் ஆய்த எழுத்தும் அளபெடுக்கும்; மொத்தம் 11.',None),
 '7th-t3-u3-q252':('7-3',57,'D',{},'பாடநூலின் நூல்வெளி குறிப்பில் கண்ணதாசனின் இயற்பெயர் முத்தையா என்று கூறப்பட்டுள்ளது.',None),
 '10th-u8-q058':('7-3',57,'B',{},'ஏழாம் வகுப்புத் தமிழ் நூல்வெளியில் கண்ணதாசனின் இயற்பெயர் முத்தையா எனத் தரப்பட்டுள்ளது.',None),
 '10th-u8-q120':('10',166,'D',{},'எழுத்து, அசை, சீர், தளை, அடி, தொடை என்ற ஆறு உறுப்புகளைக் கொண்டது யாப்பு.',None),
 '10th-u8-q126':('10',166,'A',{},'குறள் வெண்பா, சிந்தியல் வெண்பா, நேரிசை வெண்பா, இன்னிசை வெண்பா, பஃறொடை வெண்பா என ஐந்து வகைகள் பாடநூலில் தரப்பட்டுள்ளன.','பத்தாம் வகுப்புத் தமிழ்ப் பாடநூலின்படி வெண்பா எத்தனை வகைப்படும்?'),
 '11th_tamil_u5_q146-v-2d68f48aec28ae7cafdc':('10',166,'A',{},'பத்தாம் வகுப்புப் பாடநூல் வெண்பாவை ஐந்து வகையாகப் பிரிக்கிறது.','பத்தாம் வகுப்புத் தமிழ்ப் பாடநூலின்படி வெண்பா எத்தனை வகைப்படும்?'),
 '12th_tamil_u4_q721-v-d2285e319fae694c739f':('10',166,'A',{},'பத்தாம் வகுப்புப் பாடநூலில் யாப்பின் ஆறு உறுப்புகள் தரப்பட்டுள்ளன.',None),
 '6th-t3-u3-084':('6-3',66,'D',{},'காரணச்சிறப்புப்பெயருக்குப் பாடநூலில் வளையல், மரங்கொத்தி ஆகியன எடுத்துக்காட்டாகத் தரப்பட்டுள்ளன.',None),
 '6th-t3-pyq-064':('6-3',66,'D',{},'காரணச்சிறப்புப்பெயருக்குப் பாடநூலில் மரங்கொத்தி ஓர் எடுத்துக்காட்டு.',None),
 '11th_tamil_u2_q006':('11',37,'B',{'A':'வேப்பங்கொட்டை','C':'நொச்சி இலை','D':'பிரண்டை'},'பாடநூல் உரையாடலில் வேப்பங்கொட்டை, நொச்சி இலை, புங்கன், பிரண்டை, கற்றாழை ஆகியவை கோமியத்தில் ஊறவைக்கப்படுகின்றன. யூகலிப்டஸ் குறிப்பிடப்படவில்லை.','பதினொன்றாம் வகுப்புத் தமிழ் உரையாடலில் இயற்கைப் பூச்சி விரட்டிக்காகக் குறிப்பிடப்படாத பொருள் எது?'),
 '11th_tamil_u2_q006-v-a0a2d1b2045928415124':('11',37,'B',{'A':'புங்கன்','C':'கற்றாழை','D':'பிரண்டை'},'பாடநூலில் வேப்பங்கொட்டை, நொச்சி இலை, புங்கன், பிரண்டை, கற்றாழை குறிப்பிடப்படுகின்றன; யூகலிப்டஸ் இல்லை.','பதினொன்றாம் வகுப்புத் தமிழ் உரையாடலில் இயற்கைப் பூச்சி விரட்டிக்காகக் குறிப்பிடப்படாத பொருள் எது?'),
 '6th-t1-u2-022':('6-1',32,'B',{'B':'கூற்றுகள் 1, 2 ஆகியவை சரியானவை; 3, 4 தவறானவை'},'பாடநூலின்படி ஆண் குருவியின் தொண்டை கருப்பு; உடல் அடர் பழுப்பு. பெண் குருவியின் உடல் மங்கலான பழுப்பு. வாழ்நாள் 10 முதல் 13 ஆண்டுகள். எனவே 1, 2 மட்டும் சரி.',None),
 '6th-t1-u2-038':('6-1',32,'B',{},'பாடநூலின்படி 3 முதல் 6 முட்டைகள், 14 நாட்கள் அடைகாத்தல், 15ஆம் நாள் குஞ்சு பொரித்தல், 10 முதல் 13 ஆண்டுகள் வாழ்நாள். வரிசை 2, 1, 4, 3.',None),
}
EXTRA={'6th-t1-u2-022','6th-t1-u2-038'}
# One equivalent primary per cross-book duplicate pair. Do not release redundant variants.
REDUNDANT={'10th-u1-q114','10th-u1-q120','10th-u8-q058','11th_tamil_u5_q146-v-2d68f48aec28ae7cafdc','12th_tamil_u4_q721-v-d2285e319fae694c739f','6th-t3-pyq-064','11th_tamil_u2_q006-v-a0a2d1b2045928415124'}
HOLDS={
 '6th-t2-pyq-051':'Duplicate correct options; precise textbook split and PYQ provenance not located.',
 '6th-t3-u2-030':'Matching options A/B identical; source says tree sap carries memories, dew is sacred, and water is kin — rewrite incorrect matching descriptions before approval.',
 '6th-t3-u3-051':'A/D duplicate; மனித + நேயம் is also plausible. Replace question with unambiguous source-supported exercise.',
 '6th-t3-u3-066':'A/B identical; source checks required for all statements, particularly rank claim (time-sensitive).',
 '12th_tamil_u1_q123-v-0a159b7b80cb6c0c4174':'A/D duplicate and B/C can both be grammatically correct. Rewrite to test one specific sandhi rule.',
}

def run():
 originals={x['id']:x for x in read('canonical-drafts.ndjson')}; index=[x for x in read('hybrid/review-index.ndjson') if x['lane']=='correction_first' or x['id'] in EXTRA]; out=[]
 for r in index:
  id=r['id']; q=copy.deepcopy(originals[id]); assert digest(q)==r['fingerprint']; raw=q['texts']['ta']; oldkey=r['key']; blockers=[]; changes=[]
  if id in FIX:
   group,pdf,k,edits,reason,prompt=FIX[id]; fname=book(group); path=Path('Tamil Books')/fname
   with fitz.open(path) as d: assert 1<=pdf<=len(d) and d[pdf-1].get_text().strip()
   offset,starts=TOC[group]; printed=pdf-offset; iyal=bisect_right(starts,printed)
   opt=dict(r['options']); opt.update(edits); assert len(set(opt.values()))==len(opt) and k in opt
   question=prompt or r['question']
   if id in EXTRA:
    question='பாடநூலின்படி '+question
    if id=='6th-t1-u2-038':question=question.replace('10 முதல் 14 ஆண்டுகள்','10 முதல் 13 ஆண்டுகள்').replace('சராசரி வாழ்நாள்','வாழ்நாள்')
    prompt=question
   raw.clear(); raw.update(question=question,options=opt,explanation=reason)
   q['answer']={'correct_key':k,'correct_option_id':k,'accepted_keys':[k]}
   q['source']={'book':fname,'local_book':fname,'pdf_page':pdf,'page_number':str(printed),'textbook_iyal':iyal,'reference':f'{fname}, printed page {printed}, PDF page {pdf}','evidence':reason,'book_sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
   if id in EXTRA:
    q['source'].update(pdf_pages=[31,32],page_number='23–24',reference=f'{fname}, printed pages 23–24, PDF pages 31–32')
   if k!=oldkey: changes.append('answer_key')
   if edits:changes.append('options')
   if prompt:changes.append('question')
   if not changes:changes.append('answer_supported')
   if r['unit']!=iyal or r['group']!=group: blockers.append(f'Textbook mapping: {group}, iyal {iyal}; original: {r["group"]}, iyal {r["unit"]}. Remap explicitly.')
   if id in REDUNDANT: blockers.append('Equivalent question already represented by another reviewed candidate; keep one variant.')
   if not q['syllabus'].get('unit_id'):blockers.append('Unit mapping absent.')
   state='manual_answer_review'
  else:
   blockers.append(HOLDS.get(id,'Same-prompt alternatives need exact source and answer-text comparison; no reliable page evidence confirmed.'))
   reason=blockers[0]; state='insufficient_evidence'
  q['texts']={'ta':q['texts']['ta']}; q['language_status']='tamil_only'; q['previous_year']={'is_pyq':False,'is_previous_year':False,'claim_pending':bool(q.get('previous_year',{}).get('claim_pending') or q.get('previous_year',{}).get('is_pyq') or q.get('previous_year',{}).get('is_previous_year'))}; q['workflow']={'status':'draft','verification_status':'pending'}
  out.append({'record':q,'review':{'state':state,'fingerprint':r['fingerprint'],'original_key':oldkey,'proposed_key':q['answer'].get('correct_option_id') or q['answer'].get('correct_key'),'rationale':reason},'blockers':blockers,'changes':changes})
 assert len(out)==len(index)==56
 issue_ids={r['id'] for r in index if 'duplicate_option_text' in r['issues']}
 summary={'total':len(out),'priority_queue':54,'additional_rewrites':2,'source_supported':sum(x['review']['state']=='manual_answer_review' for x in out),'edited_questions':sum(any(t!='answer_supported' for t in x['changes']) for x in out),'changed_keys':sum('answer_key' in x['changes'] for x in out),'option_edited':sum('options' in x['changes'] for x in out),'duplicate_option_repairs':sum('options' in x['changes'] and x['record']['id'] in issue_ids for x in out),'ready_for_admin_review':sum(not x['blockers'] for x in out),'held':sum(bool(x['blockers']) for x in out),'published':0}
 (OUT/'correction-review.json').write_text(json.dumps({'format':'tnpsc-review-release-v1','summary':summary,'candidates':out},ensure_ascii=False,indent=2),encoding='utf8');(OUT/'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf8');print(json.dumps(summary,indent=2))
if __name__=='__main__':run()
