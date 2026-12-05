import {z} from 'zod';
import {problemIdentity} from './problem-history.ts';
import {complete,today} from './planning.ts';
import type {Workspace,Problem,RevisionList,Task} from './types.ts';
export const revisionListSchema=z.object({practiceImport:z.object({createdProblemIds:z.array(z.uuid()).max(200)}).strict().optional(),id:z.string().guid(),name:z.string().trim().min(1).max(80),description:z.string().max(1000),version:z.number().int().positive(),createdAt:z.string().datetime(),updatedAt:z.string().datetime(),archivedAt:z.string().datetime().optional(),items:z.array(z.object({id:z.string().guid(),problemId:z.string().min(1).max(240),identity:z.string().min(1).max(1200),title:z.string().max(500),addedAt:z.string().datetime(),note:z.string().max(1000)}).strict()).max(200)}).strict();
export const revisionListsSchema=z.array(revisionListSchema).max(50).superRefine((lists,ctx)=>{
 if(new Set(lists.map(l=>l.id)).size!==lists.length||new Set(lists.map(l=>l.name.toLowerCase())).size!==lists.length)ctx.addIssue({code:'custom',message:'Duplicate revision lists.'});
 if(lists.reduce((n,l)=>n+l.items.length,0)>2000)ctx.addIssue({code:'custom',message:'Keep at most 2,000 saved list entries.'});
 for(const l of lists){
  if(new Set(l.items.map(i=>i.id)).size!==l.items.length||new Set(l.items.map(i=>i.identity)).size!==l.items.length)ctx.addIssue({code:'custom',message:'Duplicate entries in a revision list.'});
  if(l.practiceImport&&new Set(l.practiceImport.createdProblemIds).size!==l.practiceImport.createdProblemIds.length)ctx.addIssue({code:'custom',message:'Duplicate imported problem identifiers.'});
 }
});
export class RevisionListError extends Error {status:number;constructor(message:string,status=422){super(message);this.status=status;}}
export function savedProblem(s:Pick<Workspace,'problems'>,item:RevisionList['items'][number]):Problem|undefined {
 return s.problems.find(p=>p.id===item.problemId&&problemIdentity(p.url)===item.identity)||s.problems.find(p=>problemIdentity(p.url)===item.identity);
}
export function listMembership(lists:RevisionList[],problem:Problem){const key=problemIdentity(problem.url);return lists.filter(l=>!l.archivedAt&&l.items.some(i=>i.identity===key));}
function problem(s:Workspace,id:string){const p=s.problems.find(p=>p.id===id);if(!p)throw new RevisionListError('This problem is not in your workspace.',404);if(!p.url)throw new RevisionListError('A problem link is required before bookmarking.');return p;}
function named(s:Workspace,name:string,except?:string){const trimmed=name.trim().replace(/\s+/g,' ');if(!trimmed||trimmed.length>80)throw new RevisionListError('Use a list name of 1–80 characters.');if((s.revisionLists||[]).some(l=>l.id!==except&&l.name.toLowerCase()===trimmed.toLowerCase()))throw new RevisionListError('A list with that name already exists, including archived lists.');return trimmed;}
function add(s:Workspace,list:RevisionList,problemId:string,note:string,at:string){const p=problem(s,problemId),identity=problemIdentity(p.url);if(identity.length>1200)throw new RevisionListError('This problem link is too long to bookmark.');if(list.items.some(i=>i.identity===identity))return false;if(list.items.length>=200||(s.revisionLists||[]).reduce((n,l)=>n+l.items.length,0)>=2000)throw new RevisionListError('This collection is full. Keep at most 200 problems per list and 2,000 entries overall.');list.items.push({id:crypto.randomUUID(),problemId:p.id,identity,title:p.title.slice(0,500),addedAt:at,note});return true;}
export type ListAction=
 |{action:'create';name:string;description?:string;problemId?:string}
 |{action:'rename';id:string;expectedVersion:number;name:string;description:string}
 |{action:'archive';id:string;expectedVersion:number}
 |{action:'restore';id:string;expectedVersion:number}
 |{action:'add';id:string;expectedVersion:number;problemId:string;note?:string;position?:number}
 |{action:'remove';id:string;expectedVersion:number;itemId:string}
 |{action:'note';id:string;expectedVersion:number;itemId:string;note:string}
 |{action:'move';id:string;expectedVersion:number;itemId:string;direction:'up'|'down'};
