"""Join question-specific reviews with search evidence, preserving the source bank."""
import runpy,json,hashlib,re,fitz
from pathlib import Path
from collections import Counter
from copy import deepcopy
from bisect import bisect_right
lib=runpy.run_path(str(Path(__file__).with_name('iyal-review.py')))
toc,base,out,read,write,files,clean,choices=[lib[n] for n in ['toc','base','out','read','write','files','clean','choices']]
questions=read('canonical-drafts')
rows={r['id']:r for r in map(json.loads,(out/'passages.ndjson').read_text(encoding='utf8').splitlines())}
assert rows.keys()==questions.keys()
manual={}
for line in Path(__file__).with_name('iyal-evidence.tsv').read_text(encoding='utf8').splitlines():
    if not line or line.startswith('#'):continue
    id,p,key,note=line.split('|')
    assert id not in manual and rows[id]['key']==key,(id,key)
    manual[id]=(p,note)
edits={
'gs-pol-scert14-002':(
'ஆறாம் வகுப்புச் சமூக அறிவியல் பாடநூலின்படி, ‘வேற்றுமையில் ஒற்றுமை’ என்ற சொற்றொடர் நேருவின் எந்த நூலில் இடம்பெற்றுள்ளது?',
'According to the Class 6 Social Science textbook, which book by Nehru contains the phrase “Unity in Diversity”?',
'இச்சொற்றொடர் நேருவின் தி டிஸ்கவரி ஆஃப் இந்தியா நூலில் இடம்பெற்றுள்ளதாகப் பாடநூல் குறிப்பிடுகிறது. இதை முதலில் உருவாக்கியவர் யார் என்பதை இப்பகுதி கூறவில்லை.',
'The textbook identifies The Discovery of India. This passage does not establish who coined the phrase.'),
'7th-t2-u2-q166':(
'காண்போரின் கண்ணையும் கருத்தையும் கவர்ந்து, ஒரு கருத்தை நுட்பமாகப் புரியவைக்கும் கலை எனப் பாடம் எதைக் குறிப்பிடுகிறது?',
'Which art does the lesson describe as engaging both the eye and the mind while conveying an idea precisely?',
'ஓவியத்தின் வழியாக ஒரு கருத்தை நுட்பமாக உணர்த்த முடியும் எனப் பாடத்தின் தொடக்கப் பத்தி விளக்குகிறது.',
'The opening paragraph describes how a painting can convey an idea with precision.'),
'12th_tamil_u7_q1289':(
'உரையோடு புணர்ந்த பழமையைத் தொன்மை எனச் செய்யுளியலில் விளக்கியவர் யார்?',
'Who describes thonmai in Seyyuliyal as older narrative joined with prose?',
'தொல்காப்பியர் தொன்மைக்கு இவ்வாறு இலக்கணம் கூறுகிறார். இப்பாடநூல் இளம்பூரணர் உரையின்படி செய்யுளியல் 228 எனக் குறிப்பிடுகிறது.',
'The textbook attributes this definition to Tolkappiyar and cites Seyyuliyal 228 in the Ilampuranar commentary.'),
'10th-u9-q077':(
'தேம்பாவணி, சதுரகராதி, தொன்னூல் விளக்கம், பரமார்த்த குரு கதைகள் ஆகியவற்றை இயற்றியவர் யார்?',
'Who wrote Thembavani, Chathurakarathi, Thonnool Vilakkam and the Paramartha Guru stories?',
'தேம்பாவணி பாடத்தின் ஆசிரியர் குறிப்பில் வீரமாமுனிவரின் படைப்புகளாக இந்நூல்கள் தரப்பட்டுள்ளன.',
'The author note in the Thembavani lesson lists these works under Veeramamunivar.'),
'11th_tamil_rev2_q172':(
'பாடநூலின்படி தமிழின் முதல் பா வடிவ நாடக நூல் எது?',
'Which work does the textbook identify as the first verse drama in Tamil?',
'தமிழின் முதல் பா வடிவ நாடக நூல் என மனோன்மணீயத்தைப் பாடநூல் குறிப்பிடுகிறது.',
'The textbook identifies Manonmaniam as the first verse drama in Tamil.')}
gs={'GS6':('6th Social Science Term-I.pdf',199),'GS8':('8th Social Science.pdf',229),
    'GS9':('9th Social Science.pdf',262),'GS10':('10th Social Science.pdf',254),
    'GS11':('11th Political Science.pdf',284),'GS12':('12th Political Science.pdf',343)}
