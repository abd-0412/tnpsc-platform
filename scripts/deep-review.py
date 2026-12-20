"""Compare prepared records with local books. No database access or in-place edits."""
from collections import Counter, defaultdict
from pathlib import Path
import json, re, unicodedata, fitz
from copy import deepcopy

root=Path('Prepared-Bank')
dest=root/'deep-review'
dest.mkdir(exist_ok=True)
def read(path):
    return [json.loads(line) for line in path.read_text(encoding='utf8').splitlines() if line.strip()]
def write(name,items):
    with (dest/name).open('w',encoding='utf8') as f:
        for item in items:
            f.write(json.dumps(item,ensure_ascii=False)+'\n')
def norm(s):
    return ' '.join(unicodedata.normalize('NFC',str(s or '')).casefold().split())
def compact(s):
    # Tamil text extraction sometimes duplicates letters and vowel marks. Search only.
    s=re.sub('[^\u0b80-\u0bff0-9]','',norm(s))
    return re.sub(r'([\u0b80-\u0bff])\1+',r'\1',s)
def question(q):
    ta=q['texts']['ta']
    return ta.get('question') or ' '.join(b.get('content') or '' for b in ta.get('blocks',[]))
def options(q):
    o=q['texts']['ta']['options']
    if isinstance(o,dict): return o
    return {v['id']:v['text'] for v in o} if isinstance(o[0],dict) else dict(zip('ABCDE',o))
def answer(q):
    return options(q)[q['answer'].get('correct_option_id') or q['answer']['correct_key']]
def signature(q):
    return norm(question(q)),tuple(sorted(map(norm,options(q).values())))
def grams(s):
    return {s[i:i+7] for i in range(len(s)-6)}
def index(path):
    with fitz.open(path) as doc:
        texts=[p.get_text() for p in doc]
    pages=[compact(t) for t in texts]
    idx=defaultdict(list)
    for i,t in enumerate(pages):
        for g in grams(t):idx[g].append(i)
    return pages,idx
def rank(q,book):
    pages,idx=book
    query=compact(question(q))
    ans=compact(answer(q))
    explanation=compact(q['texts']['ta'].get('explanation'))
    scores=Counter()
    distinct=Counter()
    for g in grams(query)|grams(explanation):
        hits=idx.get(g,[])
        if 0<len(hits)<=10:
            for i in hits:
                scores[i]+=1/len(hits)
                distinct[i]+=1
    for i in scores:
        if len(ans)>=6 and ans in pages[i]: scores[i]+=5
    return [{'pdf':i+1,'answer_match':len(ans)>=6 and ans in pages[i],
             'overlap':distinct[i]} for i,_ in sorted(scores.items(),key=lambda pair:(-pair[1],pair[0]))[:3] if distinct[i]>=5]

reviews={row['id']:row for row in read(root/'quality-review.ndjson')}
qs={}; groups=defaultdict(list)
for file in sorted(root.glob('*.jsonl')):
    for q in read(file):
        assert q['id'] not in qs
        qs[q['id']]=q
        groups[signature(q)].append(q['id'])
assert qs.keys()==reviews.keys()
books={p.stem:p for p in Path('Tamil Books').glob('*.pdf')}
# One index at a time to bound memory.
suggestions={}
for title,path in books.items():
    book=index(path)
    for id,row in reviews.items():
        if row['book']==title and row['result'] not in ('answer_text_found',):
            suggestions[id]=rank(qs[id],book)
    del book

# Identical Tamil answer text can conceal a different English answer.
def en_options(q):
    obj=(q['texts'].get('en') or {}).get('options') or {}
    if isinstance(obj,dict):return obj
    return {v['id']:v['text'] for v in obj} if isinstance(obj[0],dict) else dict(zip('ABCDE',obj))
def en_answer(q):
    return en_options(q).get(q['answer'].get('correct_option_id') or q['answer']['correct_key'])