export function changeRevisionList(s:Workspace,input:ListAction,at=new Date().toISOString()){
 const lists=s.revisionLists||[];
 if(input.action==='create'){
  if(lists.length>=50)throw new RevisionListError('Keep at most 50 lists, including archived lists.');
  const list:RevisionList={id:crypto.randomUUID(),name:named(s,input.name),description:input.description||'',version:1,createdAt:at,updatedAt:at,items:[]};
  if(input.problemId)add(s,list,input.problemId,'',at);s.revisionLists=[...lists,list];return {list,changed:true};
 }
 const list=lists.find(l=>l.id===input.id);if(!list)throw new RevisionListError('Revision list not found in your workspace.',404);
 if(list.version!==input.expectedVersion)throw new RevisionListError('This list changed on another device. Your draft is preserved; refresh and compare before retrying.',409);
 if(list.archivedAt&&input.action!=='restore')throw new RevisionListError('Restore this list before editing it.');
 let changed=true;
 if(input.action==='rename'){list.name=named(s,input.name,list.id);list.description=input.description;}
 else if(input.action==='archive')list.archivedAt=at;
 else if(input.action==='restore'){if(!list.archivedAt)return {list,changed:false};delete list.archivedAt;}
 else if(input.action==='add'){changed=add(s,list,input.problemId,input.note||'',at);if(changed&&input.position!==undefined){const item=list.items.pop()!;list.items.splice(Math.max(0,Math.min(input.position,list.items.length)),0,item);}}
 else {const index=list.items.findIndex(i=>i.id===input.itemId);if(index<0)throw new RevisionListError('Saved problem not found in this list.',404);
  if(input.action==='remove')list.items.splice(index,1);
  else if(input.action==='note')list.items[index].note=input.note;
  else {const to=index+(input.direction==='up'?-1:1);if(to<0||to>=list.items.length)changed=false;else [list.items[index],list.items[to]]=[list.items[to],list.items[index]];}
 }
 if(changed){list.version++;list.updatedAt=at;}return {list,changed};
}
export const revisionTask=(task:Task)=>/revision|recall|re-solve/i.test(task.type+' '+task.instructions);
export type RevisionState={state:string;label:string;taskId?:string;date?:string};
function recallState(tasks:Workspace['tasks'],day:string):RevisionState{
 const open=tasks.filter(t=>!complete(t)).sort((a,b)=>a.date.localeCompare(b.date));const task=open[0];
 if(task)return {state:task.status==='solved'?'learning_check':task.date<=day?'due':'upcoming',label:task.status==='solved'?'Confirm learning':task.date<=day?'Recall due':'Recall scheduled',taskId:task.id,date:task.date};
 const last=tasks.filter(complete).sort((a,b)=>b.date.localeCompare(a.date))[0];
 return last?{state:'completed',label:'Last recall completed · '+last.status,taskId:last.id,date:last.date}:{state:'unscheduled',label:'Not scheduled',taskId:undefined,date:undefined};
}
export function revisionStates(s:Pick<Workspace,'tasks'>,day=today()){
 const grouped=new Map<string,Workspace['tasks']>();for(const task of s.tasks)if(revisionTask(task)){const key=problemIdentity(task.resource),group=grouped.get(key)||[];group.push(task);grouped.set(key,group);}
 return new Map([...grouped].map(([key,tasks])=>[key,recallState(tasks,day)]));
}
export function revisionEntryState(s:Pick<Workspace,'tasks'>,identity:string,day=today()){return revisionStates(s,day).get(identity)||recallState([],day);}
