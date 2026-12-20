# Evidence-Backed Correction Proposal: `10th-u8-q004`

**Conflict Scan Scope:** All `11,124` live DB questions vs `canonical-drafts.ndjson` (`scripts/tamil-syllabus-reconcile.py` & `scan_all_conflicts.py`).  
**Total Conflicts Found:** `1` (`10th-u8-q004` only).

---

## 1. Textbook Verification (`Tamil Books/10th Tamil.pdf`, Printed Page 145 / PDF Page 155)

Under **இயல் 7 — உரைநடை: சங்க இலக்கியத்தில் அறம் → அரசியல் அறம்**:
- **Exact Textbook Line (p. 145):** `'அறநெறி முதற்றே அரசின் கொற்றம்', 'அறன் நெறி பிழையாத் திறனறி மன்னர்'`
- **Two Paragraphs Later (p. 145):** `'நன்றும் தீதும் ஆய்தலும் அன்பும் அறனும் காத்தலும் அமைச்சர் கடமை' என்கிறது மதுரைக்காஞ்சி.`

### Why Live DB `10th-u8-q004` Is Incorrect
- **Live DB (`published`, `verified`)** asks: `"அறநெறி முதற்றே அரசின் கொற்றம்" - என்று பாண்டியன் நெடுஞ்செழியனுக்கு அரசியல் அறத்தை அறிவுறுத்திய சங்கப் புலவர் யார்?` and gives **D: மாங்குடி மருதனார் (மதுரைக்காஞ்சி ஆசிரியர்)**.
- **Factual Error:** `'அறநெறி முதற்றே அரசின் கொற்றம்'` is from **புறநானூறு 55**, sung by **மதுரை மருதன் இளநாகனார்** (for பாண்டியன் இலவந்திகைப்பள்ளித் துஞ்சிய நன்மாறன்), **NOT** மதுரைக்காஞ்சி / மாங்குடி மருதனார் (which is quoted separately two paragraphs later on the same textbook page 145).

---

## 2. Recommended Admin Action (Do Not Auto-Overwrite)

Replace `10th-u8-q004` in Admin Verification / Question Editor with the **Purananuru 55** wording (`மதுரை மருதன் இளநாகனார்` as Option D), or update the quotation to `'நன்றும் தீதும் ஆய்தலும் அன்பும் அறனும் காத்தலும் அமைச்சர் கடமை'` if keeping `மாங்குடி மருதனார் (மதுரைக்காஞ்சி)` as the answer.