aliases={}; clusters=[]; ambiguous=set(); aligned=set(); translated_conflict=set()
for members in groups.values():
    if len(members)<2:continue
    conflict=len({norm(answer(qs[i])) for i in members})>1
    english_conflict=len({norm(en_answer(qs[i])) for i in members})>1
    same_scope=all(all(qs[i].get(k)==qs[members[0]].get(k) for k in
        ('syllabus','source','exam_mappings','previous_year','media','question_data','tags','difficulty','level','question_settings'))
        and qs[i]['texts'].get('en')==qs[members[0]]['texts'].get('en')
        and qs[i]['texts']['ta'].get('explanation')==qs[members[0]]['texts']['ta'].get('explanation')
        and len(qs[i]['texts']['ta'].get('blocks',[]))==1 for i in members)
    if english_conflict:translated_conflict.update(members)
    if same_scope and not conflict:
        primary=members[0]
        aliases.update({i:primary for i in members[1:]})
        ta=options(qs[primary])
        en=en_options(qs[primary])
        if english_conflict and len(set(ta.values()))==len(ta) and sorted(ta.values())==sorted(en.values()):
            aligned.add(primary)
        elif english_conflict: ambiguous.add(primary)
    else:
        ambiguous.update(members)
    clusters.append(dict(ids=members,keep=[i for i in members if i not in aliases],
        answer_conflict=conflict,english_answer_conflict=english_conflict,
        english_answers=[en_answer(qs[i]) for i in members],tamil_answers=[answer(qs[i]) for i in members],
        different_mapping=not same_scope))
write('duplicates.ndjson',clusters)

keys={'2019':'2019_19_GR_IV_FINANS_KEY.pdf','2022':'07_22_GR_IV_FINAL_KEY.pdf',
      '2024':'01_2024_Final%20_Answer_Key_GT_GE.pdf'}
claims=[]
for id,row in reviews.items():
    if 'Incomplete PYQ citation' not in row['issues']:continue
    meta=qs[id]['previous_year']
    exam=norm(meta.get('exam_name') or meta.get('exam'))
    year=str(meta.get('year'))
    reason='missing_question_number'
    if not re.fullmatch(r'(19|20)\d\d',year) or 'benchmark' in exam:
        reason='no_specific_paper'
    url=None
    if re.fullmatch(r'(tnpsc )?group[ _-]?(4|iv)( services)?',exam) and year in keys:
        url='https://www.tnpsc.gov.in/Document/Answerkeyfinalresult/'+keys[year]
    claims.append(dict(id=id,claim=meta,reason=reason,verified=False,candidate_final_key=url))
write('pyq-claims.ndjson',claims)
claim_ids={c['id'] for c in claims}

def fix(q):
    id=q['id']
    mapped={
        '10th-u8-q061':(9,1,'காலக்கணிதம்','The poet note names the song Kannadasan wrote in 1949.'),
        '10th-u8-q065':(8,1,'காலக்கணிதம்','The cited lines appear in the poem credited to Kannadasan.'),
        '10th-u9-q033':(30,2,'மேகம்','The poet note lists all three collections in option A.'),
        '10th-u9-q051':(30,2,'மேகம்','The poet note attributes the collection to Nagore Rumi.'),
        '10th-u9-q078':(151,7,'தேம்பாவணி','The author note identifies the title conferred by Chanda Sahib and explains its meaning.'),
    }
    if id in mapped:
        page,iyal,chapter,note=mapped[id]
        q['source'].update(page=page,page_number=str(page),reference=f'10th Tamil, printed p. {page}, PDF p. {page+10}, Iyal {iyal}',
                            chapter=chapter,local_book='10th Tamil.pdf',evidence=note)
        q['source'].pop('edition',None)
        q['syllabus'].update(unit_id=None,lesson_id=None,topic_id=None)
        q['workflow']={'status':'draft','verification_status':'pending'}
        return True
    if id not in ('10th-u8-q004','10th-u8-q008'):return False
    s=q['source']
    s.update(page=145,page_number='145',reference='10th Tamil, printed p. 145, PDF p. 155, Iyal 7',
             chapter='சங்க இலக்கியத்தில் அறம்',local_book='10th Tamil.pdf')
    s.pop('edition',None)
    # Do not assume server node IDs agree with this edition.
    q['syllabus'].update(unit_id=None,lesson_id=None,topic_id=None)
    if id.endswith('004'):
        assert 'மாங்குடி' in options(q)['D']
        for lang,prompt,opt,exp in [
            ('ta','“அறநெறி முதற்றே அரசின் கொற்றம்” என்ற புறநானூற்று அடியைப் பாடியவர் யார்?',
             'மதுரை மருதன் இளநாகனார்','புறநானூறு 55-இல் மதுரை மருதன் இளநாகனார் அரசின் வெற்றிக்கு அறநெறியே முதன்மை எனக் கூறுகிறார்.'),
            ('en','Who wrote the line in Purananuru 55 that places righteous conduct first in a ruler’s victory?',
             'Madurai Maruthan Ilanaganar','Purananuru 55 attributes this counsel on righteous rule to Madurai Maruthan Ilanaganar.')]:
            text=q['texts'][lang]
            text['question']=prompt
            text['blocks']=[dict(type='text',content=prompt,media_id=None)]
            text['options']['D']=opt
            text['explanation']=exp
        q['tags']=['சங்க இலக்கியத்தில் அறம்','அரசியல் அறம்','புறநானூறு 55']
        s.update(evidence='Printed page 145 quotes the line. Purananuru 55 identifies the poet.',
                 url='https://www.tamilvu.org/library/l1280/html/l12802d1.htm')
    else:
        s['evidence']='Printed page 145 discusses the assembly that administered justice under the heading on political ethics.'
    q['workflow']={'status':'draft','verification_status':'pending'}
    return True

