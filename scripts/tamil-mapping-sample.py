"""Stratified quality sampling + before-and-after remapping comparison."""

import json
import random
from collections import defaultdict
from pathlib import Path

random.seed(42)

before = json.loads(Path("Prepared-Bank/deep-review/syllabus-audit/tamil-topic-coverage-before.json").read_text(encoding="utf-8"))
after = json.loads(Path("Prepared-Bank/deep-review/syllabus-audit/tamil-topic-coverage.json").read_text(encoding="utf-8"))

before_map = {t["topic_id"]: t for t in before["topics"]}
print("=== BEFORE vs AFTER REMAPPING ===")
print(f"Unmapped: {before['unmapped_count']} -> {after['unmapped_count']} (delta: {after['unmapped_count'] - before['unmapped_count']})")
for t in after["topics"]:
    tid = t["topic_id"]
    b = before_map.get(tid, {})
    diff = t["raw_mapped"] - b.get("raw_mapped", 0)
    if diff != 0 or t["raw_mapped"] < 40:
        print(f"  {tid}: raw {b.get('raw_mapped', 0)} -> {t['raw_mapped']} ({diff:+d}), high={t['high_confidence']}, pub_total={t['published_active_total']}")

# Stratified sample: 3 high-confidence proposals per unit (21 samples total)
canonical = {
    json.loads(l)["id"]: json.loads(l)
    for l in Path("Prepared-Bank/deep-review/canonical-drafts.ndjson").read_text(encoding="utf-8").splitlines()
    if l.strip()
}
mappings = [
    json.loads(l)
    for l in Path("Prepared-Bank/deep-review/syllabus-audit/tamil-topic-mappings.ndjson").read_text(encoding="utf-8").splitlines()
    if l.strip()
]

by_unit = defaultdict(list)
for m in mappings:
    if m.get("confidence") == "high" and m.get("mapped_unit_id"):
        by_unit[m["mapped_unit_id"]].append(m)

samples = {}
for unit_id in sorted(by_unit):
    pool = by_unit[unit_id]
    chosen = random.sample(pool, min(3, len(pool)))
    samples[unit_id] = [
        {
            "id": m["id"],
            "topic": m["mapped_topic_id"],
            "subtopic": m["mapped_subtopic_id"],
            "signals": m["matched_signals"],
            "q_ta": ((canonical[m["id"]].get("texts") or {}).get("ta") or {}).get("question") or "",
        }
        for m in chosen
    ]

out = Path("Prepared-Bank/deep-review/syllabus-audit/stratified-sample.json")
out.write_text(json.dumps(samples, ensure_ascii=False, indent=2), encoding="utf-8")
print("\nStratified sample written:", {k: len(v) for k, v in samples.items()})
