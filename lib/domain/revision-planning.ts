import {addDays,blocks,capacity,changesArchivedSchedule,complete,planningFingerprint,ready,remaining,today,weekday} from './planning.ts';
import {minute} from './academic.ts';
import {problemIdentity} from './problem-history.ts';
import {savedProblem,RevisionListError,revisionTask} from './revision-lists.ts';
import type {Workspace,Proposal,Task,StudyBlock,RevisionPlanEntry} from './types.ts';
export type RevisionPlanInput={listId:string;expectedVersion:number;itemIds:string[];start:string;days:number;minutes:number;reschedule?:boolean};
const week=(day:string)=>addDays(day,-((weekday(day)+6)%7));
export function revisionPlanningFingerprint(s:Workspace,entries:RevisionPlanEntry[]){
 const identities=new Set(entries.map(e=>e.identity)),ids=new Set(entries.map(e=>e.taskId));
 const value=JSON.stringify({tasks:s.tasks,sessions:s.sessions.filter(x=>ids.has(x.taskId)),messages:s.messages.filter(x=>ids.has(x.taskId||'')).map(x=>[x.id,x.timestamp]),attempts:s.attempts.filter(a=>identities.has(problemIdentity(a.problemUrl))).map(a=>[a.id,a.taskId,a.timestamp,a.verdict])});let a=2166136261,b=5381;for(let i=0;i<value.length;i++){a=Math.imul(a^value.charCodeAt(i),16777619);b=Math.imul(b,33)^value.charCodeAt(i);}return planningFingerprint(s)+'|'+value.length+':'+(a>>>0).toString(16)+':'+(b>>>0).toString(16);
}
function validate(input:RevisionPlanInput,day:string){
 if(input.reschedule!==undefined&&typeof input.reschedule!=='boolean')throw new RevisionListError('Choose whether to reschedule unstarted recalls.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(input.start)||!Number.isFinite(Date.parse(input.start+'T12:00:00Z'))||new Date(input.start+'T12:00:00Z').toISOString().slice(0,10)!==input.start||input.start<=day||input.start>addDays(day,365))throw new RevisionListError('Choose a valid start from tomorrow through the next year.');
 if(!Number.isInteger(input.days)||input.days<1||input.days>90||!Number.isInteger(input.minutes)||input.minutes<15||input.minutes>120)throw new RevisionListError('Choose 1–90 days and 15–120 minutes for each new recall.');
 if(!input.itemIds.length||input.itemIds.length>30||new Set(input.itemIds).size!==input.itemIds.length)throw new RevisionListError('Select 1–30 different saved problems.');
}
/** Builds a preview only. Existing dates, blocks, tasks and bookmarks stay unchanged. */
export function createRevisionProposal(s:Workspace,input:RevisionPlanInput,day=today()):Proposal{
 validate(input,day);const list=s.revisionLists?.find(l=>l.id===input.listId);
 if(!list)throw new RevisionListError('Revision list not found in your workspace.',404);
 if(list.archivedAt)throw new RevisionListError('Restore this list before planning recalls.');
 if(list.version!==input.expectedVersion)throw new RevisionListError('This list changed. Refresh and select the problems again.',409);
 const selected=new Set(input.itemIds),items=list.items.filter(i=>selected.has(i.id));if(items.length!==selected.size)throw new RevisionListError('A selected problem is no longer in this list.',409);
 const end=addDays(input.start,input.days-1),allocations=structuredClone(s.studyBlocks||[]),entries:RevisionPlanEntry[]=[],moves:Proposal['moves']=[];
 const used=new Map<string,number>(),dsaUsed=new Map<string,number>();
 const reserve=(date:string,minutes:number,dsa:boolean)=>{used.set(date,(used.get(date)||0)+minutes);if(dsa)dsaUsed.set(week(date),(dsaUsed.get(week(date))||0)+minutes);};
 const allocated=new Map<string,number>();for(const b of allocations){reserve(b.date,b.minutes,s.tasks.find(t=>t.id===b.taskId)?.track==='dsa');allocated.set(b.taskId,(allocated.get(b.taskId)||0)+b.minutes);}
 // Unallocated dated work still consumes capacity. Never move another task to make room.
 for(const t of s.tasks)if(!complete(t))reserve(t.date,Math.max(0,remaining(t)-(allocated.get(t.id)||0)),t.track==='dsa');
 const weeklyCap=new Map<string,number>();const quota=(date:string)=>{const key=week(date);if(!weeklyCap.has(key)){let total=0;for(let i=0;i<7;i++)total+=capacity(s,addDays(key,i));weeklyCap.set(key,Math.floor(total*s.settings.dsaRatio));}return weeklyCap.get(key)!;};
 for(const item of items){
  const p=savedProblem(s,item),base={itemId:item.id,problemId:p?.id||item.problemId,identity:item.identity,title:p?.title||item.title,taskId:''};
  if(!p){entries.push({...base,kind:'unplaced',reason:'Problem record unavailable. Restore it before planning.'});continue;}
  const open=s.tasks.filter(t=>t.track==='dsa'&&revisionTask(t)&&!complete(t)&&problemIdentity(t.resource)===item.identity).sort((a,b)=>a.date.localeCompare(b.date));
  // Work already begun and multiple open recalls must be reviewed, never silently rearranged.
  const current=open.find(t=>t.status!=='not_started'||t.logged>0||s.sessions.some(x=>x.taskId===t.id)||s.attempts.some(a=>a.taskId===t.id))||open[0];
  const occupied=current&&allocations.some(b=>b.taskId===current.id);
  const started=current&&(current.completedSteps?.length||s.messages.some(m=>m.taskId===current.id));
  if(current&&(open.length>1||(occupied&&!input.reschedule)||started||current.status!=='not_started'||current.logged>0||!ready(current,s.tasks)||s.sessions.some(x=>x.taskId===current.id)||s.attempts.some(a=>a.taskId===current.id))){entries.push({...base,taskId:current.id,kind:'existing',date:current.date,reason:'An open recall already exists. Keep its current work and schedule; no duplicate will be created.'});continue;}
  const task:Task=current?structuredClone(current):{id:crypto.randomUUID(),track:'dsa',title:p.title,topic:p.personalTopics?.join(', ')||p.platformTags?.join(', ')||p.topic,instructions:'Delayed recall from a blank editor. Reconstruct the approach, explain its invariant, and test a boundary case.'+(item.note?' Your reminder: '+item.note:''),criteria:'Produce a working solution, explain correctness and complexity, and record whether help was used.',minimum:'Explain the invariant and trace one boundary case.',resource:p.url,resourceTitle:p.title,minutes:input.minutes,buffer:0,date:input.start,status:'not_started',logged:0,notes:'',evidence:'',prerequisite:'',scope:'Core',type:'Revision · personal list',sourceRow:0};
  const effort=remaining(task),held=current?allocations.filter(b=>b.taskId===current.id):[],bufferMinutes=Math.ceil(held.filter(b=>b.buffer).reduce((n,b)=>n+b.minutes,0)),workMinutes=Math.ceil(Math.max(effort,held.filter(b=>!b.buffer).reduce((n,b)=>n+b.minutes,0))),minutes=workMinutes+bufferMinutes;if(effort<=0||!Number.isFinite(minutes)){entries.push({...base,taskId:task.id,kind:'unplaced',reason:'This task has no remaining effort. Review its learning status first.'});continue;}
  if(!current&&s.tasks.length+entries.filter(e=>e.kind==='new').length>=2000){entries.push({...base,kind:'unplaced',reason:'The workspace task limit is reached. No task was created.'});continue;}
  const previousAllocations=allocations.slice(),unallocated=current?Math.max(0,effort-(allocated.get(current.id)||0)):0;
  if(current){reserve(current.date,-unallocated,true);for(const b of held)reserve(b.date,-b.minutes,true);for(let i=allocations.length-1;i>=0;i--)if(allocations[i].taskId===current.id)allocations.splice(i,1);}
  const candidate:StudyBlock[]=[];let left=minutes;
  const localUsed=new Map<string,number>(),localWeekly=new Map<string,number>();
  for(let date=input.start;date<=end&&left>0;date=addDays(date,1)){
   let free=Math.min(capacity(s,date)-(used.get(date)||0),quota(date)-(dsaUsed.get(week(date))||0)-(localWeekly.get(week(date))||0));
   if(free<=0)continue;
   for(const slot of blocks(s,date)){
    const start=minute(slot.time),finish=start+slot.minutes,ranges=allocations.filter(b=>b.date===date&&/^\d{2}:\d{2}$/.test(b.time)).map(b=>[Math.max(start,minute(b.time)),Math.min(finish,minute(b.time)+b.minutes)]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);let cursor=start;const gaps:number[][]=[];
    for(const [a,b]of ranges){if(a>cursor)gaps.push([cursor,a]);cursor=Math.max(cursor,b);}if(cursor<finish)gaps.push([cursor,finish]);
    for(const [a,b]of gaps){const n=Math.floor(Math.min(left,free,b-a));if(n<=0)continue;candidate.push({id:crypto.randomUUID(),taskId:task.id,date,time:String(Math.floor(a/60)).padStart(2,'0')+':'+String(a%60).padStart(2,'0'),minutes:n,continuation:candidate.length>0,buffer:false});left-=n;free-=n;localUsed.set(date,(localUsed.get(date)||0)+n);localWeekly.set(week(date),(localWeekly.get(week(date))||0)+n);if(left<=0)break;}if(left<=0)break;
   }
  }
  if(left>0){if(current){reserve(current.date,unallocated,true);for(const b of held)reserve(b.date,b.minutes,true);allocations.splice(0,allocations.length,...previousAllocations);}entries.push({...base,taskId:current?.id||'',kind:'unplaced',reason:'Not enough free capacity in this window after existing work, absences, calendar commitments and the DSA share. Extend the window or adjust availability.'});continue;}
  // Keep previously reserved buffer time, including its distinct block marker.
  let workLeft=workMinutes;
  const placed=candidate.flatMap(b=>{const work=Math.min(workLeft,b.minutes);workLeft-=work;const parts:StudyBlock[]=work?[{...b,minutes:work}]:[];if(b.minutes>work){const at=minute(b.time)+work;parts.push({...b,id:work?crypto.randomUUID():b.id,time:String(Math.floor(at/60)).padStart(2,'0')+':'+String(at%60).padStart(2,'0'),minutes:b.minutes-work,buffer:true,continuation:true});}return parts;});
  for(const [date,n]of localUsed)reserve(date,n,true);allocations.push(...placed);task.date=placed[0].date;
  entries.push({...base,kind:current?'reuse':'new',taskId:task.id,date:task.date,task,reason:current?(held.length?'Reschedule this unstarted recall; keep its ID, notes, criteria, effort and reserved buffer.':'Reuse this unstarted same-problem recall; keep its ID, criteria and effort.'):'Add one new recall; your bookmark stays in its list.'});
  moves.push({taskId:task.id,from:current?.date||'',to:task.date,minutes,reason:current?'Reuse an unallocated recall':'New personal recall'});
 }
 const count=moves.length,unplaced=entries.filter(e=>e.kind==='unplaced').length;
 const proposal:Proposal={id:crypto.randomUUID(),title:'Recall from '+list.name,baseRevision:s.revision,createdAt:new Date().toISOString(),status:'pending',reason:'Plan selected bookmarks without moving other work.',moves,allocations,forecast:`${count} recall${count===1?' fits':'s fit'}; ${entries.filter(e=>e.kind==='existing').length} already open; ${unplaced} cannot be placed. Asia/Kolkata. Existing commitments and your DSA share stay protected.`,revisionPlan:{listId:list.id,listVersion:list.version,itemIds:items.map(i=>i.id),start:input.start,days:input.days,minutes:input.minutes,...(input.reschedule?{reschedule:true}:{}),entries}};
 proposal.planningVersion=revisionPlanningFingerprint(s,entries);return proposal;
}
export function applyRevisionProposal(s:Workspace,p:Proposal,day=today()){
 const plan=p.revisionPlan;if(!plan||p.status!=='pending')throw new RevisionListError('This recall proposal is no longer pending.',409);
 const list=s.revisionLists?.find(l=>l.id===plan.listId);if(!list||list.archivedAt||list.version!==plan.listVersion||p.planningVersion!==revisionPlanningFingerprint(s,plan.entries))throw new RevisionListError('Your list or schedule changed. Adjust this preview to build a fresh plan.',409);
 if(changesArchivedSchedule(s,p)||plan.entries.some(entry=>entry.task?.track==='web'))throw new RevisionListError('This preview would change archived work. Adjust it to build a fresh preview.',409);
 if(plan.start<=day)throw new RevisionListError('This start date has passed. Adjust the preview before accepting.',409);
 const changed=plan.entries.filter(e=>e.kind==='new'||e.kind==='reuse');if(!changed.length)throw new RevisionListError('No new allocations fit. Adjust the window or open the existing recalls.');
 p.before={};p.previousBlocks=structuredClone(s.studyBlocks||[]);
 for(const e of changed){if(!e.task)throw new RevisionListError('Incomplete preview. Generate it again.');if(e.kind==='new')s.tasks.push(structuredClone(e.task));else{const task=s.tasks.find(t=>t.id===e.taskId)!;p.before[task.id]=task.date;task.date=e.date!;}}
 s.studyBlocks=structuredClone(p.allocations||[]);p.status='accepted';p.appliedRevision=s.revision+1;p.appliedPlanningVersion=revisionPlanningFingerprint(s,plan.entries);
}
export function undoRevisionProposal(s:Workspace,p:Proposal){
 const plan=p.revisionPlan;if(!plan||p.status!=='accepted'||!p.before)throw new RevisionListError('Only an accepted recall plan can be undone.',409);
 if(p.appliedPlanningVersion!==revisionPlanningFingerprint(s,plan.entries))throw new RevisionListError('Later work or availability changed. Undo would overwrite it; create a fresh plan instead.',409);
 const created=new Set(plan.entries.filter(e=>e.kind==='new').map(e=>e.taskId));
 s.tasks=s.tasks.filter(t=>!created.has(t.id));for(const [id,date]of Object.entries(p.before)){const task=s.tasks.find(t=>t.id===id);if(task)task.date=date;}
 s.studyBlocks=structuredClone(p.previousBlocks||[]);p.status='undone';
}
export function adjustRevisionProposal(s:Workspace,p:Proposal,input:Pick<RevisionPlanInput,'start'|'days'|'minutes'|'reschedule'>,day=today()){
 if(!p.revisionPlan||p.status!=='pending')throw new RevisionListError('Only a pending recall preview can be adjusted.',409);
 const list=s.revisionLists?.find(l=>l.id===p.revisionPlan!.listId);if(!list)throw new RevisionListError('This list is unavailable.',404);
 const next=createRevisionProposal(s,{...input,reschedule:input.reschedule??p.revisionPlan.reschedule,listId:list.id,expectedVersion:list.version,itemIds:p.revisionPlan.itemIds},day);p.status='rejected';p.context='Replaced by an adjusted recall preview.';s.proposals.push(next);return next;
}