docs={}
def page_text(file,n):
    if file not in docs:
        docs[file]=fitz.open(Path('Tamil Books' if 'Tamil' in file else 'Social Science Books')/file)
    return docs[file][n-1].get_text()
def quote_match(row,q):
    # Detection only. The answer must complete a unique passage with surrounding context.
    parts=re.split(r'_{2,}',row['question'])
    if len(parts)!=2 or row['group'] not in toc:return None
    left,right=map(clean,parts)
    a,b=left[-20:],right[:20]
    if len(a)+len(b)<16:return None
    opts=choices(q)
    if not all(clean(v) for v in opts.values()):return None
    matches=set()
    for pg in row['pages']:
        s=clean(page_text(pg['file'],pg['pdf']))
        for key,v in opts.items():
            if a+clean(v)+b in s:matches.add((pg['pdf'],key))
    return list(next(iter(matches))) if len(matches)==1 else None
def revise_first_lesson(q):
    ta=q['texts']['ta']
    if q['id']=='6th-t1-u1-010':
        ta['options']['B']='ஏழரை மாத்திரை'
        ta['explanation']='பா (2) + ர (1) + தி (1) + தா (2) + ச (1) + ன் (½) = 7½ மாத்திரை. நெடில் இரண்டு, குறில் ஒன்று, மெய் அரை மாத்திரை.'
    elif q['id']=='6th-t1-u1-016':
        ta['question']='இன்பத்தமிழ் பாடத்தின் முதல் மதிப்பீட்டு வினாவின்படி, எத்தகைய சமூகம் அமைய வேண்டும்?'
        ta['blocks'][0]['content']=ta['question']
        ta['explanation']='பாட மதிப்பீட்டில் ஏற்றத்தாழ்வற்ற சமூகம் அமைய வேண்டும் எனக் குறிப்பிடப்பட்டுள்ளது.'
    elif q['id']=='6th-t1-u1-018':
        ta['question']='பாடநூல் அட்டவணைப்படி சொற்களையும் அவை முதலில் இடம்பெறும் நூல்களையும் பொருத்துக.\nஅ) தமிழ்  ஆ) தமிழ்நாடு  இ) தமிழன்\n1. அப்பர் தேவாரம்  2. தொல்காப்பியம்  3. சிலப்பதிகாரம் (வஞ்சிக்காண்டம்)'
        ta['blocks'][0]['content']=ta['question']
        ta['options']={'A':'3, 2, 1','B':'2, 3, 1','C':'1, 3, 2','D':'2, 1, 3'}
        ta['explanation']='தமிழ் – தொல்காப்பியம் (2), தமிழ்நாடு – சிலப்பதிகாரம் (3), தமிழன் – அப்பர் தேவாரம் (1).'
    else:return False
    q['texts'].pop('en',None)
    q['language_status']='tamil_only'
    return True


