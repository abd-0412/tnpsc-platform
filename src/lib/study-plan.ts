export type StudyStatus = 'not_started' | 'in_progress' | 'completed';
export type StudyDomain = 'tamil' | 'gs' | 'aptitude';
export type StudyNode = {
  id: string; parent_id: string | null; level: string; title_en: string; title_ta: string;
  order_index: number; node_origin: string; exam_ids: string[];
};
export type StudyTopic = StudyNode & { domain: StudyDomain; unitEn: string; unitTa: string; status: StudyStatus };
export type StudyAttempt = {
  id: string; title_en: string | null; title_ta: string | null; exam_id: string | null;
  total_questions: number; correct_count: number; started_at: string; completed_at?: string | null;
};
export type StudyItem = {question_id: string; is_correct: boolean | null; is_answered: boolean; syllabus: {subject_id?: string} | null};
export type StudyMapping = {question_id: string; syllabus_node_id: string};
export type WeakArea = {id: string; title_en: string; title_ta: string; sample: number; correct: number; accuracy: number; kind: 'topic' | 'subject'; nodeId: string};

const roots: Record<string, StudyDomain> = {'exam-tamil-100':'tamil','exam-gs':'gs','exam-aptitude':'aptitude'};
const groups: StudyDomain[] = ['tamil','gs','aptitude'];
export const MAX_WEEKLY_TOPICS = 12;
export function weekWindow(now = new Date()) {
  // UTC arithmetic on IST calendar date, independent of server locale/timezone.
  const today = new Date(now.getTime() + 330*60_000).toISOString().slice(0,10);
  const monday = new Date(today+'T00:00:00Z');
  const dayIndex = (monday.getUTCDay()+6)%7;
  monday.setUTCDate(monday.getUTCDate()-dayIndex);
  const sunday = new Date(monday); sunday.setUTCDate(sunday.getUTCDate()+6);
  return {today, start:monday.toISOString().slice(0,10), end:sunday.toISOString().slice(0,10), dayIndex};
}

export function officialStudyTopics(nodes: StudyNode[], examId: string, progress: Record<string, StudyStatus>): StudyTopic[] {
  const map = new Map(nodes.filter(n=>n.node_origin==='official' && n.exam_ids?.includes(examId)).map(n=>[n.id,n]));
  const parents = new Set([...map.values()].map(n=>n.parent_id));
  const result: Array<StudyTopic & {sortKey:string}> = [];
  for (const n of map.values()) {
    if (!['topic','subtopic'].includes(n.level) || parents.has(n.id)) continue;
    const chain: StudyNode[] = [n];
    const seen = new Set([n.id]);
    let current = n;
    while (current.parent_id && map.has(current.parent_id) && !seen.has(current.parent_id)) {
      current = map.get(current.parent_id)!; chain.unshift(current); seen.add(current.id);
    }
    const domain = roots[chain[0].id];
    if (!domain) continue;
    const unit = chain.find(x=>x.level==='unit');
    result.push({...n,domain,unitEn:unit?.title_en||'',unitTa:unit?.title_ta||'',status:progress[n.id]||'not_started',
      sortKey:chain.map(x=>String(x.order_index).padStart(5,'0')+':'+x.id).join('/')});
  }
  return result.sort((a,b)=>groups.indexOf(a.domain)-groups.indexOf(b.domain)||a.sortKey.localeCompare(b.sortKey)).map(({sortKey,...n})=>n);
}

export function suggestWeeklyTopics(topics: StudyTopic[], count=5): string[] {
  const queues = groups.map(domain=>topics.filter(t=>t.domain===domain&&t.status!=='completed').sort((a,b)=>Number(b.status==='in_progress')-Number(a.status==='in_progress')));
  const ids: string[]=[];
  while (ids.length<Math.min(MAX_WEEKLY_TOPICS,count) && queues.some(q=>q.length)) {
    for (const queue of queues) { if (ids.length>=count || ids.length>=MAX_WEEKLY_TOPICS) break; const t=queue.shift(); if(t) ids.push(t.id); }
  }
  return ids;
}

export function cleanWeeklySelection(value: unknown, topics: StudyTopic[]): string[] {
  const allowed=new Set(topics.map(t=>t.id));
  return Array.isArray(value) ? [...new Set(value.filter((v):v is string=>typeof v==='string'&&allowed.has(v)))].slice(0,MAX_WEEKLY_TOPICS) : [];
}

