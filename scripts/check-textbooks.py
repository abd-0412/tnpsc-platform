"""Read-only evidence triage. Requires PyMuPDF. Never approves or modifies a question."""
from pathlib import Path
from collections import Counter
import json
import re
import unicodedata
import fitz

def compact(text):
    return re.sub(r'\s+', '', unicodedata.normalize('NFC', str(text))).casefold()

def index_book(path):
    with fitz.open(path) as pdf:
        pages = [p.get_text() for p in pdf]
    offsets = Counter()
    for i, text in enumerate(pages):
        for edge in [text.strip()[:12], text.strip()[-12:]]:
            num = re.search(r'^\s*(\d{1,3})(?!\d)|(?<!\d)(\d{1,3})\s*$', edge)
            if num:
                offsets[i+1-int(num.group())] += 1
    probable = [(n, votes) for n, votes in offsets.most_common() if 0 <= n <= 35 and votes >= 5]
    return [compact(t) for t in pages], probable[0][0] if probable else None

books = {p.stem:index_book(p) for p in Path('Tamil Books').glob('*.pdf')}
if not books:
    raise SystemExit('Tamil Books folder is empty')
summary = Counter()
out = Path('Prepared-Bank/textbook-review.ndjson')
with out.open('w', encoding='utf8') as report:
    for path in sorted(out.parent.glob('*.jsonl')):
        for line in path.read_text(encoding='utf8').splitlines():
            q = json.loads(line)
            source = q.get('source') or {}
            mapping = q['syllabus']
            standard = str(source.get('class') or mapping.get('class'))
            term = source.get('term') or mapping.get('term')
            title = standard + 'th Tamil' + (f' - Term {term}' if standard in ('6','7') else '')
            if mapping.get('subject_id') != 'general_tamil':
                title = str(source.get('book') or 'Other subject')
            pages, offset = books.get(title, ([], None))
            page = source.get('page_number') or source.get('page')
            if not page:
                match = re.search(r'\bpage\s+(\d+)\b', source.get('reference') or '', re.I)
                page = match.group(1) if match else None
            ta = q['texts']['ta']
            options = ta['options']
            key = q['answer'].get('correct_option_id') or q['answer'].get('correct_key')
            if isinstance(options, list):
                options = {v['id']:v['text'] for v in options} if isinstance(options[0],dict) else dict(zip('ABCDE',options))
            answer = compact(options.get(key,''))
            pdf_page = None
            if not pages:
                status = 'book_unmapped'
            elif not str(page).isdigit() or int(page) < 1:
                status = 'page_missing_or_range'
            elif offset is None:
                status = 'offset_unknown'
            else:
                pdf_page = int(page) + offset
                if pdf_page > len(pages):
                    status = 'outside_book'
                elif len(answer) < 5 or re.fullmatch(r'[\d\W]+',answer):
                    status = 'short_or_symbolic'
                elif answer in pages[pdf_page-1]:
                    status = 'answer_text_found'
                else:
                    status = 'review_page'
            summary[status] += 1
            report.write(json.dumps(dict(id=q['id'], book=title, printed_page=page,
                estimated_pdf_page=pdf_page, result=status),ensure_ascii=False)+'\n')
print('Page offsets', {name:offset for name,(_,offset) in books.items()})
print('Text matches alone do not establish correctness.',dict(summary))