def revise_iyal1_batch(q):
    if not q['id'].startswith('6th-t1-u1-'):return False
    n=int(q['id'].rsplit('-',1)[1])
    t=q['texts']['ta']
    old=t['blocks'][0]['content']
    question=old
    options=t['options'].copy()
    exp=t['explanation']
    direct=False
    if n==21:
        question=old.replace('தமிழுக்குச் சூட்டியுள்ள பெயர்களையும் அவற்றின் உவமைகளையும்','தமிழுடன் தொடர்புபடுத்தியுள்ள சொற்களையும் அவற்றுக்குரிய பாடல் தொடர்களையும்')
    elif n==34:
        question=old.replace('மிகவும் தொன்மையானது மட்டுமன்றிச் சொல்வளம் மிக்க செழுமையான','சொல்வளம் மிக்க செழுமையான')
        q['question_data']['assertion']=question.split('\n')[0].split(': ',1)[1]
    elif n==35:
        question=old.replace('௰ என்பது பத்து (10)','௯ என்பது ஒன்பது (9)')
        exp='பாடநூலின் தமிழ் எண்கள் அட்டவணைப்படியும் கணினிப் பயன்பாடு குறித்த விளக்கத்தின்படியும் நான்கு கூற்றுகளும் சரி.'
    elif n==36:
        options={'A':'அம்மா','B':'உலகம்','C':'உரல்','D':'அது'}
        exp='அ (1) + து (1) = 2 மாத்திரை. அம்மா 3½, உலகம் 3½, உரல் 2½ மாத்திரை.'
    elif n==38:
        question=old.replace('அமுதம் போன்ற நம் தமிழ் மொழியில் பிறக்கும் உனக்குப் பிறந்தநாள் வாழ்த்துகள் என்று கவிஞர் பாடுகிறார்.','பாடலில் சர்க்கரைத் தமிழ் பற்றிய தொடர் இடம்பெறவில்லை.').replace('இக்கவிதை உரைநடை வடிவப் பிரிவில் புதுக்கவிதை வகையைச் சார்ந்ததாகும்.','இப்பிறந்தநாள் வாழ்த்துப் பாடலை பாரதியார் எழுதியுள்ளார்.')
        options['B']='கூற்றுகள் 1, 2 சரி; 3, 4 தவறு'
        exp='முதல் இரண்டு வரிகளும் அறிவுமதியின் பிறந்தநாள் வாழ்த்துப் பாடலில் உள்ளன. சர்க்கரைத் தமிழ் அள்ளி என்ற தொடர் இடம்பெறுகிறது; ஆசிரியர் அறிவுமதி.'
    elif n==39:
        question=old.replace('பாதுகாப்புத் துறையில் 500 கிலோமீட்டர் பாயும் அக்னி ஏவுகணையை வெற்றிகரமாகச் செலுத்தியுள்ளதாகக் குறிப்பிட்டுள்ளார்.','அன்று முதல் வானில் பறக்க வேண்டும் என்பதே தமது வாழ்க்கையின் குறிக்கோள் ஆனதாகக் கூறியுள்ளார்.').replace('இந்தியாவில் மனித இனம் நிலவில் மட்டுமே நிரந்தரமாகக் குடியேறியிருக்கும்','மனித இனம் நிலவில் மட்டுமே குடியேறியிருக்கும்')
        exp='பறவைகள் பறப்பதை ஆசிரியர் விளக்கிய நிகழ்வே அறிவியல் ஆர்வத்தின் தொடக்கம். வானில் பறப்பது குறிக்கோள் ஆனது. எதிர்காலக் கணிப்பில் செவ்வாய்க்கோள் குறிப்பிடப்பட்டுள்ளது.'
    elif n==45:
        question='ஒளி பிறந்தது பாடத்தில் அப்துல் கலாம் தமக்குத் தமிழில் மிகவும் பிடித்த நூலாகக் குறிப்பிடுவது எது?'
        options={'A':'திருக்குறள்','B':'நாலடியார்','C':'சிலப்பதிகாரம்','D':'மணிமேகலை'}
        exp='தமிழில் திருக்குறள் தமக்கு மிகவும் பிடித்த நூல் என்று பாடத்தில் கலாம் குறிப்பிடுகிறார்.'
        direct=True
    elif n==46:
        question=old.replace("'அறிவை வளர்க்கும் அனைவரின் பேச்சையும் கேட்டல்', 'கடின உழைப்பு'","'அறிவை வளர்க்கும் அனைவரின் பேச்சையும் கவனமுடன் கேட்டல்', 'முயற்சி! உழைப்பு! உயர்வு! வெற்றி!'")
    elif n==47:
        question=old.replace('அதுவே அவர்கள் பிற்காலத்தில் வானியல் மற்றும் விண்வெளி அறிவியல் ஆய்வாளராக உருவாவதற்குத் தொடக்கப் புள்ளியாக அமைந்தது.','அந்நிகழ்வே தமது அறிவியல் ஆர்வத்தின் தொடக்கம் என்று கூறியுள்ளார்.')
    elif n==49:
        question=old.replace('நூறு ஆண்டுகளுக்குப் பின் இந்தியா எத்தகைய வளர்ச்சியைப் பெற்றிருக்கும் என்று டாக்டர் அப்துல் கலாம் கணித்த எதிர்காலக் கூறுகளைப் பொருத்துக:','ஒளி பிறந்தது பாடத்தில் கலாம் கூறிய மூன்று எதிர்காலக் கணிப்புகளையும் ஒரு தனி மருத்துவ உதவி நிகழ்வையும் பொருத்துக:').replace('ஈ) மருத்துவம்','ஈ) செயற்கைக் கால்கள் நிகழ்வு').replace('சூரிய சக்தி மூலம் மின்சாரம் முழுமையாகப் பெறப்படும்','செயற்கைக்கோள்கள் சூரிய சக்தியைப் பெற்று அளிக்கும்').replace('மாற்றுத்திறனாளிகள் எளிதாக நடமாட எடையற்ற கார்பன் இழைகள் பயன்படும்','கார்பன் இழையால் 300 கிராம் எடையுள்ள செயற்கைக் கால்கள் உருவாக்கப்பட்டன')
        exp='கல்வி (2), இயற்கை வளங்கள் (3), செவ்வாய்க் குடியேற்றம் (1) ஆகியவை மூன்று எதிர்காலக் கணிப்புகள். செயற்கைக் கால்கள் (4) தனி நிகழ்வு.'
        q['question_data']['matching_pairs']={'left':[],'right':[]}
    elif n==52:
        question='வளர்தமிழ் பாடநூல் படத்தில் காட்டப்பட்டுள்ள பூவின் ஏழு நிலைகளின் பெயர்கள் அடங்கிய தொகுப்பு எது?'
        options={'A':'அரும்பு, மொட்டு, முகை, மலர், காய், வீ, செம்மல்','B':'அரும்பு, மொட்டு, இலை, மலர், அலர், வீ, செம்மல்','C':'அரும்பு, கனி, முகை, மலர், அலர், வீ, செம்மல்','D':'அரும்பு, மொட்டு, முகை, மலர், அலர், வீ, செம்மல்'}
        exp='பாடநூல் படத்தில் அரும்பு, மொட்டு, முகை, மலர், அலர், வீ, செம்மல் என்னும் ஏழு பெயர்களும் இடம்பெற்றுள்ளன.'
        direct=True
    elif n==53:
        question='விளக்குகள் பல தந்த ஒளி நூலைப் படித்ததால் பெற்றதாக கலாம் குறிப்பிட்ட மூன்றனுள் சேராதது எது?'
        options={'A':'அமைதி','B':'அறிவு','C':'தன்னம்பிக்கை','D':'மகிழ்ச்சி'}
        exp='பாடத்தில் அறிவு, தன்னம்பிக்கை, மகிழ்ச்சி ஆகிய மூன்றையே கலாம் குறிப்பிடுகிறார்.'
        direct=True
    elif n==54:
        question=old.replace('பாதுகாப்பு ஆராய்ச்சி மற்றும் மேம்பாட்டு நிறுவனத்தில் (DRDO) பாதுகாப்பு ஏவுகணைகளுக்காகப் பயன்படுத்தப்பட்ட கார்பன் இழைகளைக் கொண்டு ஆய்வுகள் செய்யப்பட்டன.','பாதுகாப்புக் கருவிகளில் பயன்படுத்தப்படும் கார்பன் இழை பயன்படுத்தப்பட்டது.').replace('300 கிராம் எடையில் எடையற்ற','300 கிராம் எடையில்').replace('அந்த மாற்றுத்திறனாளிச் சிறுவர்கள் எடையற்ற கால்களால் எளிதாக ஓடி ஆடி நடந்ததைக் கண்டபோது கலாம் பெருமகிழ்ச்சி அடைந்தார்.','அவர்கள் புதிய செயற்கைக் கால்களை அணிந்து மகிழ்ந்த நிகழ்ச்சி கலாமுக்குப் பெருமகிழ்வை அளித்தது.').replace('போலியோவினால் பாதிக்கப்பட்ட சிறுவர்கள்','போலியோவினால் பாதிக்கப்பட்டவர்கள்')
        exp='மூன்று கிலோ எடையுள்ள கால்களுக்குப் பதிலாக கார்பன் இழையால் 300 கிராம் எடையில் கால்கள் உருவாக்கப்பட்டன. அவர்கள் அணிந்து மகிழ்ந்ததே கலாமுக்குப் பெருமகிழ்ச்சி.'
    elif n==58:
        question='ஒளி பிறந்தது பாடத்தில் வெற்றியை அடையும் இரண்டு வழிகளில் இரண்டாவது வழியாக கலாம் கூறிய தொடர் எது?'
        options={'A':'அறிவு, அமைதி, மகிழ்ச்சி, ஓய்வு','B':'முயற்சி! உழைப்பு! உயர்வு! வெற்றி!','C':'புகழ், பதவி, செல்வம், வெற்றி','D':'கனவு, ஓய்வு, பொழுதுபோக்கு, வெற்றி'}
        exp='முதல் வழி அறிவை வளர்க்கும் அனைவரின் பேச்சையும் கவனமுடன் கேட்பது. இரண்டாவது வழி முயற்சி, உழைப்பு, உயர்வு, வெற்றி.'
        direct=True
    elif n==72:
        question='கீழ்க்காணும் சொற்களுள் தனித்து புள்ளியுடன் வரும் மெய்யெழுத்துகள் அனைத்தும் இடையினத்தைச் சேர்ந்த சொல் எது?'
    elif n==80:
        question=old.replace('பொருள்களுள்','பாடநூலில் தரப்பட்ட பொருள்களுள்')
        exp='பாடநூலில் விலங்கு, திருமகள், மேன்மை ஆகியவை மா என்பதன் பொருள்களாகத் தரப்பட்டுள்ளன; பள்ளம் அந்தப் பட்டியலில் இல்லை.'
    elif n==83:
        question=old.replace('மெய் எழுத்துகளின் வகைகளையும் அவற்றுக்குரிய எழுத்துகளையும்','மெய் எழுத்துகளின் மூன்று வகைகளையும் ஆய்த எழுத்தையும் அவற்றுக்குரிய எழுத்துகளுடன்')
    else:return False
    t.update(blocks=[dict(type='text',content=question)],options=options,explanation=exp)
    q['texts'].pop('en',None)
    q['language_status']='tamil_only'
    data=q['question_data']
    if direct:
        q['kind']='direct'
        data.update(assertion=None,reason=None,statements=[],matching_pairs={'left':[],'right':[]},ordered_items=[])
    elif q['kind']=='statement_analysis':
        data['statements']=[dict(id='S'+str(i),content_ta=line.split('. ',1)[1],content_en=None) for i,line in enumerate((x for x in question.splitlines() if re.match(r'^\d+\. ',x)),1)]
    return True


