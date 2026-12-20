"""Find textbook passages independently of the claimed answer and source page."""
import json,re,unicodedata,fitz,hashlib
from pathlib import Path
from collections import defaultdict,Counter
from bisect import bisect_right

# Printed first lesson pages transcribed from the supplied contents tables.
# Each tuple contains the front matter length and first lesson pages per iyal.
toc={'6-1':(8,[2,20,42]),'6-2':(10,[2,26]),'6-3':(8,[2,24,42]),
     '7-1':(8,[2,24,48]),'7-2':(10,[2,22]),'7-3':(10,[2,20,46]),
     '8':(10,[2,24,48,68,92,114,132,156]),'9':(10,[2,24,50,82,106,130,154]),
     '10':(10,[2,24,46,72,94,122,144]),'11':(12,[2,22,58,80,110,134]),
     '12':(12,[2,22,50,74,106,130])}
base=Path('Prepared-Bank/deep-review')
out=base/'iyal'
out.mkdir(exist_ok=True)
def read(name):
    return {q['id']:q for q in map(json.loads,(base/(name+'.ndjson')).read_text(encoding='utf8').splitlines())}
def write(name,rows):
    with (out/name).open('w',encoding='utf8') as f:
        for row in rows:f.write(json.dumps(row,ensure_ascii=False)+'\n')
def text(q):
    t=q['texts']['ta']
    return t.get('question') or ' '.join(b.get('content','') for b in t['blocks'])
def choices(q):
    o=q['texts']['ta']['options']
    if isinstance(o,dict):return o
    return {v['id']:v['text'] for v in o} if isinstance(o[0],dict) else dict(zip('ABCDE',o))
def clean(s):
    t=unicodedata.normalize('NFC',re.sub('[^\u0b80-\u0bff0-9]','',str(s)))
    return re.sub(r'([\u0b80-\u0bff])\1+',r'\1',t)
def grams(t):
    return {t[i:i+6] for i in range(len(t)-5)}
def iyal_id(q):
    unit=q['syllabus'].get('unit_id') or ''
    if 'bridging' in unit or 'revision' in unit or 'megapack' in unit:return 0
    m=re.search(r'(?:^unit_|-[iu])(\d+)(?:-|$)',unit)
    return int(m[1]) if m else 0
def files(group):
    if group.startswith('GS'):
        std=group[2:]
        return sorted(Path('Social Science Books').glob(std+'th '+('Political Science' if int(std)>10 else 'Social Science')+'*.pdf'))
    n,_,term=group.partition('-')
    return [Path('Tamil Books')/(n+'th Tamil'+(' - Term '+term if term else '')+'.pdf')]
def index(group):
    pages=[];idx=defaultdict(list)
    for file in files(group):
        with fitz.open(file) as pdf:
            for i,p in enumerate(pdf,1):
                if group in toc and i<=toc[group][0]:continue
                raw=' '.join(p.get_text().split())
                s=clean(raw)
                for g in grams(s):idx[g].append(len(pages))
                pages.append((file.name,i,s,raw))
    return pages,idx
def search(q,group,pages,idx):
    hits=Counter()
    for g in grams(clean(text(q))):
        matches=idx.get(g,[])
        if 0<len(matches)<=12:
            for i in matches:hits[i]+=1/len(matches)
    result=[]
    for i,score in sorted(hits.items(),key=lambda t:(-t[1],t[0]))[:3]:
        if score<3:continue
        name,page,content,raw=pages[i]
        printed=unit=None
        if group in toc:
            offset,starts=toc[group]
            printed=page-offset
            unit=bisect_right(starts,printed)
        options={k:clean(v) for k,v in choices(q).items()}
        found=[k for k,v in options.items() if len(v)>=4 and v in content]
        result.append(dict(file=name,pdf=page,printed=printed,iyal=unit,score=round(score,1),found=found))
    return result
def run():
    questions=read('canonical-drafts')
    reviews=read('review')
    by_group=defaultdict(list)
    for q in questions.values():
        syl=q['syllabus']
        group=str(syl['class'])
        if syl['subject_id']!='general_tamil':group='GS'+group
        elif int(group)<8:group+='-'+str(syl['term'])
        by_group[group].append(q)
    rows=[]
    for group,items in sorted(by_group.items()):
        pages,idx=index(group)
        assert pages,group
        for q in items:
            id=q['id']; old=reviews[id]; unit=iyal_id(q)
            key=q['answer'].get('correct_option_id') or q['answer']['correct_key']
            found=search(q,group,pages,idx)
            best=found[0] if found else {}
            flags=old['flags'].copy()
            if group in toc:
                if unit>len(toc[group][1]):flags.append('iyal_not_in_book')
                elif unit and best.get('iyal') and unit!=best['iyal']:flags.append('check_iyal')
            if not found:flag='insufficient_text'
            elif not best['found']:flag='no_option_match'
            elif len(best['found'])>1:flag='multiple_options'
            elif key in best['found']:flag='key_text_only'
            else:flag='other_option_only'
            rows.append(dict(id=id,group=group,unit=unit,key=key,question=text(q),answer=choices(q)[key],
                signal=flag,flags=flags,pages=found,source_page=old['original_page'],
                fingerprint=hashlib.sha256(json.dumps(q,sort_keys=True,ensure_ascii=False).encode()).hexdigest()))
        del pages,idx
    assert len(questions)==len(rows)
    write('passages.ndjson',rows)
    print(len(rows),Counter(r['signal'] for r in rows),Counter(f for r in rows for f in r['flags']))
if __name__=='__main__':run()