canonical=[]; rows=[]; held=[]; retained=[]; corrected=[]; reasons=Counter()
for id,orig in qs.items():
    row=reviews[id]
    q=deepcopy(orig)
    flags=[]
    fixed=fix(q)
    if fixed:
        corrected.append(q)
        flags.append('remap_lesson')
    if id in claim_ids:flags.append('unverified_pyq')
    if id in aligned:
        q['texts']['en']['options']=deepcopy(options(q))
        assert en_answer(q)==answer(q)
        flags.append('aligned_options')
    if id in ambiguous:
        flags.append('translation_review')
        if id in translated_conflict:
            q['texts'].pop('en',None)
            q['language_status']='tamil_only'
    if id not in aliases:
        q['workflow']={'status':'draft','verification_status':'pending'}
        if id in claim_ids:
            q['previous_year']={'is_pyq':False,'is_previous_year':False,'claim_pending':True}
        canonical.append(q)
    if row['result']=='outside_book' and not fixed:flags.append('invalid_page')
    if 'Missing page' in row['issues']:flags.append('missing_page')
    if 'Repeated option text' in row['issues']:flags.append('repeated_option')
    if id in aliases:flags.append('equivalent_copy')
    if flags:
        held.append(id)
    else:
        retained.append(q)
    reasons.update(flags)
    rows.append(dict(id=id,flags=flags,alias_of=aliases.get(id),title=question(q)[:130],answer=answer(q),
        book=row['book'],original_page=row['printed_page'],corrected_page=q["source"]["page"] if fixed else None,
        candidates=suggestions.get(id,[]),original_result=row['result'],english_answer=en_answer(orig)))
write('review.ndjson',rows)
write('canonical-drafts.ndjson',canonical)
write('aliases.ndjson',({'id':id,'canonical_id':other} for id,other in aliases.items()))
write('corrected-drafts.ndjson',corrected)
write('retained-drafts.ndjson',retained)
write('held-ids.ndjson',({'id':id} for id in held))
assert len(held)+len(retained)==len(qs)
summary=dict(total=len(qs),retained_drafts=len(retained),held=len(held),flags=dict(reasons),
    duplicate_groups=len(clusters),duplicate_members=sum(len(c['ids']) for c in clusters),
    conflicting_groups=sum(c['answer_conflict'] for c in clusters),
    canonical=len(canonical),english_conflicts=sum(c["english_answer_conflict"] for c in clusters),equivalent_copies=len(aliases),pyq=len(claims),specific_final_key_candidates=sum(bool(c['candidate_final_key']) for c in claims),
    no_specific_paper=sum(c['reason']=='no_specific_paper' for c in claims),
    outside_with_candidate=sum('invalid_page' in row['flags'] and bool(row['candidates']) for row in rows))
(dest/'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf8')
print(summary)
