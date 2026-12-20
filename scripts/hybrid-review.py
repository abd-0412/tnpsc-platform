"""Offline TNPSC evidence retrieval and review scheduling.

No database access, network calls, answer publication, or automatic approval.
The existing iyal review is a separate, read-only input. Outputs are disposable
except the append-only proposal journal.
"""
import argparse
from bisect import bisect_right
from collections import Counter, defaultdict
from fractions import Fraction
import hashlib
import json
import math
from pathlib import Path
import re
import runpy
import unicodedata

import fitz

LIB = runpy.run_path(str(Path(__file__).with_name("iyal-review.py")))
BASE, TOC, FILES = LIB["base"], LIB["toc"], LIB["files"]
OUT = BASE / "hybrid"
VERSION = 1


def read(path):
    with path.open(encoding="utf8") as f:
        return [json.loads(line) for line in f if line.strip()]


def write(path, rows):
    tmp = path.with_suffix(path.suffix + ".tmp")
    with tmp.open("w", encoding="utf8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    tmp.replace(path)


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def plain(s):
    return " ".join(unicodedata.normalize("NFC", str(s)).split())


def features(s, size=5):
    # PDF font extraction can duplicate glyphs. This lossy normalization is
    # only for retrieval, NEVER for duplicate identity or proof.
    normalized = LIB["clean"](s)
    return {normalized[i:i+size] for i in range(len(normalized)-size+1)}


def group_of(q):
    s = q["syllabus"]
    group = str(s["class"])
    if s["subject_id"] != "general_tamil":
        return "GS" + group
    return group + "-" + str(s["term"]) if int(group) < 8 else group


def file_digest(file):
    sha = hashlib.sha256()
    with file.open("rb") as f:
        for block in iter(lambda: f.read(1024*1024), b""):
            sha.update(block)
    return sha.hexdigest()


def get_pages(file):
    """Content-addressed extraction; PDFs are only parsed when bytes change."""
    fingerprint = file_digest(file)
    cache = OUT / "cache" / (fingerprint + ".ndjson")
    if cache.exists():
        return read(cache), fingerprint, True
    records = []
    with fitz.open(file) as doc:
        for n, page in enumerate(doc, 1):
            raw = plain(page.get_text(sort=True))
            records.append({"pdf": n, "text": raw})
    write(cache, records)
    return records, fingerprint, False


def windows(text, length=1150, stride=800):
    for start in range(0, len(text), stride):
        end = min(start+length, len(text))
        yield start, text[start:end]
        if end == len(text):
            break


class Retriever:
    def __init__(self, group, book_cache):
        self.docs = []
        self.postings = defaultdict(list)
        for file in FILES(group):
            pages, sha, _ = book_cache[file]
            for page in pages:
                n = page["pdf"]
                if group in TOC and n <= TOC[group][0]:
                    continue
                printed = n-TOC[group][0] if group in TOC else None
                iyal = bisect_right(TOC[group][1], printed) if group in TOC else None
                for start, raw in windows(page["text"]):
                    grams = features(raw)
                    if len(grams) < 10:
                        continue
                    idx = len(self.docs)
                    self.docs.append({"ref": f"{sha[:16]}:{n}:{start}", "file": file.name,
                                      "book_sha256": sha, "pdf": n, "printed": printed,
                                      "iyal": iyal, "offset": start, "text": raw})
                    for gram in grams:
                        self.postings[gram].append(idx)

    def search(self, question, options, limit=3):
        query = features(question)
        hits = Counter()
        total = 0.0
        for g in sorted(query):
            docs = self.postings.get(g, [])
            # Frequent fragments are low information.
            if not docs or len(docs) > min(120, max(12, len(self.docs)//8)):
                continue
            weight = math.log1p(len(self.docs)/len(docs))
            total += weight
            for i in docs:
                hits[i] += weight
        results = []
        pages = set()
        for i, score in sorted(hits.items(), key=lambda v: (-v[1], v[0]))[:40]:
            d = self.docs[i]
            page_key = (d["file"], d["pdf"])
            if score < 10 or page_key in pages:
                continue
            pages.add(page_key)
            s = LIB["clean"](d["text"])
            found = [k for k,v in options.items() if len(LIB["clean"](v)) >= 4 and LIB["clean"](v) in s]
            # Query overlap is a retrieval metric, not probability of correctness.
            results.append(dict(d, rank_score=round(score,2),
                                query_overlap=round(score/total,3) if total else 0,
                                option_text_hits=found))
            if len(results) == limit:
                break
        return results


SHORT = set("அஇஉஎஒ")
LONG = set("ஆஈஊஏஓ")
CONSONANTS = set("கஙசஞடணதநபமயரலவழளறன")
SHORT_MARKS = set("ிுெ")
LONG_MARKS = set("ாீூேோ")
TAMIL_DIGITS = str.maketrans("௦௧௨௩௪௫௬௭௮௯", "0123456789")


def duration(word):
    """Conservative isolated-word rule; abstain on diphthongs, final u,
    aytham, Sanskrit letters or unrecognised combinations."""
    if not word or word.endswith("ு"):
        return None
    parts = re.findall(r"[\u0b80-\u0bff][\u0bbe-\u0bcd]?", word)
    if "".join(parts) != word:
        return None
    units = []
    for char in parts:
        if char in SHORT or char in CONSONANTS:
            units.append(Fraction(1))
        elif char in LONG:
            units.append(Fraction(2))
        elif len(char)==2 and char[0] in CONSONANTS:
            if char[1] == "்":
                units.append(Fraction(1,2))
            elif char[1] in SHORT_MARKS:
                units.append(Fraction(1))
            elif char[1] in LONG_MARKS:
                units.append(Fraction(2))
            else:
                return None
        else:
            return None
    return sum(units), parts, units


def option_number(value):
    value = plain(value).translate(TAMIL_DIGITS).replace("½", " 1/2")
    value = re.sub(r"\s*மாத்திரைகள்?$|\s*மாத்திரை$", "", value).strip()
    if value == "௰":
        return Fraction(10)
    names = {"அரை":.5, "ஒரு":1, "ஒன்று":1, "இரண்டு":2, "இரண்டரை":2.5,
             "மூன்று":3, "மூன்றரை":3.5, "நான்கு":4, "நான்கரை":4.5,
             "ஐந்து":5, "ஐந்தரை":5.5, "ஆறு":6, "ஆறரை":6.5,
             "ஏழு":7, "ஏழரை":7.5, "எட்டு":8, "எட்டரை":8.5, "ஒன்பது":9}
    if value in names:
        return Fraction(names[value])
    if re.fullmatch(r"\d+\s+1/2", value):
        return Fraction(int(value.split()[0]))+Fraction(1,2)
    if re.fullmatch(r"\d+(?:\.\d+|/\d+)?", value):
        try:
            return Fraction(value)
        except ZeroDivisionError:
            pass
    return None


def rule_check(question, options, key):
    q = plain(question)
    total = None
    rule = None
    formula = None
    if ("மாத்திரை" in q and "மொத்த" in q and
        re.search("கணக்கிடுக|எத்தனை|யாது|அளவைக் கண்டறிக", q) and
        not re.search("அளபெடை|குறுக்கம்|செய்யுள்|பாடல்|ஒலிக்கும்போது", q)):
        words = re.findall(r"""['"“”‘’]([\u0b80-\u0bff]+)['"“”‘’]""", q)
        if len(words) == 1 and (result:=duration(words[0])):
            total, parts, units = result
            rule = "isolated_maathirai"
            formula = " + ".join(f"{p} ({u})" for p,u in zip(parts,units)) + f" = {total}"
    elif "தமிழ் எண்" in q:
        match = re.fullmatch(r"""தமிழ் எண்களின் (?:கூட்டலை|கழித்தலை|பெருக்கலை)க் (?:கணக்கிடுக|கணக்கிட்டுச் சரியான விடையைத் தேர்க):\s*['"‘“]?([௦-௯]+|௰)\s*([+\-×])\s*([௦-௯]+|௰)\s*=\s*\?['"’”]?""", q)
        if match:
            a,op,b = match.groups()
            a,b = option_number(a),option_number(b)
            total = {"+":a+b,"-":a-b,"×":a*b}[op]
            formula = f"{a} {op} {b} = {total}"
            rule = "tamil_digit_arithmetic"
    if total is None:
        return None
    values = {k:option_number(v) for k,v in options.items()}
    if any(v is None for v in values.values()):
        return None
    correct = [k for k,v in values.items() if v == total]
    return {"rule":rule,"formula":formula,"candidate_keys":correct,
            "state":"rule_match" if correct == [key] else "rule_conflict"}


def completion_candidate(question, options, evidence):
    parts=re.split(r"_{2,}",question)
    if len(parts)!=2:
        return None
    left,right=(LIB["clean"](p) for p in parts)
    # Both sides are required: don't infer from a lone option word.
    if len(left)<8 or len(right)<8:
        return None
    left,right=left[-25:],right[:25]
    hits=defaultdict(set)
    for e in evidence:
        raw=LIB["clean"](e["text"])
        for k,v in options.items():
            token=LIB["clean"](v)
            if token and left+token+right in raw:
                hits[k].add(e["ref"])
    if len(hits)!=1:
        return None
    k,refs=next(iter(hits.items()))
    return {"candidate_key":k,"refs":sorted(refs),"basis":"normalized two-sided completion; not verified"}


def duplicates(records):
    """Exact prompt/options comparison plus review-only near matches.
    Never propagate an answer across a duplicate group automatically."""
    same = defaultdict(list)
    for r in records:
        same[plain(r["question"])].append(r)
    groups = []
    affiliate = {}
    for prompt, rows in same.items():
        if len(rows) < 2:
            continue
        signatures = {tuple(sorted(plain(v) for v in r["options"].values())) for r in rows}
        answers = {plain(r["options"].get(r["key"],"")) for r in rows}
        kind = "exact_same_answer" if len(signatures)==len(answers)==1 and "" not in answers else "same_prompt_conflict"
        cluster = {"type":kind,"ids":[r["id"] for r in rows]}
        groups.append(cluster)
        for r in rows:
            affiliate[r["id"]] = kind
    # Candidate pairs indexed by rare exact character shingles (not lossy
    # retrieval tokens). Limit candidates; near matches are not exhaustive.
    per_group = defaultdict(list)
    for r in records:
        per_group[r["group"]].append(r)
    for rows in per_group.values():
        sets = []
        posting = defaultdict(list)
        for i,r in enumerate(rows):
            s = plain(r["question"])
            grams = {s[j:j+7] for j in range(len(s)-6)} if len(s)>=45 else set()
            sets.append(grams)
            for g in grams:
                posting[g].append(i)
        for i,grams in enumerate(sets):
            if not grams:
                continue
            candidates = Counter()
            rare = sorted((g for g in grams if 1<len(posting[g])<=35),key=lambda g:(len(posting[g]),g))[:40]
            for g in rare:
                for j in posting[g]:
                    if j>i:
                        candidates[j]+=1
            for j,_ in sorted(candidates.items(),key=lambda v:(-v[1],v[0]))[:8]:
                if plain(rows[i]["question"]) == plain(rows[j]["question"]):
                    continue
                similarity = len(grams & sets[j])/len(grams | sets[j])
                if similarity>=.80:
                    ids = [rows[i]["id"],rows[j]["id"]]
                    groups.append({"type":"near_prompt","ids":ids,"similarity":round(similarity,3)})
                    for id in ids:
                        affiliate.setdefault(id,"near_prompt")
    return groups, affiliate


def structural_issues(r):
    options = r["options"]
    errors = []
    if r["key"] not in options or len(options)<2 or any(not plain(v) for v in options.values()):
        errors.append("missing_answer_or_option")
    if len({plain(v) for v in options.values()})!=len(options):
        errors.append("duplicate_option_text")
    if not plain(r["question"]):
        errors.append("empty_question")
    return errors


def review_lane(r):
    if r["prior_state"]=="answer_checked":
        return "preserved_checked"
    if r["issues"] or r["duplicate"]=="same_prompt_conflict" or (r["rule"] and r["rule"]["state"]=="rule_conflict") or (r.get("completion") and r["completion"]["candidate_key"]!=r["key"]):
        return "correction_first"
    if r["hold"]:
        return "deep_review"
    if r["rule"] and r["rule"]["state"]=="rule_match":
        return "rule_supported"
    if r["prior_state"]=="completion_match" or r.get("completion"):
        return "passage_supported"
    if not r["evidence"] or r.get("weak_retrieval"):
        return "deep_review"
    if r["complex"]:
        return "complex_batch"
    return "evidence_batch"


def make_batches(rows, max_items=12, max_chars=24000):
    """Pack by class, iyal and evidence locality; evidence shared once per batch."""
    route = {"correction_first":0,"rule_supported":1,"passage_supported":2,
             "evidence_batch":3,"complex_batch":4,"deep_review":5}
    ordered = sorted((r for r in rows if r["lane"] in route),key=lambda r:(
        route[r["lane"]],r["group"],r["unit"],
        r["evidence"][0]["file"] if r["evidence"] else "",
        r["evidence"][0]["pdf"] if r["evidence"] else 0,r["id"]))
    batches = []
    current = []
    evidence = {}
    size = 0
    scope = None
    def finish():
        if current:
            payload = {"scope":list(scope),"questions":current.copy(),"evidence":list(evidence.values())}
            batches.append(dict(payload,batch_id=digest(payload)[:24]))
    for r in ordered:
        next_scope = (r["lane"],r["group"],r["unit"])
        packet_evidence=r["evidence"] if r["complex"] or r["lane"] in ("deep_review","correction_first") else r["evidence"][:2]
        # Keep full retrieval in the index. Direct questions start with two
        # excerpts to avoid sending redundant context. Include proof hints
        # from any additional excerpt, if present.
        if r.get("completion"):
            refs=set(r["completion"]["refs"])
            packet_evidence=[e for e in r["evidence"] if e in packet_evidence or e["ref"] in refs]
        # No claimed key or explanation in the AI review packet: reduce anchoring.
        item = {"id":r["id"],"fingerprint":r["fingerprint"],"question":r["question"],
                "options":r["options"],"kind":r["kind"],"refs":[e["ref"] for e in packet_evidence]}
        needed = {e["ref"]:{k:v for k,v in e.items() if k not in ("rank_score","query_overlap","option_text_hits")} for e in packet_evidence}
        cost = len(json.dumps(item,ensure_ascii=False))+sum(len(json.dumps(v,ensure_ascii=False)) for k,v in needed.items() if k not in evidence)
        if current and (scope!=next_scope or len(current)>=max_items or size+cost>max_chars):
            finish()
            current=[]; evidence={}; size=0
            cost=len(json.dumps(item,ensure_ascii=False))+sum(len(json.dumps(v,ensure_ascii=False)) for v in needed.values())
        scope=next_scope
        current.append(item); evidence.update(needed); size+=cost
    finish()
    return batches


def build():
    OUT.mkdir(exist_ok=True,parents=True)
    (OUT/"cache").mkdir(exist_ok=True)
    questions=read(BASE/"canonical-drafts.ndjson")
    old={r["id"]:r for r in read(BASE/"iyal"/"review-index.ndjson")}
    records=[]; by_group=defaultdict(list)
    for q in questions:
        id=q["id"]
        fp=digest(q)
        prev=old.get(id,{})
        current=prev.get("fingerprint")==fp
        key=q["answer"].get("correct_option_id") or q["answer"].get("correct_key")
        group=group_of(q)
        options=LIB["choices"](q)
        question=LIB["text"](q)
        if current and prev.get("checked"):
            prior="answer_checked"
        elif current and prev.get("quote_match") and prev["quote_match"][1]==key and not prev.get("review_hold"):
            prior="completion_match"
        else:
            prior="pending"
        complex_kind=bool(re.search("statement|assertion|match|arrange|order",q["kind"]))
        complex_text=bool(re.search(r"(?m)^\s*[1-4][.)]\s|கூற்று|பட்டியல்|காரணம்",question))
        r=dict(id=id,fingerprint=fp,group=group,unit=LIB["iyal_id"](q),question=question,
               options=options,key=key,kind=q["kind"],complex=complex_kind or complex_text,
               prior_state=prior,prior_stale=bool(prev) and not current,
               hold=prev.get("review_hold") if current else None,
               flags=prev.get("flags",[]) if current else [],
               previous_reference=prev.get("reference") if current else None,
               previous_evidence=prev.get("evidence") if current else None,
               rule=rule_check(question,options,key),evidence=[])
        r["issues"]=structural_issues(r)
        records.append(r);by_group[group].append(r)
    assert len({r["id"] for r in records})==len(questions)
    books=sorted({f for g in by_group for f in FILES(g)})
    book_cache={f:get_pages(f) for f in books}
    manifests=[{"file":f.name,"directory":str(f.parent),"sha256":data[1],"pages":len(data[0]),
                "empty_text_pages":sum(not p["text"] for p in data[0]),"cache_hit":data[2]} for f,data in book_cache.items()]
    print("Books:",len(books),"pages:",sum(m["pages"] for m in manifests),"cache hits:",sum(m["cache_hit"] for m in manifests),flush=True)
    for group,rows in sorted(by_group.items()):
        retrieval=Retriever(group,book_cache)
        for r in rows:
            if r["prior_state"]!="answer_checked":
                r["evidence"]=retrieval.search(r["question"],r["options"])
                r["completion"]=completion_candidate(r["question"],r["options"],r["evidence"])
                # Routing heuristic, not calibrated confidence. Keep the weak
                # candidates visible for deep review rather than discarding them.
                r["weak_retrieval"]=not any(e["rank_score"]>=80 or
                    (e["rank_score"]>=25 and e["query_overlap"]>=.16) for e in r["evidence"])
        print(group,len(rows),"processed",flush=True)
    clusters,affiliate=duplicates(records)
    for r in records:
        r["duplicate"]=affiliate.get(r["id"])
        r["lane"]=review_lane(r)
    batches=make_batches(records)
    assert sum(len(b["questions"]) for b in batches)==sum(r["lane"]!="preserved_checked" for r in records)
    assert len({i["id"] for b in batches for i in b["questions"]})==sum(len(b["questions"]) for b in batches)
    write(OUT/"review-index.ndjson",records)
    write(OUT/"local-checks.ndjson",(r for r in records if r["lane"] in ("rule_supported","passage_supported")))
    write(OUT/"duplicate-candidates.ndjson",clusters)
    write(OUT/"batches.ndjson",batches)
    write(OUT/"books.ndjson",manifests)
    summary={"version":VERSION,"total":len(records),"lanes":dict(Counter(r["lane"] for r in records)),
             "rules":dict(Counter(r["rule"]["state"] for r in records if r["rule"])),
             "duplicate_groups":dict(Counter(c["type"] for c in clusters)),
             "duplicate_question_count":len(affiliate),"books":len(books),"pages":sum(m["pages"] for m in manifests),
             "empty_text_pages":sum(m["empty_text_pages"] for m in manifests),
             "cache_hits":sum(m["cache_hit"] for m in manifests),"batches":len(batches),
             "prior_states":dict(Counter(r["prior_state"] for r in records)),
             "evidence_candidates":sum(bool(r["evidence"]) for r in records),
             "weak_retrieval":sum(bool(r.get("weak_retrieval")) for r in records),
             "completion_candidates":sum(bool(r.get("completion")) for r in records),
             "batch_questions":sum(len(b["questions"]) for b in batches),
             "local_check_questions":sum(r["lane"] in ("rule_supported","passage_supported") for r in records),
             "ai_queue_questions":sum(r["lane"] not in ("rule_supported","passage_supported","preserved_checked") for r in records),
             "ready_ai_questions":sum(r["lane"] in ("correction_first","evidence_batch","complex_batch") for r in records),
             "unpacked_evidence_characters":sum(len(e["text"]) for r in records for e in r["evidence"]),
             "packed_evidence_characters":sum(len(e["text"]) for b in batches for e in b["evidence"])}
    (OUT/"summary.json").write_text(json.dumps(summary,indent=2,ensure_ascii=False),encoding="utf8")
    print(json.dumps(summary,indent=2,ensure_ascii=False))


PROMPT = """Independently solve each Tamil TNPSC question using the provided textbook
excerpts. Raw PDF text may contain extraction errors. A word match is not proof.
Check all alternatives and all statements, including negations and mismatched
pairs. Do not invent evidence, do not assume the bank's answer, do not infer
official PYQ provenance, and do not use external facts as textbook evidence.
Return JSON only: {batch_id, results:[{id, fingerprint, decision, proposed_key,
rationale, citations:[{ref, quote}]}]}. Use decision 'supported' and a single
option letter only if a unique answer is established by the supplied excerpts.
Otherwise use 'insufficient' and proposed_key null (including no valid option,
ambiguous options, OCR problems, or unavailable source). Quotes must be exact
substrings of the supplied packet's shared excerpts and must support your reasoning. Return one
result per question. These are review proposals, never publication approval."""


def validate_proposal(batch, response, rows):
    if response.get("batch_id") != batch["batch_id"]:
        raise ValueError("Batch ID mismatch")
    requested = {q["id"]:q for q in batch["questions"]}
    items=response.get("results")
    if not isinstance(items,list) or len(items)!=len(requested):
        raise ValueError("Supply exactly one result for each question")
    passages={p["ref"]:p for p in batch["evidence"]}
    seen=set()
    verified=[]
    for item in items:
        id=item.get("id")
        if id not in requested or id in seen:
            raise ValueError("Unexpected or repeated question ID")
        seen.add(id)
        q=requested[id]
        if item.get("fingerprint")!=q["fingerprint"] or rows[id]["fingerprint"]!=q["fingerprint"]:
            raise ValueError("Stale fingerprint")
        decision=item.get("decision")
        key=item.get("proposed_key")
        reason=item.get("rationale")
        citations=item.get("citations")
        if not isinstance(reason,str) or not reason.strip() or not isinstance(citations,list):
            raise ValueError("Missing rationale or citations")
        if decision=="supported":
            if key not in q["options"] or not citations:
                raise ValueError("Supported result requires a valid answer and evidence")
        elif decision!="insufficient" or key is not None:
            raise ValueError("Invalid decision or key")
        for citation in citations:
            ref=citation.get("ref")
            quote=citation.get("quote")
            # Retrieval refs are suggestions; every question in the packet
            # shares the same source scope. A reviewer may use another
            # question's relevant excerpt, but never an invented/external ref.
            if ref not in passages or not isinstance(quote,str) or len(quote.strip())<8 or quote not in passages[ref]["text"]:
                raise ValueError("Citation is not an exact excerpt in this packet")
        verified.append({"id":id,"fingerprint":q["fingerprint"],"decision":decision,
                         "proposed_key":key,"bank_key":rows[id]["key"],"rationale":reason,
                         "citations":citations,"agreement":key==rows[id]["key"] if decision=="supported" else None,
                         "status":"proposal_pending_human_review"})
    return {"batch_id":batch["batch_id"],"results":verified}


def proposals():
    path=OUT/"proposals.ndjson"
    return read(path) if path.exists() else []


def proposal_report(batches, journal):
    current={b["batch_id"]:b for b in batches}
    report=[]
    for entry in journal:
        b=current.get(entry["batch_id"])
        if not b:
            continue
        qs={q["id"]:q for q in b["questions"]}
        refs={e["ref"]:e for e in b["evidence"]}
        for item in entry["results"]:
            q=qs[item["id"]]
            state=("insufficient_evidence" if item["decision"]=="insufficient" else
                   "proposed_key_match" if item["agreement"] else "proposed_key_correction")
            report.append(dict(item, batch_id=b["batch_id"], scope=b["scope"],
                               review_state=state, question=q["question"],options=q["options"],
                               sources=[{k:refs[c["ref"]][k] for k in ("ref","file","pdf","printed","book_sha256")} for c in item["citations"]]))
    return report


def save_proposal_report(batches, journal):
    report=proposal_report(batches,journal)
    write(OUT/"proposal-review.ndjson",report)
    write(OUT/"proposal-followup.ndjson",(r for r in report if r["review_state"]!="proposed_key_match"))
    return report


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest="command",required=True)
    sub.add_parser("build")
    sub.add_parser("status")
    batch=sub.add_parser("batch")
    batch.add_argument("id",nargs="?")
    batch.add_argument("--lane")
    submit=sub.add_parser("submit")
    submit.add_argument("response",type=Path)
    args=parser.parse_args()
    if args.command=="build":
        build()
    elif args.command=="status":
        result=json.loads((OUT/"summary.json").read_text(encoding="utf8"))
        batches=read(OUT/"batches.ndjson")
        ids={b["batch_id"] for b in batches}
        journal=proposals()
        result["proposal_batches"]=sum(p["batch_id"] in ids for p in journal)
        result["proposal_questions"]=sum(len(p["results"]) for p in journal if p["batch_id"] in ids)
        report=save_proposal_report(batches,journal)
        result["proposal_outcomes"]=dict(Counter(r["review_state"] for r in report))
        result["unsubmitted_questions"]=result["batch_questions"]-len(report)
        print(json.dumps(result,indent=2,ensure_ascii=False))
    elif args.command=="batch":
        candidates=read(OUT/"batches.ndjson")
        completed={p["batch_id"] for p in proposals()}
        candidates=[b for b in candidates if (not args.id or b["batch_id"]==args.id) and
                    (not args.lane or b["scope"][0]==args.lane) and (args.id or b["batch_id"] not in completed) and
                    (args.id or args.lane or b["scope"][0] not in ("rule_supported","passage_supported","deep_review"))]
        if not candidates:
            parser.error("No matching batch")
        print(json.dumps(dict(candidates[0],review_instructions=PROMPT),ensure_ascii=False,indent=2))
    else:
        response=json.loads(args.response.read_text(encoding="utf-8-sig"))
        responses=response if isinstance(response,list) else [response]
        batches={b["batch_id"]:b for b in read(OUT/"batches.ndjson")}
        journal=proposals()
        ids=[r.get("batch_id") for r in responses]
        if not ids or len(set(ids))!=len(ids) or any(id not in batches for id in ids) or set(ids)&{p["batch_id"] for p in journal}:
            parser.error("Unknown, repeated or already submitted batch")
        rows={r["id"]:r for r in read(OUT/"review-index.ndjson")}
        try:
            entries=[validate_proposal(batches[id],response,rows) for id,response in zip(ids,responses)]
            wanted={q["id"]:q["fingerprint"] for id in ids for q in batches[id]["questions"]}
            now={q["id"]:digest(q) for q in read(BASE/"canonical-drafts.ndjson") if q["id"] in wanted}
            if now!=wanted:
                raise ValueError("Canonical bank changed; rebuild before submitting")
            book_paths={(m["file"],m["sha256"]):Path(m["directory"])/m["file"] for m in read(OUT/"books.ndjson")}
            sources={(p["file"],p["book_sha256"]) for id in ids for p in batches[id]["evidence"]}
            for name,sha in sources:
                file=book_paths.get((name,sha))
                if not file or not file.is_file() or file_digest(file)!=sha:
                    raise ValueError("Textbook changed; rebuild before submitting")
        except ValueError as exc:
            parser.error(str(exc))
        journal=[*journal,*entries]
        write(OUT/"proposals.ndjson",journal)
        report=save_proposal_report(batches.values(),journal)
        print("Saved",sum(len(e["results"]) for e in entries),"proposals across",len(entries),"batches; no question was published.")
        print("Current outcomes:",dict(Counter(r["review_state"] for r in report)))


if __name__=="__main__":
    main()