def revise_iyal2_batch(q):
    if not q['id'].startswith('6th-t1-u2-'):return False
    n=int(q['id'].rsplit('-',1)[1])
    t=q['texts']['ta']
    question=t['blocks'][0]['content']
    exp=t['explanation']
    if n==5:
        question='ஏதிலிக்குருவிகள் பாடத்தின் சொல்லும் பொருளும் பகுதியில் அகதி என்பதற்குத் தரப்பட்ட சொல் எது?'
        exp='பாடநூலின் சொல்லும் பொருளும் பகுதியில் ஏதிலி என்பதற்கு அகதி என்று பொருள் தரப்பட்டுள்ளது.'
    elif n==7:
        question="சிறகின் ஓசை பாடத்தில் கூறப்பட்ட செய்திகளின் அடிப்படையில்:\n"+question.replace('காக்கை குருவி எங்கள் ஜாதி','காக்கை குருவி எங்கள் சாதி').replace('பட்டினியாக இருந்தார்.','பட்டினியாக இருந்ததாகப் பாடத்தில் கூறப்படுகிறது.')
        exp='பாரதியார் சிட்டுக்குருவிகளுக்கு அரிசியை அளித்ததாகப் பாடத்தில் ஒரு நிகழ்ச்சி கூறப்பட்டுள்ளது; வேட்டையாடியதாகக் கூறப்படவில்லை.'
    elif n==10:
        question=question.replace('நவீன மனிதனின் காடழிப்பு மற்றும் மரங்களை வெட்டி வீழ்த்தும் சூழலியல் சீரழிவினால் பறவையினங்களின் இருப்பிடங்கள் முழுமையாக அழிக்கப்பட்டுவிட்டன.','மரங்கள் வெட்டப்பட்டன; மழை பொய்த்தது; இதனால் பறவைகள் வேறிடம் சென்றன எனக் கவிஞர் காட்டுகிறார்.')
        exp='மரங்கள் வெட்டப்பட்டு மழை பொய்த்த சூழலில் குருவிகள் ஏதிலிகளாக வேறிடம் சென்றதாகக் கவிதை கூறுகிறது.'
    elif n==11:
        question=question.replace('வலசையின் போது ஏற்படும் மாற்றங்கள் மற்றும் சிட்டுக்குருவி குறித்த கூற்றுகளை ஆராய்க:','சிறகின் ஓசை பாடத்தின் அடிப்படையில் வலசை மற்றும் சிட்டுக்குருவி குறித்த கூற்றுகளை ஆராய்க:')
    elif n==12:
        question=question.replace('அழகிய பெரியவன் இயற்றிய நூல்களுள் பொருந்தாத ஒன்றைத் தேர்ந்தெடுக்க:','பாடநூலின் ஆசிரியர் குறிப்பில் அழகிய பெரியவனின் படைப்புகளாகப் பட்டியலிடப்படாத நூல் எது?')
        exp='ஆசிரியர் குறிப்பு குறடு, நெரிக்கட்டு, தகப்பன் கொடி ஆகியவற்றைக் குறிப்பிடுகிறது. கொய்யாக்கனி அந்தப் பட்டியலில் இல்லை.'
    elif n==15:
        question='சிறகின் ஓசை பாடநூல் தகவலின்படி:\n'+question
    else:return False
    t.update(blocks=[dict(type='text',content=question)],explanation=exp)
    q['texts'].pop('en',None)
    q['language_status']='tamil_only'
    if q['kind']=='assertion_reason':
        for label,key in [('கூற்று (A): ','assertion'),('காரணம் (R): ','reason')]:
            q['question_data'][key]=next(line[len(label):] for line in question.splitlines() if line.startswith(label))
    return True

