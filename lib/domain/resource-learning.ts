import {z} from 'zod';
import type {Task,Workspace} from './types.ts';
const itemId=z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/).refine(id=>!['__proto__','constructor','prototype'].includes(id),'Invalid item identifier');
export const resourceUrl=z.string().trim().max(2000).url().refine(value=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}},'Use an HTTP or HTTPS resource link without credentials.');
const lesson=z.object({id:itemId,title:z.string().trim().min(1).max(200),url:resourceUrl,kind:z.enum(['article','video','course']),chapter:z.string().trim().max(300),summary:z.string().trim().max(3000)}).strict();
const question=z.object({id:itemId,prompt:z.string().trim().min(1).max(1500)}).strict();
export const unitDefinition=z.object({goal:z.string().trim().min(1).max(2000),example:z.string().trim().max(8000),lessons:z.array(lesson).min(1).max(40),recall:z.array(question).min(1).max(12),practice:z.array(z.object({id:itemId,title:z.string().trim().min(1).max(200),url:resourceUrl}).strict()).max(20)}).strict();
export const learningUnitSchema=unitDefinition.extend({version:z.number().int().positive(),updatedAt:z.string().datetime(),progress:z.record(z.string(),z.object({openedAt:z.string().datetime().optional(),studiedAt:z.string().datetime().optional(),resume:z.string().max(500)}).strict()),answers:z.record(z.string(),z.string().max(3000)),resumeLessonId:itemId.optional()}).superRefine((u,ctx)=>{
 const ids=[...u.lessons,...u.recall,...u.practice].map(x=>x.id);if(new Set(ids).size!==ids.length)ctx.addIssue({code:'custom',message:'Use unique lesson, recall and practice identifiers.'});
 if(Object.keys(u.progress).some(id=>!u.lessons.some(l=>l.id===id))||u.resumeLessonId&&!u.lessons.some(l=>l.id===u.resumeLessonId)||Object.keys(u.answers).some(id=>!u.recall.some(q=>q.id===id)))ctx.addIssue({code:'custom',message:'Resource progress references a missing lesson or recall check.'});
});
export type LearningUnit=z.infer<typeof learningUnitSchema>;
export type UnitDefinition=z.infer<typeof unitDefinition>;
export const savedResourceSchema=z.object({kind:z.enum(['article','video','course']),createdAt:z.string().datetime()}).strict();
export const newResourceSchema=z.object({title:z.string().trim().min(1).max(200),url:resourceUrl,kind:z.enum(['article','video','course']),track:z.enum(['dsa','web']),topic:z.string().trim().max(200),notes:z.string().trim().max(10000)}).strict();
/** A library item is deliberately unscheduled; no guessed reading time or coding evidence. */
export function addSavedResource(s:Workspace,input:unknown,at=new Date().toISOString()){
 const b=newResourceSchema.parse(input),url=new URL(b.url).href;
 if(taskResourceKind({resource:url,track:b.track,type:'Theory'})!=='resource')throw new Error('Use Add problem for coding questions. Save a lesson, article or course here.');
 const existing=s.tasks.find(t=>t.savedResource&&t.track===b.track&&new URL(t.resource).href===url);
 if(existing)return {resourceId:existing.id,alreadySaved:true};
 if(s.tasks.length>=2000)throw new Error('Your workspace has reached the 2,000 task and resource limit.');
 const t:Task={id:'resource:'+crypto.randomUUID(),savedResource:{kind:b.kind,createdAt:at},title:b.title,resource:url,resourceTitle:b.title,track:b.track,topic:b.topic,notes:b.notes,instructions:'',criteria:'Explain the key idea in your own words and apply it to an example.',minimum:'Explain the key idea',minutes:0,buffer:0,date:'',status:'not_started',logged:0,evidence:'',prerequisite:'',scope:'Optional',type:'Theory',sourceRow:0,updatedAt:at};
 s.tasks.push(t);return {resourceId:t.id,alreadySaved:false};
}
export function taskResourceKind(t:Pick<Task,'resource'|'track'|'type'>):'problem'|'resource'|'contest'{
 try{const u=new URL(t.resource),host=u.hostname.toLowerCase().replace(/^www\./,'');if((host==='leetcode.com'||host==='codeforces.com')&&/^\/(?:contest|gym)\/[^/]+\/?$/.test(u.pathname))return 'contest';if(host==='cses.fi'&&/^\/problemset\/task\/\d+/.test(u.pathname))return 'problem';if(host==='leetcode.com'&&/^\/problems\/[^/]+/.test(u.pathname)||host==='codeforces.com'&&/^\/(?:problemset\/problem\/\d+\/[a-z0-9]+|(?:contest|gym)\/\d+\/problem\/[a-z0-9]+)/i.test(u.pathname))return 'problem';}catch{/* A missing source is not a problem identity. */}
 return 'resource';
}
export function isResourceLearningTask(t:Task){return taskResourceKind(t)==='resource'&&(!!t.learningUnit||/theory|lesson|reading|article|video|course/i.test(t.type||''));}
export function resourceProgress(unit?:LearningUnit){
 if(!unit)return {studied:0,total:0,answered:0,checks:0,ready:false,next:undefined};
 const studied=unit.lessons.filter(l=>unit.progress[l.id]?.studiedAt).length,answered=unit.recall.filter(q=>unit.answers[q.id]?.trim()).length;
 return {studied,total:unit.lessons.length,answered,checks:unit.recall.length,ready:studied===unit.lessons.length&&answered===unit.recall.length,next:unit.lessons.find(l=>!unit.progress[l.id]?.studiedAt)||unit.lessons.find(l=>l.id===unit.resumeLessonId)||unit.lessons[0]};
}
export const learningUnitAction=z.discriminatedUnion('action',[
 z.object({action:z.literal('configure'),definition:unitDefinition}).strict(),
 z.object({action:z.literal('lesson'),lessonId:itemId,opened:z.literal(true).optional(),studied:z.boolean().optional(),resume:z.string().max(500).optional()}).strict(),
 z.object({action:z.literal('answers'),answers:z.record(z.string(),z.string().max(3000))}).strict(),
]).refine(v=>v.action!=='lesson'||v.opened||v.studied!==undefined||v.resume!==undefined,'Choose a lesson progress change.');
export function updateLearningUnit(t:Task,input:unknown,expectedVersion:number|null,at=new Date().toISOString()){
 if(!isResourceLearningTask(t))throw new Error('Learning units belong to theory and lesson tasks. Open the problem journal for coding tasks.');
 if((t.learningUnit?.version??null)!==expectedVersion)throw new Error('This learning unit changed on another device. Refresh the saved unit before replacing your draft.');
 const b=learningUnitAction.parse(input),previous=t.learningUnit;let unit:LearningUnit;
 if(b.action==='configure'){
  const d=b.definition,progress:LearningUnit['progress']={},answers:LearningUnit['answers']={};
  for(const l of d.lessons)if(previous?.lessons.some(old=>JSON.stringify(old)===JSON.stringify(l))&&previous.progress[l.id])progress[l.id]=previous.progress[l.id];
  for(const q of d.recall)if(previous?.recall.some(old=>old.id===q.id&&old.prompt===q.prompt)&&previous.answers[q.id]!==undefined)answers[q.id]=previous.answers[q.id];
  unit={...d,progress,answers,version:(previous?.version||0)+1,updatedAt:at,...(previous?.resumeLessonId&&d.lessons.some(l=>l.id===previous.resumeLessonId)?{resumeLessonId:previous.resumeLessonId}:{})};
 }else{
  if(!previous)throw new Error('Create a learning sequence before recording lesson progress.');
  unit=structuredClone(previous);unit.version++;unit.updatedAt=at;
  if(b.action==='lesson'){
   if(!unit.lessons.some(l=>l.id===b.lessonId))throw new Error('Lesson not found in this learning unit.');
   const p=unit.progress[b.lessonId]||{resume:''};if(b.opened)p.openedAt=at;if(b.studied)p.studiedAt=at;else if(b.studied===false)delete p.studiedAt;if(b.resume!==undefined)p.resume=b.resume;unit.progress[b.lessonId]=p;unit.resumeLessonId=b.lessonId;
  }else{
   if(Object.keys(b.answers).some(id=>!unit.recall.some(q=>q.id===id)))throw new Error('Recall check not found in this learning unit.');
   for(const [id,answer] of Object.entries(b.answers))unit.answers[id]=answer.trim();
  }
 }
 unit=learningUnitSchema.parse(unit);
 const changedContent=b.action==='configure'&&(!previous||JSON.stringify({...previous,version:0,updatedAt:''})!==JSON.stringify({...unit,version:0,updatedAt:''}));
 const changedAnswer=b.action==='answers'&&JSON.stringify(previous?.answers)!==JSON.stringify(unit.answers);
 if(t.completion&&(changedContent||changedAnswer||!resourceProgress(unit).ready)){delete t.completion;t.status='in_progress';}
 if(t.status==='not_started'&&(Object.values(unit.progress).some(p=>p.studiedAt)||Object.values(unit.answers).some(a=>a.trim())))t.status='in_progress';
 t.learningUnit=unit;t.updatedAt=at;return unit;
}
