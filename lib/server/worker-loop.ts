import {z} from 'zod';
import type {WorkerConfiguration} from './worker-config.ts';
import type {SyncOptions} from './synchronization';
const receipt=z.object({nextRun:z.string().datetime(),failures:z.number().int().min(0).max(1000000)}).passthrough();
export type WorkerDependencies={
  discoverOwners?(signal:AbortSignal):Promise<string[]>;
  revision(owner:string):Promise<number|null>;
  read(owner:string):Promise<Record<string,unknown>|null>;
  write(owner:string,key:'worker-status'|'last-sync',value:Record<string,unknown>,token:string):Promise<void>;
  synchronize(owner:string,options:SyncOptions):Promise<{running:boolean}>;
  now?():number;
  log?(event:Record<string,string|number>):void;
};
function status(value:Record<string,unknown>|null) {return value?receipt.parse(value):null;}
export async function workerTick(config:WorkerConfiguration,deps:WorkerDependencies,signal:AbortSignal) {
  const now=deps.now||Date.now;let completed=0,failed=0,waiting=0,missingWorkspace=0,notDue=0,busyOrRescheduled=0,maxLatenessSeconds=0;
  for(const owner of config.owners) {
    if(signal.aborted)break;
    try {
      // Never initialize a workspace from the worker. Public membership comes
      // from verified Auth users; all learning reads still use owner-scoped RLS.
      if(await deps.revision(owner)===null){waiting++;missingWorkspace++;continue;}
      const before=status(await deps.read(owner));
      if(before&&Date.parse(before.nextRun)>now()){waiting++;notDue++;continue;}
      if(before)maxLatenessSeconds=Math.max(maxLatenessSeconds,Math.floor(Math.max(0,now()-Date.parse(before.nextRun))/1000));
      const result=await deps.synchronize(owner,{signal,
        beforeStart:async guard=>{guard.check();const latest=status(await deps.read(owner));return !latest||Date.parse(latest.nextRun)<=now();},
        onDeferred:async(guard,usage)=>{
          guard.check();const previous=status(await deps.read(owner));
          await deps.write(owner,'worker-status',{lastRun:new Date(now()).toISOString(),lastSuccessAt:previous?.lastSuccessAt||(previous?.status==='completed'?previous.lastRun:undefined),
            nextRun:usage.recheckAt,intervalSeconds:config.intervalMs/1000,failures:previous?.failures||0,status:'paused',reason:usage.state==='unavailable'?'usage_unavailable':'database_budget'},guard.token);
        },
        onComplete:async(result,guard)=>{
          guard.check();const at=new Date(now()).toISOString();
          await deps.write(owner,'last-sync',{mode:'sync',lastRun:at,observedRevision:result.revision,activityVersion:result.activityVersion,workspaceCount:1,workspaces:[result],probe:[],source:'worker'},guard.token);
          await deps.write(owner,'worker-status',{lastRun:at,lastSuccessAt:at,nextRun:new Date(now()+config.intervalMs).toISOString(),intervalSeconds:config.intervalMs/1000,failures:0,status:'completed',pending:result.pending},guard.token);
        },
        onFailure:async (guard,failure)=>{
          deps.log?.({event:'worker.failure',at:new Date(now()).toISOString(),stage:failure?.stage||'synchronization',code:failure?.code||'unavailable'});
          guard.check();const previous=status(await deps.read(owner)),failures=Math.min(1000000,(previous?.failures||0)+1);
          const lastSuccessAt=typeof previous?.lastSuccessAt==='string'?previous.lastSuccessAt:previous?.status==='completed'&&typeof previous.lastRun==='string'?previous.lastRun:undefined;
          await deps.write(owner,'worker-status',{lastRun:new Date(now()).toISOString(),lastSuccessAt,nextRun:new Date(now()+Math.min(Math.max(900000,config.intervalMs),config.intervalMs*2**Math.min(failures,10))).toISOString(),intervalSeconds:config.intervalMs/1000,failures,status:'retrying',...(failure?{stage:failure.stage,code:failure.code}:{}),message:'Background processing paused. Saved progress is retained; retry is scheduled.'},guard.token);
        },
      });
      if(result.running){waiting++;busyOrRescheduled++;}else completed++;
    }catch(error) {if(signal.aborted)break;failed++;const code=(error as {code?:unknown})?.code;deps.log?.({event:'worker.unfinished',at:new Date(now()).toISOString(),code:typeof code==='string'&&/^[0-9A-Z]{5}$/.test(code)?code:'unavailable'});}
  }
  const result={completed,failed,waiting};deps.log?.({event:'worker.tick',at:new Date(now()).toISOString(),...result,missingWorkspace,notDue,busyOrRescheduled,maxLatenessSeconds});return result;
}
export async function runWorker(config:WorkerConfiguration,deps:WorkerDependencies,signal:AbortSignal,once=false) {
  do {
    const owners=deps.discoverOwners?await deps.discoverOwners(signal):config.owners;
    const result=await workerTick({...config,owners},deps,signal);if(once||signal.aborted)return result;
    await new Promise<void>(resolve=>{
      const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',done);resolve();};
      const timer=setTimeout(done,config.intervalMs);signal.addEventListener('abort',done,{once:true});if(signal.aborted)done();
    });
  }while(!signal.aborted);
}