# Reviewed isolated words only. Avoid diphthong and final-u exceptions.
words='கபிலர் தமிழ் காமராசர் முடியரசன் அருள்நெறி நாவாய் நங்கூரம் பண்புள்ள தேசியம் செய்தான் கற்பவர் வங்கூழ் எழுத்தாணி கருத்துப்படம் கன்னியாகுமரி கசடற ஆட்டம் செல்வம் முன்றில் கவிமணி தகளி அடுக்குத்தொடர் அச்சாணி கண்ணதாசன் காயிதேமில்லத் பாவண்ணன் அறிவினா திருக்குறள் திருநெல்வேலி சீறாப்புராணம் சந்தக்கவிமணி'.split()
calculations={}
for id,r in rows.items():
    if 'மாத்திரை' not in r['question'] or not re.search('மொத்த|கணக்க',r['question']):continue
    tokens=re.findall(r'''[‘’'"“]([஀-௿]+)[’'"”]''',r['question'])
    if len(tokens)!=1 or tokens[0] not in words:continue
    parts=re.findall('[஀-ஹ][ா-்]?',tokens[0])
    assert ''.join(parts)==tokens[0]
    units=[0.5 if v.endswith('்') else 2 if v[-1] in 'ஆஈஊஏஓாீூேோ' else 1 for v in parts]
    total=sum(units)
    formula=' + '.join(f'{k} ({n:g})' for k,n in zip(parts,units))+f' = {total:g}'
    calculations[id]=(total,formula)
    manual[id]=('24','Class 6, Term 1, printed pp. 15–16. '+formula)
