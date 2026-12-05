import {z} from 'zod';

export type ProcessingRecords = {
  supported:boolean; checkedAt:string; worker:Record<string,unknown>|null; leaseExpiresAt:string|null;
  jobs:{kind:string;status:string;nextAt:string|null;attempts:number;count:number}[];
};
export type ProcessingQueue = {kind:string;label:string;total:number;ready:number;scheduled:number;inProgress:number;needsSetup:number;attention:number;nextAt?:string};
export type ProcessingStatus = {
  supported:boolean; checkedAt:string; state:'not_observed'|'recent'|'late'|'retrying'|'syncing'|'paused';
  title:string; message:string; lastRun?:string; lastSuccessAt?:string; nextRun?:string; failures:number;
  leaseExpiresAt?:string; graceSeconds:number; schedule?:'daily'; queue:ProcessingQueue[]; pending:number;
};
const timestamp = z.string().datetime({offset:true});
function time(value:unknown) { return timestamp.safeParse(value).success ? String(value) : undefined; }
const names:Record<string,string> = {analysis:'Editorials and insights',coaching:'Orby replies',profile:'Profile updates',other:'Other updates'};

// Only return allowlisted operational metadata. Job payloads, errors, lease
// tokens, credentials and model context never belong in a status response.
export function processingStatus(records:ProcessingRecords):ProcessingStatus {
  const now=Date.parse(records.checkedAt), saved=records.worker;
  const lastRun=time(saved?.lastRun), nextRun=time(saved?.nextRun);
  const lastSuccessAt=time(saved?.lastSuccessAt)||(saved?.status==='completed'?lastRun:undefined);
  const failures=typeof saved?.failures==='number'&&Number.isSafeInteger(saved.failures)&&saved.failures>=0?saved.failures:0;
  const interval=typeof saved?.intervalSeconds==='number'&&saved.intervalSeconds>=15&&saved.intervalSeconds<=3600?saved.intervalSeconds:60;
  const daily=saved?.source==='vercel-cron'&&saved.schedule==='daily'&&saved.intervalSeconds===86400&&saved.scheduleWindowSeconds===3600;
  const graceSeconds=daily?3600:Math.max(180,interval*3), expiry=time(records.leaseExpiresAt);
  const leaseExpiresAt=expiry&&Date.parse(expiry)>now?expiry:undefined;
  const known=Boolean(lastRun&&nextRun&&Date.parse(lastRun)<=now+60000&&Date.parse(nextRun)>=Date.parse(lastRun)&&['completed','retrying','paused'].includes(String(saved?.status)));
  const state=!records.supported?'not_observed':leaseExpiresAt?'syncing':!known?'not_observed':now-Date.parse(nextRun!)>graceSeconds*1000?'late':saved?.status==='paused'?'paused':saved?.status==='retrying'?'retrying':'recent';
  const copy={
    not_observed:['No background run recorded','A saved worker run is not available. This does not establish whether a worker is configured or running.'],
    syncing:['Sync in progress','A sync reservation is active. It may belong to the background worker, Orbit or your extension; completion is not yet confirmed.'],
    late:['Background check is late',daily?'The daily hosted check is overdue. Pending work is retained. Check the hosted scheduler and its last run.':'The saved schedule is overdue. Pending work is retained. Check that the configured background worker is running.'],
    retrying:['Background retry scheduled','The last worker pass failed. Saved progress is retained; the worker will retry after the recorded time if it is running.'],
    paused:['Optional processing is paused','Database usage is near the app budget or cannot be checked. Saved work and queued jobs are retained. Interactive use and capture delivery remain available.'],
    recent:['Background pass completed recently','The worker saved a completed pass. Individual updates can still be waiting for setup, quota or their next retry.'],
  }[state];
  const groups=new Map<string,ProcessingQueue>();
  for(const job of records.jobs) {
    if(job.kind==='sheets')continue;
    if(job.status==='done'||!Number.isSafeInteger(job.count)||job.count<1)continue;
    const kind=Object.hasOwn(names,job.kind)?job.kind:'other';
    const group=groups.get(kind)||{kind,label:names[kind],total:0,ready:0,scheduled:0,inProgress:0,needsSetup:0,attention:0};
    group.total+=job.count;
    const at=time(job.nextAt), validAttempts=Number.isSafeInteger(job.attempts)&&job.attempts>=0;
    if(job.status==='needs_setup')group.needsSetup+=job.count;
    else if(!validAttempts||job.attempts>=5||job.status==='conflict'||!at)group.attention+=job.count;
    else if(job.status==='running'&&Date.parse(at)>now)group.inProgress+=job.count;
    else if(!['running','pending','failed'].includes(job.status))group.attention+=job.count;
    else if(Date.parse(at)<=now)group.ready+=job.count;
    else {
      group.scheduled+=job.count;
      if(!group.nextAt||Date.parse(at)<Date.parse(group.nextAt))group.nextAt=at;
    }
    groups.set(kind,group);
  }
  const queue=Object.keys(names).flatMap(kind=>groups.has(kind)?[groups.get(kind)!]:[]);
  return {supported:records.supported,checkedAt:records.checkedAt,state,title:copy[0],message:copy[1],
    ...(known?{lastRun,lastSuccessAt,nextRun}:{}),failures,leaseExpiresAt,graceSeconds,...(daily?{schedule:'daily' as const}:{}),queue,pending:queue.reduce((sum,group)=>sum+group.total,0)};
}
