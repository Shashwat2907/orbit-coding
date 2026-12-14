import {refreshWorkspaceMetadata} from './problem-metadata';
import {registerObservedProblem} from '../domain/problem-history';
import {learningAttempt} from '../domain/learning-evidence';
import {queueEditorialRepair} from '../domain/editorial-quality';
import {load,readRevision,save,Conflict} from './store';
import {acquireLease as acquireSyncLease,renewLease,releaseLease as releaseSyncLease,databaseTransferStatus,syncPreflight,recordSyncCheckpoint} from '@/lib/server/storage-services';
import type {DatabaseUsage} from '../domain/database-usage';
import type {CodingPlatform} from '../domain/profile';
export {acquireSyncLease,releaseSyncLease};
import {expireReplay,settleAttemptTiming} from './editor-evidence';
import {reconcile} from '../domain/reconcile';
import {refreshProvider} from './providers';
import {refreshCalendar} from './calendar';
import {runAnalysis} from './analysis-jobs';
import {providerRefreshDue,providerRefreshInterval} from './postgres-sync-preflight';
import {sendNotifications} from './notifications';
import {today,weekday,createProposal,planningFingerprint,planningCandidate,changesArchivedSchedule} from '../domain/planning';
import {coachingJobInContext,contextChangedMessage} from '../domain/conversation-context';
import type {Workspace,Job,SubmissionCheck} from '../domain/types';
import {usingSyncLease,withSyncDeadline,SyncPassTimeout,type SyncGuard} from './sync-runner';
import {DeferredAiError,sameAiJob} from '../domain/ai-queue';
import {aiAvailable} from '../domain/ai-budget.mjs';
import type {ScheduledCheckpoint} from './scheduled-import-receipt';
export async function persistObservation(owner:string,base:Workspace,observed:Workspace,action:string,leaseToken?:string,validate?:(current:Workspace)=>void,checkpoint?:ScheduledCheckpoint) {
 for(let retry=0;retry<3;retry++) {
  const current=await readRevision(owner)===base.revision?structuredClone(base):await load(owner);
  validate?.(current);const next=reconcile(base,observed,current);
  try{return await save(owner,next,current.revision,action,leaseToken,checkpoint);}catch(error){if(!(error instanceof Conflict))throw error;}
 }
 throw new Conflict('Progress is safe. Sync could not settle during simultaneous changes; it will retry.');
}
export function validateProviderObservation(base:Workspace,current:Workspace,provider:'leetcode'|'codeforces'){
 if(current.identity?.handles[provider]?.toLowerCase()!==base.identity?.handles[provider]?.toLowerCase()||
    !sameObservationFields(base._credentials,current._credentials)){
  throw new Conflict('The connected source changed during refresh. Refresh the current account to check again.');
 }
 const previous=base.connections.find(c=>c.id===provider)?.submissionCheck;
 const latest=current.connections.find(c=>c.id===provider)?.submissionCheck;
 if(!sameObservationFields(previous,latest)){
  throw new Conflict('Another submission check finished during refresh. The saved result is available on Profile.');
 }
}
function sameObservationFields(before:Record<string,unknown>|undefined,current:Record<string,unknown>|undefined){
 return Object.is(before,current)||!!before&&!!current&&Object.keys(before).length===Object.keys(current).length&&Object.entries(before).every(([key,value])=>current[key]===value);
}
class CoachingContextConflict extends Conflict {}
export type SyncResult={revision?:number;activityVersion?:string;running:false;changed:boolean;pending:number;connections:{id:string;status:string;lastSync?:string;nextSync?:string}[]};
export type SyncFailure={stage:string;code:string};
export function syncFailureCode(error:unknown){const code=(error as {code?:unknown})?.code;return error instanceof SyncPassTimeout?'timeout':typeof code==='string'&&/^[0-9A-Z]{5}$/.test(code)?code:error instanceof Conflict?'conflict':error instanceof DeferredAiError?'deferred':'unavailable';}
export type SyncOptions={skipIdle?:boolean;source?:'browser'|'device';analysisBatch?:number;signal?:AbortSignal;timeoutMs?:number;beforeStart?:(guard:SyncGuard)=>Promise<boolean>;onDeferred?:(guard:SyncGuard,usage:DatabaseUsage)=>Promise<void>;scheduledProviderCheckpoint?:(provider:CodingPlatform,check:SubmissionCheck)=>ScheduledCheckpoint|undefined;onProviderObservation?:(provider:CodingPlatform,check:SubmissionCheck)=>void;onComplete?:(result:SyncResult,guard:SyncGuard)=>Promise<void>;onFailure?:(guard:SyncGuard,failure?:SyncFailure)=>Promise<void>};
const leases={acquire:acquireSyncLease,renew:renewLease,release:releaseSyncLease};
export async function synchronize(owner:string,options:SyncOptions={}) {
 return usingSyncLease(leases,owner,async lease=>{
  let stage='load';
  try {
   const result=await withSyncDeadline(lease,async guard=>{
   const started=performance.now(),timeoutMs=options.timeoutMs??180000;
   if(options.beforeStart&&!await options.beforeStart(guard))return {running:true as const};
   stage='database budget';const usage=await databaseTransferStatus(owner);guard.check();
   if(usage.optionalWorkPaused){
    // Retention is privacy/storage maintenance, not optional analysis. Its
    // existing bounded cleanup must still run without loading workspace history.
    stage='replay retention';await expireReplay(owner);guard.check();
    stage='deferred processing';await options.onDeferred?.(guard,usage);return {running:true as const,deferred:'database_budget',recheckAt:usage.recheckAt};
   }
   // An unchanged extension poll leaves provider-only refreshes to the visible browser and daily fallback.
   const includeProviderDue=!(options.skipIdle&&options.source==='device');
   const preflight=typeof syncPreflight==='function'?await syncPreflight(owner,{includeProviderDue}):null;guard.check();
   if(options.skipIdle&&preflight&&!preflight.shouldRun)return {running:true as const,skipped:'idle' as const};
   let base=await load(owner),s=structuredClone(base),changed=false;
   const checkpoint=async(action:string,validate?:(current:Workspace)=>void,scheduled?:ScheduledCheckpoint)=>{
    stage=action;guard.check();
    if(JSON.stringify(base)!==JSON.stringify(s)) {s=await persistObservation(owner,base,s,action,guard.token,current=>{guard.check();validate?.(current);},scheduled);changed=true;}
    else if(await readRevision(owner)!==base.revision)s=await load(owner);
    base=structuredClone(s);guard.check();
   };
   for(const provider of ['leetcode','codeforces'] as const) {
    guard.check();const c=s.connections.find(c=>c.id===provider)!,now=Date.now();
    if(!s.identity?.handles[provider]||!providerRefreshDue(c,provider,now))continue;
    const interval=providerRefreshInterval();
    const before=c.submissionCheck;
    stage='refresh '+provider;await refreshProvider(s,owner,provider,guard.signal);guard.check();
    c.syncFailures=c.status==='error'?(c.syncFailures||0)+1:0;
    c.nextSync=new Date(Date.now()+(c.status==='error'?Math.min(6*3600000,interval*2**Math.min(c.syncFailures,5)):interval)).toISOString();
    const check=c.submissionCheck!==before?c.submissionCheck:undefined;
    const scheduled=check&&options.scheduledProviderCheckpoint?.(provider,check);
    await checkpoint('Automatic '+provider+' synchronization',current=>validateProviderObservation(base,current,provider),scheduled);
    if(check)options.onProviderObservation?.(provider,check);
   }
   if(s.settings.calendars.length) {
    const c=s.connections.find(c=>c.id==='icloud')!;
    if(!c.lastSync||Date.now()-Date.parse(c.lastSync)>30*60000){guard.check();await refreshCalendar(s,guard.signal);await checkpoint('Automatic availability refresh');}
   }
   const currentDay=today();
   if(s.setupAcknowledged&&currentDay>=s.settings.startDate&&s.tasks.some(t=>t.date<currentDay&&planningCandidate(t))&&!s.proposals.some(p=>p.status==='pending'&&!p.revisionPlan&&!changesArchivedSchedule(s,p)&&p.planningVersion===planningFingerprint(s))) {
    for(const old of s.proposals.filter(p=>p.status==='pending'&&!p.revisionPlan)){old.status='rejected';old.context='Superseded after progress or capacity changed; the latest proposal uses current evidence.';}
    s.proposals.push(createProposal(s,currentDay,'Unfinished work detected automatically. Review suitable buffers and continuation blocks before dates change.'));
   }
   for(const a of s.attempts.filter(learningAttempt))registerObservedProblem(s,a);
   stage='problem metadata';await refreshWorkspaceMetadata(s,guard.signal);guard.check();
   stage='attempt timing';guard.check();await settleAttemptTiming(s,owner);guard.check();stage='replay retention';await expireReplay(owner);
   for(const a of s.attempts){if(a.review?.comparedTo&&s.attempts.some(b=>b.id===a.review!.comparedTo&&!learningAttempt(b)))delete a.review;}
   for(const a of s.attempts)queueEditorialRepair(s,a);
   await checkpoint('Queue automatic learning work');
   const analysisBatch=Math.min(3,options.analysisBatch??1);
   for(let index=0;index<analysisBatch;index++){
    // A follow-up job needs room for source, the model request and commit.
    if(index>0&&timeoutMs-(performance.now()-started)<60_000)break;
    if(index>0&&(await databaseTransferStatus(owner)).optionalWorkPaused)break;
    let coaching:Job|undefined,reserved=false;
    function validateCoaching(current:Workspace,job:Job){
     if(!coachingJobInContext(current,job))throw new CoachingContextConflict(contextChangedMessage);
     const latest=current.jobs.find(j=>j.id===job.id);
     if(!latest||!sameAiJob(base.jobs.find(j=>j.id===job.id),latest))throw new CoachingContextConflict('This coaching request changed while processing.');
     const claim=current.activeCoachRequest;
     if(reserved&&(claim?.id!==job.id||claim.expiresAt!==base.activeCoachRequest?.expiresAt||Date.parse(claim.expiresAt)<=Date.now()))
      throw new CoachingContextConflict('This coaching reservation expired or was resumed elsewhere.');
    }
    stage='analysis';const more=await runAnalysis(s,owner,undefined,{signal:guard.signal,onCoaching:job=>{coaching=job;},checkpoint:async(kind,job)=>{
     guard.check();
     await persistObservation(owner,base,s,'Reserve background '+kind,guard.token,current=>{
      guard.check();
      if(kind==='coaching')validateCoaching(current,job);
      if(current.activeCoachRequest&&Date.parse(current.activeCoachRequest.expiresAt)>Date.now())throw new DeferredAiError('Interactive coaching is active. Background work will retry.','quota');
      if(!aiAvailable(current.aiUsage,kind,today()))throw new DeferredAiError('Daily '+kind+' allowance is used. Background work will resume tomorrow.','budget');
      if(!current.settings.aiConsent||JSON.stringify(current._credentials)!==JSON.stringify(base._credentials))throw new DeferredAiError('Coaching settings changed. Reconnect or enable coaching before retrying.','setup');
      const original=base.jobs.find(j=>j.id===job.id),latest=current.jobs.find(j=>j.id===job.id);
      if(!latest||!sameAiJob(original,latest))throw new DeferredAiError('This request changed while preparing it. Background work will retry.','quota');
     });
     // Keep in-flight object references intact. The final three-way merge keeps
     // concurrent user edits and charges this already-persisted reservation once.
     base=structuredClone(s);reserved=kind==='coaching';changed=true;guard.check();
    }});
    try{await checkpoint('Save automatic coaching or editorial result',coaching?current=>validateCoaching(current,coaching!):undefined);}
    catch(error){
     if(!(error instanceof CoachingContextConflict))throw error;
     s=await load(owner);base=structuredClone(s);
    }
    if(!more)break;
   }
   guard.check();await processReminders(s,guard.signal);await checkpoint('Automatic reminders');
   const result:SyncResult={revision:s.revision,...(preflight?{activityVersion:preflight.activityVersion}:{}),running:false,changed,pending:s.jobs.filter(j=>j.status!=='done').length,connections:s.connections.map(c=>({id:c.id,status:c.status,lastSync:c.lastSync,nextSync:c.nextSync}))};
   return result;
   },options.timeoutMs);
   // Receipt bookkeeping runs only after the bounded work wins the race. A late
   // discarded continuation cannot publish a successful receipt over its retry.
   if(!result.running){stage='worker receipt';lease.check();await options.onComplete?.(result,lease);if(options.skipIdle&&result.activityVersion!==undefined&&!options.onComplete&&typeof recordSyncCheckpoint==='function')await recordSyncCheckpoint(owner,{mode:'sync',source:options.source??'device',lastRun:new Date().toISOString(),observedRevision:result.revision,activityVersion:result.activityVersion},lease.token);lease.check();}
   return result;
  }catch(error){if(!lease.signal.aborted)await options.onFailure?.(lease,{stage,code:syncFailureCode(error)});throw error;}
 },{signal:options.signal});
}
async function processReminders(s:Workspace,signal?:AbortSignal){if(s.settings.reminders&&s.notifications.length){const local=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date()),[h,m]=local.split(':').map(Number);const reminders=[{time:s.settings.startReminder,title:'A clear start',body:'Review today’s capacity and choose your next ready task.'},{time:s.settings.endReminder,title:'Close the learning loop',body:'Save your reflection and review unfinished work.'},...(weekday(today())===0?[{time:s.settings.reviewReminder,title:'Your Sunday review',body:'Review this week’s evidence and choose a useful next step.'}]:[])];for(const reminder of reminders){signal?.throwIfAborted();const [rh,rm]=reminder.time.split(':').map(Number),delta=h*60+m-rh*60-rm,tag=today()+':'+reminder.time;if(delta>=0&&delta<30&&!s.audit.some(a=>a.action==='Reminder '+tag)){const delivered=await sendNotifications(s,{...reminder,tag,url:reminder.title.includes('Sunday')?'/?view=review':'/'},signal);if(delivered)s.audit.push({id:crypto.randomUUID(),at:new Date().toISOString(),action:'Reminder '+tag});}}}}
export async function synchronizeReminders(owner:string) {
 return usingSyncLease(leases,owner,async guard=>{
  return withSyncDeadline(guard,async work=>{const usage=await databaseTransferStatus(owner);work.check();if(usage.optionalWorkPaused)return {running:true as const,deferred:'database_budget',recheckAt:usage.recheckAt};const base=await load(owner),s=structuredClone(base);await processReminders(s,work.signal);work.check();
  const changed=JSON.stringify(base)!==JSON.stringify(s);
  if(changed)await persistObservation(owner,base,s,'Scheduled reminders',guard.token,()=>work.check());
  return {running:false,changed,devices:s.notifications.length};});
 });
}