assert len(calculations)==len(words)
def arithmetic(q,r):
    total,formula=calculations[r['id']]
    key=r['key']
    def number(t):
        value=t.strip().split(' மாத்திரை')[0].replace(' 1/2','.5').replace('½','.5')
        if value in ('மூன்றரை','இரண்டரை'):return {'மூன்றரை':3.5,'இரண்டரை':2.5}[value]
        named={'மூன்று':3,'நான்கு':4,'ஒன்றரை':1.5,'இரண்டு':2}
        return named[value] if value in named else float(value)
    opts=choices(q)
    found=[k for k,v in opts.items() if number(v)==total]
    assert len(found)<=1
    original=r['answer']
    change=number(original)!=total
    if found:key=found[0]
    else:
        opts[key]=f'{total:g} மாத்திரைகள்'
        if (q['texts'].get('en') or {}).get('options',{}).get(key):
            q['texts']['en']['options'][key]=f'{total:g} Maathirai'
    assert sum(number(v)==total for v in opts.values())==1
    q['answer'].update(correct_key=key,correct_option_id=key,accepted_keys=[key])
    q['texts']['ta']['explanation']=formula+' மாத்திரைகள். குறில் ஒன்று, நெடில் இரண்டு, மெய் அரை மாத்திரை.'
    if (q['texts'].get('en') or {}).get('options',{}).get(key):
        q['texts']['en']['explanation']=formula+' maathirai. Short vowels count as one, long vowels two and pure consonants half.'
    r.update(key=key,answer=opts[key],original_answer=original)
    return change