export function coverage(topics: StudyTopic[]) {
  const complete=topics.filter(t=>t.status==='completed').length;
  return {complete,total:topics.length,percent:topics.length?Math.round(100*complete/topics.length):null};
}

export function readiness(attempts: StudyAttempt[], topics: StudyTopic[]) {
  const total=attempts.reduce((n,a)=>n+Math.max(0,Number(a.total_questions)||0),0);
  const correct=attempts.reduce((n,a)=>n+Math.min(Math.max(0,Number(a.correct_count)||0),Math.max(0,Number(a.total_questions)||0)),0);
  const accuracy=total?Math.round(correct*100/total):null;
  const c=coverage(topics);
  return {tests:attempts.length,questions:total,accuracy,coverage:c.percent,
    score:attempts.length>=3 && total>=50 && accuracy!==null && c.percent!==null ? Math.round(.7*accuracy+.3*c.percent):null};
}

const subjects: Record<string, [string,string,string]> = {
  general_tamil:['General Tamil','பொதுத்தமிழ்','exam-tamil-100'],
  indian_polity:['Indian Polity','இந்திய அரசியல்','exam-gs-u4-polity'],
  history_indian_national_movement:['History & National Movement','வரலாறு மற்றும் தேசிய இயக்கம்','exam-gs-u3-history'],
  tn_history_culture_movements:['Tamil Nadu history & culture','தமிழ்நாட்டு வரலாறும் பண்பாடும்','exam-gs-u6-tn-culture'],
  tn_history_culture_socio_political_movements:['Tamil Nadu history & culture','தமிழ்நாட்டு வரலாறும் பண்பாடும்','exam-gs-u6-tn-culture'],
  indian_economy_tn_development:['Economy & TN development','பொருளாதாரம் மற்றும் வளர்ச்சி','exam-gs-u5-economy'],
  geography:['Geography','புவியியல்','exam-gs-u2-geography'],
  general_science:['General Science','பொது அறிவியல்','exam-gs-u1-science'],
  aptitude_mental_ability:['Aptitude','திறனறிவு','exam-aptitude'],
  aptitude:['Aptitude','திறனறிவு','exam-aptitude'],
};

export function weakAreas(items: StudyItem[], mappings: StudyMapping[], topics: StudyTopic[], activeNodeIds: string[]): WeakArea[] {
  const byTopic=new Map(topics.map(t=>[t.id,t]));
  const active=new Set(activeNodeIds);
  const byQuestion=new Map<string, Set<string>>();
  for(const m of mappings) if(byTopic.has(m.syllabus_node_id)){
    const ids=byQuestion.get(m.question_id)||new Set<string>(); ids.add(m.syllabus_node_id); byQuestion.set(m.question_id,ids);
  }
  const result=new Map<string,WeakArea>();
  // Latest sample per question only so repeated attempts cannot overstate the evidence.
  const seen=new Set<string>();
  for(const item of items){
    if(!item.is_answered||typeof item.is_correct!=='boolean'||seen.has(item.question_id)) continue;
    seen.add(item.question_id);
    const mapped=[...(byQuestion.get(item.question_id)||[])];
    const buckets: Array<Pick<WeakArea,'id'|'title_en'|'title_ta'|'kind'|'nodeId'>> = mapped.map(id=>({id,title_en:byTopic.get(id)!.title_en,title_ta:byTopic.get(id)!.title_ta,kind:'topic',nodeId:id}));
    const subject=subjects[item.syllabus?.subject_id||''];
    if(!buckets.length && subject && active.has(subject[2])) buckets.push({id:'subject:'+subject[2],title_en:subject[0],title_ta:subject[1],kind:'subject',nodeId:subject[2]});
    for(const bucket of buckets){
      const row=result.get(bucket.id)||{...bucket,sample:0,correct:0,accuracy:0};
      row.sample++; if(item.is_correct)row.correct++; result.set(row.id,row);
    }
  }
  return [...result.values()].map(r=>({...r,accuracy:Math.round(100*r.correct/r.sample)}))
    .filter(r=>r.sample>=5&&r.accuracy<70).sort((a,b)=>a.accuracy-b.accuracy||b.sample-a.sample||a.id.localeCompare(b.id)).slice(0,4);
}

export function topicPracticeHref(nodeId:string, examId:string, title:string, provisional=false, mode:'all'|'unseen'|'wrong'='all') {
  return '/learner/practice?'+new URLSearchParams({nodeId,examId,title,limit:'25',smartMode:mode,...(provisional?{provisional:'true'}:{})}).toString();
}
