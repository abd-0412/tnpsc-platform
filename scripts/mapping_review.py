"""Conservative source mapping for reviewed drafts; local 2025 textbook TOCs only."""
from bisect import bisect_right
import re
from pathlib import Path
TOC={'6-1':(8,[2,20,42]),'6-2':(10,[2,26]),'6-3':(8,[2,24,42]),'7-1':(8,[2,24,48]),'7-2':(10,[2,22]),'7-3':(10,[2,20,46]),'8':(10,[2,24,48,68,92,114,132,156]),'9':(10,[2,24,50,82,106,130,154]),'10':(10,[2,24,46,72,94,122,144]),'11':(12,[2,22,58,80,110,134]),'12':(12,[2,22,50,74,106,130])}

def book_group(name):
    m=re.fullmatch(r'(\d+)th Tamil(?: - Term (\d+))?\.pdf',str(name))
    return (m[1]+('-'+m[2] if m[2] else '')) if m else None

def syllabus_group(s):
    n=str(s.get('class') or '')
    if not n.isdigit(): return None
    return n+'-'+str(s.get('term')) if int(n)<8 else n

def unit_number(unit):
    if not unit or any(x in unit for x in ['bridging','revision','megapack','booster']): return None
    m=re.search(r'(?:^unit_|-[iu])(\d+)(?:-|$)',unit)
    return int(m[1]) if m else None

def unit_id(group,number):
    n,_,term=group.partition('-'); return f'std-{n}-t{term}-i{number}' if term else f'std-{n}-i{number}'

def mapping_patch(candidate):
    """Return a draft-only source-confirmed unit mapping; no guess for lesson labels."""
    q=candidate['record']; s=q['syllabus']; source=q.get('source',{}); group=syllabus_group(s)
    if candidate['review']['state'] not in ('manual_answer_review','proposed_key_match','proposed_key_correction') or s.get('subject_id')!='general_tamil':return None
    if group not in TOC or book_group(source.get('local_book'))!=group:return None
    page=source.get('pdf_page'); iyal=source.get('textbook_iyal'); offset,starts=TOC[group]
    if type(page) is not int or type(iyal) is not int or not 1<=iyal<=len(starts) or bisect_right(starts,page-offset)!=iyal:return None
    if not Path('Tamil Books',source['local_book']).is_file():return None
    target=unit_id(group,iyal)
    if s.get('unit_id')==target:return None
    original={k:s.get(k) for k in ('unit_id','lesson_id','chapter_id','topic_id','subtopic_id')}
    # Higher-granularity mapping was not verified by the answer evidence.
    updated={**s,'unit_id':target,'unit_scope':'specific','lesson_scope':'all'}
    for field in ('lesson_id','chapter_id','topic_id','subtopic_id'):updated[field]=None
    return {'old':original,'new':updated,'source_book':source['local_book'],'pdf_page':page,'iyal':iyal,'note':'Unit-level mapping supported by cited textbook page and supplied TOC; precise lesson unconfirmed. Verify active unit in admin preview.'}

def apply_reviewed_mapping(candidates):
    patches=[]
    for c in candidates:
        patch=mapping_patch(c)
        if not patch:continue
        q=c['record']; old_blockers=list(c['blockers']); old_ready=not old_blockers
        q['syllabus']=patch['new']; q['source']['mapping_review']={k:v for k,v in patch.items() if k!='new'}
        # Clear only the exact remediated mapping blockers. All other holds survive.
        c['blockers']=[b for b in old_blockers if b not in ('Iyal/unit mapping requires correction','Textbook iyal differs from bank mapping') and not b.startswith('Textbook mapping: ')]
        patches.append({'id':q['id'],'old':patch['old'],'new_unit_id':patch['new']['unit_id'],'source_book':patch['source_book'],'pdf_page':patch['pdf_page'],'textbook_iyal':patch['iyal'],'was_ready':old_ready,'ready':not c['blockers'],'remaining_blockers':c['blockers']})
    return patches