# Explicitly record questions inspected but not adequately supported by the supplied edition.
holds={}
for prefix,items in [
    ('6th-t1-u1-', {
        25:'Confirm the etukai definition with a grammar source; the supplied poem alone is insufficient.',
        31:'Ancient word / literary citation table is absent in this edition; check the original literary sources.',
        33:'Computer Tamil joining is in the exercise. The other compound needs a grammar reference.',
        37:'Ancient word / first occurrence claims need primary literary citations.',
        44:'Flower diagram shows names but does not define the exact stage meanings.',
        51:'The quoted independent-India achievement list is absent from the supplied edition.',
        55:'The stated motive for avoiding students is unsupported; do not infer motives from the lesson.',
        57:'The attributed Kural quotation and glosses need separate source verification.',
        60:'Only the lunar satellite detail is supported; the other listed achievements are absent in this edition.',
        65:'The Kasi Anandan poem is absent from this edition of the evaluation.',
        74:'The computer encoding claim is supported but the historical palm-leaf usage claim needs a separate source.',
        78:'The meanings are listed, but the proposed categories are vague and not defined by the source.'
    }),
    ('6th-t1-u2-', {
        2:'The author note names works but does not classify the genres of all listed titles.',
        4:'The author note supports the name, award and year but does not provide the birthplace.',
        13:'The individual genres of the listed collections are not specified in the author note.'
    })
]:
    for num,note in items.items():holds[f'{prefix}{num:03d}']=note
