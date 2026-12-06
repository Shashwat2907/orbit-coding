import {formatDate} from './date-format.ts';
import type {Workspace,Task,Proposal,Move,StudyBlock} from './types';
import {collegeCapacity,commitments,minute} from './academic.ts';
export const zone='Asia/Kolkata';
export function today(now=new Date()){return formatDate(now,'en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});}
export function addDays(day:string,count:number){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+count);return d.toISOString().slice(0,10);}
export function weekday(day:string){return new Date(day+'T12:00:00Z').getUTCDay();}
export const examWindows=[['2026-10-05','2026-10-16'],['2026-11-09','2026-11-28'],['2026-11-26','2026-12-18']];
export function maintenance(day:string){return examWindows.some(([start,end])=>day>=start&&day<=end);}
export function complete(task:Task){return ['done','independent','assisted'].includes(task.status);}
export function remaining(task:Task){return Math.max(0,task.minutes-task.logged);}
export function ready(task:Task,tasks:Task[]){return !task.prerequisite||tasks.some(t=>t.id===task.prerequisite&&complete(t));}
export const defaultWindows={weekday:[{time:'07:00',minutes:120,label:'Morning'},{time:'21:00',minutes:120,label:'Evening'},{time:'23:00',minutes:60,label:'Evening'}],weekend:[{time:'07:00',minutes:120,label:'Morning'},{time:'09:15',minutes:120,label:'Morning'},{time:'14:00',minutes:120,label:'Afternoon'},{time:'21:00',minutes:120,label:'Evening'}]};
function freeParts(s:Workspace,day:string,slot:{time:string;minutes:number;label:string}){
 const start=minute(slot.time),end=start+slot.minutes,weekend=[0,6].includes(weekday(day));const data=s.connections.find(c=>c.id==='icloud'&&c.status==='synced')?.data as {busy?:{start:string;end:string}[]}|undefined;const origin=Date.parse(day+'T00:00:00+05:30');
 const ranges=[...commitments(day).map(c=>[minute(c.start),minute(c.end)]),[18*60,21*60],...(!weekend&&commitments(day).length?[[9*60,10*60],[17*60,18*60]]:[]),...(data?.busy||[]).map(b=>[(Date.parse(b.start)-origin)/60000,(Date.parse(b.end)-origin)/60000])].map(([a,b])=>[Math.max(start,a),Math.min(end,b)]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);
 const free:{time:string;minutes:number;label:string}[]=[];let cursor=start;const append=(a:number,b:number)=>{for(let at=a;at<b;at+=120){const minutes=Math.min(120,b-at);if(minutes>=1)free.push({time:String(Math.floor(at/60)).padStart(2,'0')+':'+String(Math.floor(at%60)).padStart(2,'0'),minutes,label:slot.label});}};for(const [a,b]of ranges){if(a>cursor)append(cursor,a);cursor=Math.max(cursor,b);}if(cursor<end)append(cursor,end);return free;
}
function rawSlots(s:Workspace,day:string){const weekend=[0,6].includes(weekday(day)),requested=s.settings.availability?.[day]?.collegeMinutes??s.settings.collegeMinutes;let college=Math.min(requested,collegeCapacity(day));const base=s.settings.windows?.[weekend?'weekend':'weekday']||defaultWindows[weekend?'weekend':'weekday'];const slots=base.flatMap(slot=>freeParts(s,day,slot));if(!weekend&&college){for(const slot of freeParts(s,day,{time:'10:00',minutes:420,label:'Between classes'})){const minutes=Math.min(college,slot.minutes);if(minutes){slots.push({...slot,minutes});college-=minutes;}if(!college)break;}}
 // Custom college-time windows and the conservative allowance must not double-book each other.
 const unique=slots.sort((a,b)=>a.time.localeCompare(b.time));let previousEnd=0;return unique.flatMap(slot=>{const start=minute(slot.time),end=start+slot.minutes,from=Math.max(start,previousEnd);previousEnd=Math.max(previousEnd,end);return end>from?[{...slot,time:String(Math.floor(from/60)).padStart(2,'0')+':'+String(from%60).padStart(2,'0'),minutes:end-from}]:[];});}
export function capacity(s:Workspace,day:string){if(s.settings.absences.includes(day))return 0;const weekend=[0,6].includes(weekday(day)),available=rawSlots(s,day).reduce((n,slot)=>n+slot.minutes,0);const normal=Math.min(weekend?s.settings.weekendMinutes:s.settings.weekdayMinutes,weekend?s.settings.weekendMax:s.settings.weekdayMax);return Math.max(0,Math.min(maintenance(day)?s.settings.maintenanceMinutes:Math.min(weekend?s.settings.weekendMax:s.settings.weekdayMax,s.settings.availability?.[day]?.availableMinutes??normal),available)-(s.settings.availability?.[day]?.homeworkMinutes??s.settings.homeworkMinutes));}
export function blocks(s:Workspace,day:string){let left=capacity(s,day);return rawSlots(s,day).map(slot=>{const minutes=Math.min(slot.minutes,left);left-=minutes;return {...slot,minutes};}).filter(b=>b.minutes>0);}
export function planningFingerprint(s:Workspace){const {theme,robotMotion,coachingStyle,aiConsent,reminders,startReminder,endReminder,reviewReminder,...settings}=s.settings;const value=JSON.stringify({tasks:s.tasks.filter(t=>!t.savedResource).map(t=>[t.id,t.date,t.status,t.logged,t.minutes,t.prerequisite,t.scope,t.buffer,t.completedSteps||[]]),blocks:s.studyBlocks||[],settings,busy:(s.connections.find(c=>c.id==='icloud'&&c.status==='synced')?.data as {busy?:unknown})?.busy||[]});let a=2166136261,b=5381;for(let i=0;i<value.length;i++){a=Math.imul(a^value.charCodeAt(i),16777619);b=Math.imul(b,33)^value.charCodeAt(i);}return value.length+':'+(a>>>0).toString(16)+':'+(b>>>0).toString(16);}
export function planningCandidate(t:Task){return t.track==='dsa'&&!t.savedResource&&!complete(t)&&t.scope!=='Optional'&&remaining(t)>0;}
export function unallocatedDevelopment(s:Pick<Workspace,'tasks'|'studyBlocks'>){
 const allocated=new Map<string,number>();
 for(const b of s.studyBlocks||[])allocated.set(b.taskId,(allocated.get(b.taskId)||0)+b.minutes);
 return s.tasks.filter(t=>t.track==='web'&&!t.savedResource&&!complete(t))
  .map(t=>({date:t.date,minutes:Math.max(0,remaining(t)-(allocated.get(t.id)||0))}));
}
export function dsaCapacity(s:Workspace,day:string){
 const archived=new Set(s.tasks.filter(t=>t.track==='web').map(t=>t.id));
 const timed=(s.studyBlocks||[]).filter(b=>b.date===day&&archived.has(b.taskId)).reduce((sum,b)=>sum+b.minutes,0);
 const dated=unallocatedDevelopment(s).filter(held=>held.date===day).reduce((sum,held)=>sum+held.minutes,0);
 return Math.max(0,capacity(s,day)-timed-dated);
}
export function changesArchivedSchedule(s:Pick<Workspace,'tasks'|'studyBlocks'>,p:Proposal){
 const dev=new Set(s.tasks.filter(t=>t.track==='web').map(t=>t.id));
 if(p.moves.some(move=>dev.has(move.taskId)))return true;
 if(!p.allocations)return false;
 const archived=(blocks:StudyBlock[])=>blocks.filter(b=>dev.has(b.taskId)).sort((a,b)=>a.id.localeCompare(b.id))
  .map(b=>[b.id,b.taskId,b.date,b.time,b.minutes,b.continuation,b.buffer]);
 return JSON.stringify(archived(p.allocations))!==JSON.stringify(archived(s.studyBlocks||[]));
}
export function createProposal(s:Workspace,from:string,reason:string,initial=false):Proposal{
 if(initial&&s.setupAcknowledged)throw new Error('Your study schedule is already initialized. Recover unfinished work instead.');
 const core=s.tasks.filter(planningCandidate),affected=new Set(core.filter(t=>initial||t.date<=from).map(t=>t.id));
 // Include descendants in the same proposal, then allocate them rather than merely changing their dates.
 if(!initial){let changed=true;while(changed){changed=false;for(const t of core)if(t.prerequisite&&affected.has(t.prerequisite)&&!affected.has(t.id)){affected.add(t.id);changed=true;}}}
 const candidates=core.filter(t=>affected.has(t.id)),allocations:StudyBlock[]=(s.studyBlocks||[]).filter(b=>!affected.has(b.taskId)),used=new Map<string,number>(),dsaUsage=new Map<string,number>(),finish=new Map(s.tasks.filter(t=>!affected.has(t.id)).map(t=>[t.id,t.date]));
 const week=(d:string)=>addDays(d,-((weekday(d)+6)%7));
 function account(b:StudyBlock){used.set(b.date,(used.get(b.date)||0)+b.minutes);if(s.tasks.some(t=>t.id===b.taskId&&t.track==='dsa')){const w=week(b.date);dsaUsage.set(w,(dsaUsage.get(w)||0)+b.minutes);}}
 for(const b of allocations){account(b);if(!finish.get(b.taskId)||b.date>finish.get(b.taskId)!)finish.set(b.taskId,b.date);}
 for(const held of unallocatedDevelopment(s))used.set(held.date,(used.get(held.date)||0)+held.minutes);
 if(!s.studyBlocks?.length&&!initial)for(const t of core.filter(t=>!affected.has(t.id))){const b={id:crypto.randomUUID(),taskId:t.id,date:t.date,time:'Existing',minutes:remaining(t),continuation:false,buffer:false};allocations.push(b);account(b);}
 const start=initial?s.settings.startDate:addDays(from,1),moves:Move[]=[],todo=[...candidates],scheduledIds=new Set(finish.keys());let guard=0;
 while(todo.length){if(guard++>s.tasks.length+1)throw new Error('The prerequisite graph contains a cycle. Review dependencies first.');const eligible=todo.filter(t=>!t.prerequisite||scheduledIds.has(t.prerequisite));if(!eligible.length)throw new Error('A prerequisite is missing or cyclic. No dates were changed.');
  const t=eligible.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))[0];todo.splice(todo.indexOf(t),1);let effort=remaining(t),first='',last='',continuation=false;const minimum=t.prerequisite&&finish.get(t.prerequisite)!>=start?addDays(finish.get(t.prerequisite)!,1):start;
  // Search buffer slots first for recovery, then extend the schedule without overbooking core work.
  for(const bufferOnly of initial?[false]:[true,false]){let day=minimum;for(let days=0;effort>0&&days<(bufferOnly?14:1460);days++,day=addDays(day,1)){
   const cap=capacity(s,day),occupied=used.get(day)||0;if(cap<=occupied)continue;
   const buffer=s.tasks.filter(x=>x.date===day&&x.track==='dsa'&&!x.savedResource).reduce((n,x)=>n+x.buffer,0);if(bufferOnly&&buffer===0)continue;
   const dsaUsed=dsaUsage.get(week(day))||0;let weeklyCapacity=0;for(let i=0;i<7;i++)weeklyCapacity+=capacity(s,addDays(week(day),i));const quota=weeklyCapacity*s.settings.dsaRatio;let free=Math.min(cap-occupied,Math.max(0,quota-dsaUsed));if(bufferOnly)free=Math.min(free,buffer-allocations.filter(b=>b.date===day&&b.buffer).reduce((n,b)=>n+b.minutes,0));
   for(const slot of blocks(s,day)){
    const slotStart=minute(slot.time),slotEnd=slotStart+slot.minutes,ranges=allocations.filter(b=>b.date===day&&/^\d{2}:\d{2}$/.test(b.time)).map(b=>[Math.max(slotStart,minute(b.time)),Math.min(slotEnd,minute(b.time)+b.minutes)]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);let cursor=slotStart;const open:number[][]=[];for(const [a,b]of ranges){if(a>cursor)open.push([cursor,a]);cursor=Math.max(cursor,b);}if(cursor<slotEnd)open.push([cursor,slotEnd]);
    for(const [a,b]of open){const minutes=Math.floor(Math.min(effort,free,b-a,120));if(minutes<1)continue;const block={id:crypto.randomUUID(),taskId:t.id,date:day,time:String(Math.floor(a/60)).padStart(2,'0')+':'+String(a%60).padStart(2,'0'),minutes,continuation,buffer:bufferOnly};allocations.push(block);account(block);effort-=minutes;free-=minutes;first=!first||day<first?day:first;last=day>last?day:last;continuation=true;if(!effort)break;}if(!effort)break;
   }
  }if(!effort)break;}
  if(effort>0)throw new Error('No feasible schedule within four years. Review capacity before accepting dates.');allocations.filter(b=>b.taskId===t.id).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)).forEach((b,i)=>{b.continuation=i>0;});finish.set(t.id,last);scheduledIds.add(t.id);if(t.date!==first)moves.push({taskId:t.id,from:t.date,to:first,minutes:remaining(t),reason:initial?'Capacity, weekly balance, and prerequisite order':allocations.some(b=>b.taskId===t.id&&b.buffer)?'Reserved buffer, with continuation blocks':'Schedule extension; original slots remain protected'});
 }
 const latest=allocations.reduce((end,b)=>b.date>end?b.date:end,start),bufferMinutes=allocations.filter(b=>affected.has(b.taskId)&&b.buffer).reduce((n,b)=>n+b.minutes,0);
 return {id:crypto.randomUUID(),planKind:initial?'initial':'recovery',title:initial?'Your starting schedule':'Recover unfinished work',baseRevision:s.revision,planningVersion:planningFingerprint(s),createdAt:new Date().toISOString(),status:'pending',moves,allocations,reason,forecast:`Final continuation: ${latest}. ${bufferMinutes} minutes of reserved buffers used. The preview uses your existing DSA capacity and protects reserved time.`};
}
export function applyProposal(s:Workspace,p:Proposal){if(p.status!=='pending')throw new Error('This proposal is no longer pending.');if(changesArchivedSchedule(s,p))throw new Error('This preview would change archived work. Generate a fresh preview before accepting.');if(p.planningVersion? p.planningVersion!==planningFingerprint(s):p.baseRevision!==s.revision)throw new Error('Your progress changed. Generate a fresh proposal before accepting.');p.before={};if(p.capacityOverrides){p.previousAvailability=structuredClone(s.settings.availability||{});s.settings.availability={...s.settings.availability,...p.capacityOverrides};}if(p.requestedStart){p.previousStart=s.settings.startDate;s.settings.startDate=p.requestedStart;}p.previousBlocks=s.studyBlocks||[];for(const move of p.moves){const task=s.tasks.find(t=>t.id===move.taskId);if(task&&!complete(task)){p.before[task.id]=task.date;task.date=move.to;}}s.studyBlocks=p.allocations||s.studyBlocks;p.status='accepted';p.appliedRevision=s.revision+1;p.appliedPlanningVersion=planningFingerprint(s);}
export function undoProposal(s:Workspace,p:Proposal){if(p.status!=='accepted'||!p.before)throw new Error('Only an accepted proposal can be undone.');if(p.appliedPlanningVersion?p.appliedPlanningVersion!==planningFingerprint(s):p.appliedRevision!==s.revision)throw new Error('Later progress changed. Review a new recovery proposal instead of overwriting it.');for(const [id,date]of Object.entries(p.before)){const task=s.tasks.find(t=>t.id===id);if(task&&complete(task))throw new Error('Completed work is protected.');if(task)task.date=date;}s.studyBlocks=p.previousBlocks||[];if(p.capacityOverrides)s.settings.availability=p.previousAvailability||{};if(p.previousStart)s.settings.startDate=p.previousStart;p.status='undone';}

