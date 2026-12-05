import {z} from 'zod';
import {isResourceLearningTask} from './resource-learning.ts';
import type {DevelopmentChange,Task,Workspace} from './types.ts';
export const developmentLinksSchema=z.array(z.object({taskId:z.string().min(1).max(240),reflection:z.string().max(10000),updatedAt:z.string().datetime()}).strict()).max(100).refine(v=>new Set(v.map(x=>x.taskId)).size===v.length,'Duplicate development outcome links.');
export const developmentLinkState=z.object({linked:z.boolean(),reflection:z.string().max(10000)}).strict();
export function developmentOutcome(t:Task){return t.track==='web'&&!t.savedResource&&!isResourceLearningTask(t);}
export function developmentLink(change:DevelopmentChange,taskId:string){const linked=!!change.taskIds?.includes(taskId);return {linked,reflection:change.learningLinks?.find(x=>x.taskId===taskId)?.reflection??(linked?change.reflection||'':'')};}
export function suggestDevelopmentTask(change:DevelopmentChange,tasks:Task[]){const text=[change.message,...change.files.map(f=>f.filename)].join(' ').toLowerCase(),words=new Set(text.split(/[^a-z0-9]+/).filter(w=>w.length>3));return tasks.filter(t=>developmentOutcome(t)&&!['done','independent','assisted'].includes(t.status)).map(t=>{const matches=[...new Set((t.title+' '+t.topic+' '+t.criteria).toLowerCase().split(/[^a-z0-9]+/))].filter(w=>w.length>3&&words.has(w));return {taskId:t.id,title:t.title,matches,score:matches.length};}).filter(t=>t.score>0).sort((a,b)=>b.score-a.score).slice(0,3);}
export const linkDevelopmentSchema=z.object({changeId:z.string().min(1).max(2000),taskId:z.string().min(1).max(240),reflection:z.string().max(10000),expectedLink:developmentLinkState}).strict();
export function linkDevelopment(s:Workspace,input:unknown,at=new Date().toISOString()){
 const b=linkDevelopmentSchema.parse(input),c=s.development?.find(c=>c.id===b.changeId),t=s.tasks.find(t=>t.id===b.taskId&&developmentOutcome(t));
 if(!c||!t)throw new Error('Select a recorded commit and a development build or exercise. Theory resources keep their own study progress.');
 const current=developmentLink(c,t.id),desired=b.reflection.trim(),saved=c.learningLinks?.find(l=>l.taskId===t.id);
 if(current.linked&&saved&&saved.reflection===desired)return {change:c,changed:false};
 if(current.linked!==b.expectedLink.linked||current.reflection!==b.expectedLink.reflection)throw new Error('This outcome reflection changed on another device. Your draft is retained; compare the saved change before replacing it.');
 if(!saved&&(c.learningLinks?.length||0)>=100)throw new Error('A commit can link to at most 100 learning outcomes.');
 c.taskIds=[...new Set([...(c.taskIds||[]),t.id])];
 c.learningLinks=[...(c.learningLinks||[]).filter(l=>l.taskId!==t.id),{taskId:t.id,reflection:desired,updatedAt:at}];
 // Keep the earlier shared reflection intact for old exports and untouched links.
 if(!t.evidence.split('\n').includes(c.url)){t.evidence=[t.evidence,c.url].filter(Boolean).join('\n');t.updatedAt=at;}
 return {change:c,changed:true};
}
export const developmentQuery=z.object({query:z.string().trim().max(200).default(''),repo:z.string().max(300).default(''),status:z.enum(['all','linked','unlinked']).default('all'),offset:z.coerce.number().int().nonnegative().max(1000000).default(0),limit:z.coerce.number().int().min(1).max(100).default(40)}).strict();
export function developmentPage(changes:DevelopmentChange[],input:unknown){const q=developmentQuery.parse(input),needle=q.query.toLowerCase(),rows=changes.filter(c=>(!q.repo||c.repo===q.repo)&&(q.status==='all'||(q.status==='linked'?!!c.taskIds?.length:!c.taskIds?.length))&&[c.message,c.repo,c.sha,c.reflection,...(c.learningLinks||[]).map(l=>l.reflection),...c.files.map(f=>f.filename)].join(' ').toLowerCase().includes(needle)).sort((a,b)=>b.timestamp.localeCompare(a.timestamp)||b.id.localeCompare(a.id));return {items:rows.slice(q.offset,q.offset+q.limit),total:rows.length,offset:q.offset,next:q.offset+q.limit<rows.length?q.offset+q.limit:null,repos:[...new Set(changes.map(c=>c.repo))].sort(),retained:changes.length};}