assert not holds.keys() & manual.keys()
drafts=[];ledger=[];pending=[];groups=Counter();matched=[]
for id,r in rows.items():
    orig=questions[id]
    assert r['fingerprint']==hashlib.sha256(json.dumps(orig,sort_keys=True,ensure_ascii=False).encode()).hexdigest()
    g=r['group']
    r['quote_match']=quote_match(r,orig)
    r['exam_label']=bool(re.search(r'PYQ|அசல் வினா|முந்தைய ஆண்டு|முந்தைய வருட|previous year',r['question'][:90],re.I))
    r['checked']=id in manual
    if id in manual:
        page,note=manual[id]
    elif id not in holds and r['quote_match'] and r['quote_match'][1]==r['key']:
        page=str(r['quote_match'][0])
        note='One option completes the normalized textbook passage. Confirm exact spelling against the PDF.'
    else:
        if id in holds:r['review_hold']=holds[id]
        pending.append(r)
        continue
    q=deepcopy(orig)
    revised=revise_first_lesson(q) or revise_iyal1_batch(q) or revise_iyal2_batch(q)
    if revised:
        r['original_answer']=r['answer']
        r['answer']=choices(q)[r['key']]
        r['question']=lib['text'](q)
    if id in calculations:
        revised=arithmetic(q,r)
    if id in edits:
        ta,en,exp_ta,exp_en=edits[id]
        for lang,question,exp in [('ta',ta,exp_ta),('en',en,exp_en)]:
            t=q['texts'][lang]
            t.update(question=question,explanation=exp)
            if 'blocks' in t:t['blocks']=[dict(type='text',content=question)]
        r['question']=ta
    if page=='UN':
        source=dict(book='United Nations Sustainable Development Goals',url='https://sdgs.un.org/goals/goal5',reference='Goal 5')
        u=0
    else:
        pdf=int(page)
        if id in calculations:
            file='6th Tamil - Term 1.pdf'
            printed=16
            u=0
        elif g in toc:
            offset,starts=toc[g]
            printed=pdf-offset
            u=bisect_right(starts,printed)
            file=files(g)[0].name
            if id in manual:groups[g,u]+=1
        else:
            u=0
            file,printed=gs[g]
        assert page_text(file,pdf).strip()
        source=dict(book=Path(file).stem,local_book=file,pdf_page=pdf,page=printed,page_number=str(printed),
                    reference=f'{file}, printed page {printed}, PDF page {pdf}')
        if u:source['textbook_iyal']=u
    source.update(evidence=note,standard=g.replace('GS','').split('-')[0])
    if '-' in g:source['term']=g.split('-')[1]
    if id in calculations:source.update(standard='6',term='1',reference='6th Tamil, Term 1, pp. 15–16, PDF pp. 23–24')
    q['source']=source
    if u and u!=r['unit']:
        for k in ('unit_id','lesson_id','chapter_id','topic_id','subtopic_id'):q['syllabus'][k]=None
    if r['exam_label'] or 'unverified_pyq' in r['flags']:
        q['previous_year']=dict(is_pyq=False,is_previous_year=False,claim_pending=True)
    q['workflow']=dict(status='draft',verification_status='pending')
    r.update(evidence=note,reference=source['reference'],book_unit=u,edited=revised or id in edits)
    (drafts if id in manual else matched).append(q)
    ledger.append(dict(id=id,group=g,iyal=u,answer=r['answer'],key=r['key'],source=source,
        edited=revised or id in edits,old_mapping=orig['syllabus'],old_source=orig['source'],basis='Tamil answer only' if id in manual else 'Normalized completion only',fingerprint=r['fingerprint']))
assert set(edits)<=manual.keys() and len(drafts)==len(manual) and len(ledger)==len(manual)+len(matched)
assert all(groups[g,u] for g,(_,starts) in toc.items() for u in range(1,len(starts)+1))
assert len(ledger)+len(pending)==len(questions)
write('answer-reviewed.ndjson',drafts)
write('evidence.ndjson',ledger)
write('passage-matched.ndjson',matched)
write('pending.ndjson',pending)
write('exam-label-review.ndjson',(r for r in rows.values() if r['exam_label'] and 'unverified_pyq' not in r['flags']))
write('review-index.ndjson',rows.values())
print('Checked',len(drafts),'Pending',len(pending),'Iyal coverage',len(groups),'Edited',sum(r['edited'] for r in ledger))
print('Prompt labels without matching flag',sum(r['exam_label'] and 'unverified_pyq' not in r['flags'] for r in rows.values()))
print('Unique completion matches',Counter(r['quote_match'][1]==r['key'] for r in rows.values() if r['quote_match']))
