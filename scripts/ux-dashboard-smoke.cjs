const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const Module = require('node:module');
const {pathToFileURL} = require('node:url');
const {spawnSync} = require('node:child_process');
const ts = require('typescript');
const React = require('react');
const {renderToStaticMarkup} = require('react-dom/server');
const root = process.cwd();
const fixtureDir = fs.mkdtempSync(path.join(process.env.TNPSC_UX_TEMP || os.tmpdir(), 'tnpsc-ux-'));
const originalLoad = Module._load;
let language = 'ta';
let route = '/learner';
let appearance = 'dark';
const longTamil = 'பாடத்திட்டத்தில் உள்ள கருத்துக்களை படித்து சரியான விடையைத் தேர்வு செய்க.';
const sampleQuestion={id:'fixture-question-001',kind:'direct_mcq',difficulty:'medium',level:'sslc',syllabus:{subject_id:'general_tamil',standard:10},texts:{ta:{question:longTamil.repeat(4),options:['A','B','C','D'].map(id=>({id,text:longTamil.repeat(2)})),explanation:longTamil.repeat(3)},en:{question:'Synthetic long fixture question. '.repeat(10),options:['A','B','C','D'].map(id=>({id,text:'Synthetic long option text. '.repeat(5)}))}},answer:{correct_option_id:'A'},tags:['general_tamil'],source:{book:'Fixture textbook',page_number:10}};
const sampleMistake={id:'fixture-mistake',question_id:sampleQuestion.id,reason:'wrong_answer',repetition_level:0,next_review_at:'2020-01-01T00:00:00Z',review_count:1,incorrect_count:1,is_resolved:false,last_reviewed_at:null,notes:null,is_due:true,is_overdue:true,questions:sampleQuestion};

