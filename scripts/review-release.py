"""Build a review packet, never mutate source banks or connect to Supabase."""
import copy
import hashlib
import json
import re
from pathlib import Path
from collections import Counter
from mapping_review import apply_reviewed_mapping

ROOT = Path('Prepared-Bank/deep-review')
def rows(name):
    return [json.loads(line) for line in (ROOT/name).read_text(encoding='utf-8').splitlines() if line.strip()]
def digest(q):
    return hashlib.sha256(json.dumps(q, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
def key(q):
    return q['answer'].get('correct_option_id') or q['answer'].get('correct_key')
def tamil_only(value):
    if isinstance(value, dict):
        return {k:tamil_only(v) for k,v in value.items() if k != 'en' and not k.endswith('_en')}
    if isinstance(value, list): return [tamil_only(v) for v in value]
    return value

def build():
    original = {q['id']:q for q in rows('canonical-drafts.ndjson')}
    evidence = {q['id']:q for q in rows('iyal/evidence.ndjson')}
    index = {q['id']:q for q in rows('hybrid/review-index.ndjson')}
    result = []
    def add(q, review, blockers):
        q = copy.deepcopy(q)
        old = original[q['id']]
        if digest(old) != review['fingerprint']: blockers.append('Original question changed since review')
        if not q['syllabus'].get('unit_id'): blockers.append('Iyal/unit mapping requires correction')
        iyal = q['source'].get('textbook_iyal')
        unit = re.search(r'(?:^unit_|-[iu])(\d+)(?:-|$)', q['syllabus'].get('unit_id') or '')
        if iyal and (not unit or int(unit[1]) != iyal): blockers.append('Textbook iyal differs from bank mapping')
        if not q['source'].get('local_book') or not q['source'].get('pdf_page') or not q['source'].get('evidence'):
            blockers.append('Local page evidence missing')
        if q['syllabus'].get('subject_id') == 'general_tamil' and not iyal:
            blockers.append('Textbook iyal not confirmed')
        q['texts'] = {'ta':q['texts']['ta']}
        q['question_data'] = tamil_only(q.get('question_data',{}))
        q['language_status'] = 'tamil_only'
        q['previous_year'] = {'is_pyq':False,'is_previous_year':False,'claim_pending':bool(old.get('previous_year',{}).get('claim_pending') or old.get('previous_year',{}).get('is_pyq') or old.get('previous_year',{}).get('is_previous_year'))}
        q['tags'] = [s for s in q.get('tags',[]) if not re.search(r'pyq|previous.year',s,re.I)]
        q['workflow'] = {'status':'draft','verification_status':'pending'}
        question = q['texts']['ta'].get('question') or ' '.join(b.get('content','') for b in q['texts']['ta'].get('blocks',[]))
        if re.search(r'\bPYQ\b|previous year',question,re.I): blockers.append('Unverified PYQ wording in question')
        review['original_key'] = key(old)
        review['proposed_key'] = key(q)
        result.append({'record':q,'review':review,'blockers':sorted(set(blockers))})
    for q in rows('iyal/answer-reviewed.ndjson'):
        e = evidence[q['id']]
        add(q,{'state':'manual_answer_review','fingerprint':e['fingerprint'],'rationale':e['source']['evidence']},[])
    for p in rows('hybrid/proposal-review.ndjson'):
        q = copy.deepcopy(original[p['id']]); b=[]
        if p['review_state']=='insufficient_evidence':
            b.append('Insufficient evidence; rewrite or find a better source')
        else:
            src = p['sources'][0]; cite=next(c for c in p['citations'] if c['ref']==src['ref'])
            found = next((e for e in index[q['id']]['evidence'] if e['ref']==src['ref']),{})
            q['source'] = {'book':src['file'],'local_book':src['file'],'pdf_page':src['pdf'],'page_number':str(src['printed']) if src['printed'] is not None else None,'textbook_iyal':found.get('iyal'),'evidence':cite['quote'],'reference':f"{src['file']}, PDF page {src['pdf']}",'book_sha256':src['book_sha256']}
            q['answer'] = {'correct_key':p['proposed_key'],'correct_option_id':p['proposed_key'],'accepted_keys':[p['proposed_key']]}
            if p['id']=='10th-u8-q126':
                q['texts']['ta']['question']='பத்தாம் வகுப்புத் தமிழ்ப் பாடநூலின்படி வெண்பா எத்தனை வகைப்படும்?'
                q['texts']['ta']['explanation']='குறள் வெண்பா, சிந்தியல் வெண்பா, நேரிசை வெண்பா, இன்னிசை வெண்பா, பஃறொடை வெண்பா ஆகிய ஐந்து வகைகள் பாடநூலில் தரப்பட்டுள்ளன.'
            # All machine proposals require fresh human review of explanation.
        add(q,{'state':p['review_state'],'fingerprint':p['fingerprint'],'rationale':p['rationale'],'citations':p['citations']},b)
    # New curated decisions supersede earlier proposals for the same canonical
    # ID. They must still pass the same release protections and fingerprint check.
    high_risk = ROOT/'high-risk/correction-review.json'
    if high_risk.exists():
        packet = json.loads(high_risk.read_text(encoding='utf-8'))
        assert packet['format'] == 'tnpsc-review-release-v1'
        ids = {c['record']['id'] for c in packet['candidates']}
        result[:] = [c for c in result if c['record']['id'] not in ids]
        for c in packet['candidates']:
            add(c['record'],c['review'].copy(),list(c['blockers']))
    assert len({x['record']['id'] for x in result}) == len(result)
    out=ROOT/'review-release'; out.mkdir(exist_ok=True)
    mapping_patches=apply_reviewed_mapping(result)
    (out/'source-mapping-corrections.json').write_text(json.dumps(mapping_patches,ensure_ascii=False,indent=2),encoding='utf-8')
    counts={'total':len(result),'ready_for_admin_review':sum(not r['blockers'] for r in result),'held':sum(bool(r['blockers']) for r in result),'published':0,'hold_reasons':dict(Counter(b for r in result for b in r['blockers']))}
    counts['source_mapping_proposals']=len(mapping_patches)
    counts['mapping_only_holds_resolved']=sum(not r['was_ready'] and r['ready'] for r in mapping_patches)
    (out/'approval-candidates.json').write_text(json.dumps({'format':'tnpsc-review-release-v1','summary':counts,'candidates':result},ensure_ascii=False,indent=2),encoding='utf-8')
    (out/'summary.json').write_text(json.dumps(counts,indent=2),encoding='utf-8')
    print(json.dumps(counts,indent=2))
if __name__=='__main__': build()