export function initialScheduleProposal(p:Proposal){return p.planKind?p.planKind==='initial':p.title==='Your combined starting schedule';}

export function reviseProposal(s:Workspace,p:Proposal,value:{start:string;weekdayMinutes:number;weekendMinutes:number;reason:string}){if(p.status!=='pending')throw new Error('Only a pending proposal can be revised.');const initial=initialScheduleProposal(p),working=structuredClone(s),overrides:NonNullable<Workspace['settings']['availability']>={};for(let i=0;i<7;i++){const day=addDays(value.start,i),old=s.settings.availability?.[day],weekend=[0,6].includes(weekday(day));overrides[day]={collegeMinutes:old?.collegeMinutes??s.settings.collegeMinutes,homeworkMinutes:old?.homeworkMinutes??s.settings.homeworkMinutes,availableMinutes:weekend?value.weekendMinutes:value.weekdayMinutes};}working.settings.availability={...working.settings.availability,...overrides};if(initial)working.settings.startDate=value.start;const next=createProposal(working,addDays(value.start,-1),value.reason,initial);next.planningVersion=planningFingerprint(s);next.capacityOverrides=overrides;if(initial)next.requestedStart=value.start;next.forecast+=' First seven return days use your proposed workload targets; no capacity preferences have changed yet.';p.status='rejected';p.context=value.reason;s.proposals.push(next);return next;}