const mockExams = [
 {id:'group_4',title_en:'Group IV Services',title_ta:'தொகுதி IV பணிகள்'},
 {id:'group_2',title_en:'Group II Services',title_ta:'தொகுதி II பணிகள்'},
 {id:'group_2a',title_en:'Group IIA Services',title_ta:'தொகுதி IIA பணிகள்'}
];
const counts = {questions:12611,exams:4,syllabus_nodes:598,test_templates:24,profiles:3};
function mockQuery(name) {
 let single = false, countOnly = false, draft = false;
 const q = {select(a,b){countOnly=!!b?.head;return q},eq(a,b){if(a==='workflow->>status')draft=true;return q},single(){single=true;return q},order(){return q},then(resolve){return Promise.resolve(single?{data:{role:'admin',is_active:true},error:null}:countOnly?{count:draft?1487:counts[name],error:null}:{data:mockExams,error:null}).then(resolve)}};
 return q;
}
Module._extensions['.tsx'] = Module._extensions['.ts'] = (m,filename)=> {
 let src=fs.readFileSync(filename,'utf8');
 const normalized=filename.replaceAll('\\','/');
 if(normalized.endsWith('/learner/practice/page.tsx')){
   src=src.replace('useState<QuestionItem[]>([])','useState<QuestionItem[]>('+JSON.stringify([sampleQuestion])+')').replace('const [loading, setLoading] = useState(true)','const [loading, setLoading] = useState(false)').replace('const [isAnswerRevealed, setIsAnswerRevealed] = useState(false)','const [isAnswerRevealed, setIsAnswerRevealed] = useState(true)').replace('const [selectedOption, setSelectedOption] = useState<string | null>(null)','const [selectedOption, setSelectedOption] = useState<string | null>("A")');
 }
 if(normalized.endsWith('/learner/mistake-vault/page.tsx')){
   src=src.replace('useState<MistakeItem[]>([])','useState<MistakeItem[]>('+JSON.stringify([sampleMistake])+')').replace('const [loading, setLoading] = useState(true)','const [loading, setLoading] = useState(false)');
 }
 if(normalized.endsWith('/admin/questions/page.tsx'))src=src.replace('const [loading, setLoading] = useState(true)','const [loading, setLoading] = useState(false)');

 m._compile(ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText,filename);
};
Module._load = function(request,parent,isMain){
 if(request==='next/link') return {__esModule:true,default:({children,href,prefetch,...props})=>React.createElement('a',{...props,href},children)};
 if(request==='next/navigation')return {usePathname:()=>route,useSearchParams:()=>new URLSearchParams(),useRouter:()=>({replace(){},refresh(){},push(){}}),redirect(){throw new Error('Unexpected redirect')}};
 if(request==='@/context/LanguageContext')return {LanguageProvider:({children})=>children,useLanguage:()=>({lang:language,t:(ta,en)=>language==='ta'?ta:en,toggleLang(){},setLang(){}})};
 if(request==='@/lib/supabase/client')return {createClient:()=>({})};
 if(request==='@/context/ThemeContext')return {useTheme:()=>({preference:appearance,setPreference(){}})};
 if(request==='@/components/pwa/PWAProvider')return {PWAProvider:({children})=>children};
 if(request==='@/components/learner/OfflineSyncBanner')return {__esModule:true,default:()=>null};
 if(request==='@/lib/supabase/server')return {createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:'fixture-admin'}}})},from:mockQuery})};
 if(request.startsWith('@/')){const base=path.join(root,'src',request.slice(2));const file=['.tsx','.ts','.js'].map(ext=>base+ext).find(fs.existsSync);if(file)return originalLoad.call(this,file,parent,isMain);}
 return originalLoad.call(this,request,parent,isMain);
};
const Learner=require(path.join(root,'src/components/learner/LearnerDashboardClient.tsx')).default;
const Admin=require(path.join(root,'src/app/admin/page.tsx')).default;
const LearnerShell=require(path.join(root,'src/app/learner/layout.tsx')).default;
const AdminShell=require(path.join(root,'src/app/admin/layout.tsx')).default;
const Practice=require(path.join(root,'src/app/learner/practice/page.tsx')).default;
const Vault=require(path.join(root,'src/app/learner/mistake-vault/page.tsx')).default;
const Import=require(path.join(root,'src/app/admin/import/page.tsx')).default;
const Bank=require(path.join(root,'src/app/admin/questions/page.tsx')).default;
const cssDir=path.join(root,'.next/static/chunks');
const css=fs.readdirSync(cssDir).filter(n=>n.endsWith('.css')).map(n=>fs.readFileSync(path.join(cssDir,n),'utf8')).join('\n');
const chrome='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const widths=[320,375,390,430,768,1024,1280,1366,1440,1920];
function html(theme,markup){return '<!doctype html><html data-theme="'+theme+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><style>body{margin:0;font-family:Segoe UI,Nirmala UI,sans-serif} </style></head><body class="portal-theme">'+markup+'</body></html>'}
(async()=>{
 const fixtures=[];
 for(const theme of ['dark','light']){
 appearance=theme;
 route='/admin';
 const admin=renderToStaticMarkup(React.createElement(AdminShell,null,await Admin()));
 fixtures.push({name:'admin-'+theme,html:html(theme,admin)});
 for(const [name,Component] of [['import',Import],['questions',Bank]]){
   route='/admin/'+name;
   fixtures.push({name:'admin-'+name+'-'+theme,html:html(theme,renderToStaticMarkup(React.createElement(AdminShell,null,React.createElement(Component))))});
 }
 for(const lang of ['ta','en']){
   language=lang;route='/learner';
   const learner=renderToStaticMarkup(React.createElement(LearnerShell,null,React.createElement(Learner,{profile:{full_name:'Test Learner'},totalAttempts:12,avgAccuracy:'78.5',avgScore:'123.5',dueRevisionsCount:17,activeExams:mockExams})));
   fixtures.push({name:'learner-'+lang+'-'+theme,html:html(theme,learner)});
   for(const [name,Component] of [['practice',Practice],['mistake-vault',Vault]]){
      route='/learner/'+name;
      fixtures.push({name:name+'-'+lang+'-'+theme,html:html(theme,renderToStaticMarkup(React.createElement(LearnerShell,null,React.createElement(Component))))});
   }
 }
 }
 const prepare=process.argv.includes('--prepare-only');
 const parent=prepare?path.join(root,'.next','ux-dashboard-fixture.html'):path.join(fixtureDir,'measure.html');
 const cases=JSON.stringify(fixtures).replace(/</g,'\\u003c');
 // srcdoc frames inherit the parent origin and need no file access flags.
 fs.writeFileSync(parent,'<!doctype html><meta charset="utf-8"><title>TNPSC responsive fixture</title><style>body{font:14px system-ui;margin:16px}pre{white-space:pre-wrap}iframe{border:1px solid #aaa;display:block;max-width:none}</style><h1>TNPSC dashboard responsive fixture</h1><p>Synthetic read-only data. No Supabase access or interactions. 320–1920 px. Short mobile and standard height.</p><pre id="result">RUNNING</pre><div id="preview"></div><script>const cases='+cases+';const widths='+JSON.stringify(widths)+'; (async()=>{const out=[];for(const c of cases){for(const width of widths){const f=document.createElement("iframe");f.style.cssText="display:block;width:"+width+"px;height:"+(width<=430?568:900)+"px;border:0";document.body.append(f);await new Promise(resolve=>{f.onload=resolve;f.srcdoc=c.html});const d=f.contentDocument;const main=d.querySelector("main");const limit=d.documentElement.clientWidth;const mr=main?.getBoundingClientRect();const nav=d.querySelector(".portal-bottom-nav");const actions=d.querySelector(".ui-practice-actions");const nr=nav?.getBoundingClientRect(),ar=actions?.getBoundingClientRect();const overlap=!!nr&&!!ar&&nr.height>0&&ar.height>0&&ar.bottom>nr.top+1;const visible=[...d.querySelectorAll("main *,header *,nav *")].filter(e=>{const r=e.getBoundingClientRect();const css=f.contentWindow.getComputedStyle(e);if(!r.width||!r.height||css.display==="none"||css.visibility==="hidden"||e.closest("aside")&&!e.closest("aside").getBoundingClientRect().width)return false; if(e.closest(".overflow-x-auto")||e.closest(".ui-skip-link"))return false;return r.right>limit+2||r.left< -2});out.push({case:c.name,width,overlap,overflow:d.documentElement.scrollWidth>limit+2||!!main&&main.scrollWidth>main.clientWidth+2,clipped:visible.slice(0,3).map(e=>e.tagName+":"+String(e.className).slice(0,100))});f.remove()}}const bad=out.filter(r=>r.overlap||r.overflow||r.clipped.length);document.getElementById("result").textContent=JSON.stringify({checks:out.length,failed:bad.length,failures:bad},null,2);const p=document.createElement("iframe");p.style.cssText="width:375px;height:650px";p.srcdoc=cases.find(c=>c.name==="practice-ta-dark").html;document.getElementById("preview").append(p)})().catch(e=>document.getElementById("result").textContent="ERROR: "+e.message);</script>');
 if(prepare){console.log(parent);return;}
 const run=spawnSync(chrome,['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-crash-reporter','--disable-breakpad','--user-data-dir='+path.join(fixtureDir,'profile'),'--virtual-time-budget=30000','--dump-dom',pathToFileURL(parent).href],{encoding:'utf8',timeout:90000,maxBuffer:8*1024*1024,windowsHide:true});
 const match=run.stdout?.match(/<pre id="result">([^<]*)<\/pre>/);
 if(!match||match[1]==='RUNNING')throw new Error('Chrome visual measurement unavailable; run the same fixture with --prepare-only in a browser. '+JSON.stringify({status:run.status,error:run.error?.message,fixtureDir}));
 const result=JSON.parse(match[1].replaceAll('&amp;','&').replaceAll('&gt;','>').replaceAll('&lt;','<'));
 console.log(JSON.stringify(result,null,2));fs.writeFileSync(path.join(fixtureDir,'results.json'),JSON.stringify(result,null,2));
 if(result.failed)process.exitCode=1;
})();
