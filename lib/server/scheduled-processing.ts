import {timingSafeEqual} from 'node:crypto';
import {transferPeriod,type DatabaseUsage} from '../domain/database-usage.ts';
import {addScheduledSample,scheduledMonth,scheduledProviderReceipt,scheduledTransferDays,type ScheduledRun,type ScheduledTransferDayInput} from './scheduled-import-receipt.ts';
import {measureScheduledTransfer} from './scheduled-transfer.ts';
import type {SyncGuard} from './sync-runner.ts';
import {workerConfiguration} from './worker-config.ts';
import {workerTick,type WorkerDependencies} from './worker-loop.ts';

const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export function nextDailyProcessing(now:number){
 const next=new Date(now);next.setUTCHours(2,0,0,0);
 if(next.getTime()<=now)next.setUTCDate(next.getUTCDate()+1);
 return next.toISOString();
}
function authorized(request:Request,secret:string|undefined){
 if(!secret||!/^[A-Za-z0-9_-]{43,128}$/.test(secret))return false;
 const actual=Buffer.from(request.headers.get('authorization')||''),expected=Buffer.from('Bearer '+secret);
 return actual.length===expected.length&&timingSafeEqual(actual,expected);
}

export type ScheduledDependencies=WorkerDependencies & {
 importSubmissions?(owner:string,guard:SyncGuard,startedAt:string):Promise<void>;
};

// This is headroom on the app's monthly estimate, not a provider quota reading.
// Only the private daily job can spend it, never browser/extension polling.
function canImport(usage:DatabaseUsage,rawCeiling:string|undefined,now:number){
 if(!rawCeiling||!/^\d{1,10}$/.test(rawCeiling))return false;
 const ceiling=Number(rawCeiling);
 return ceiling<=4_000_000_000 && usage.enabled && usage.state==='paused' && usage.optionalWorkPaused
  && usage.period===transferPeriod(now) && new Date(now).getUTCHours()>=2
  && [usage.estimatedBytes,usage.queries,usage.transactions,usage.pauseBytes].every(n=>Number.isSafeInteger(n)&&n>=0)
  && usage.pauseBytes>0 && usage.estimatedBytes>=usage.pauseBytes && usage.estimatedBytes<=ceiling-1_000_000;
}

/** One private owner, one bounded existing worker pass. Never discover accounts. */
export async function scheduledProcessing(request:Request,env:Record<string,string|undefined>,deps:ScheduledDependencies){
 if(!authorized(request,env.CRON_SECRET))return Response.json({error:'Unauthorized.'},{status:401,headers});
 if(request.method!=='GET')return Response.json({error:'Method not allowed.'},{status:405,headers:{...headers,Allow:'GET'}});
 if(env.ORBIT_SCHEDULED_PROCESSING_ENABLED!=='1')return Response.json({error:'Scheduled processing is disabled.'},{status:503,headers});
 if(new URL(request.url).search)return Response.json({error:'Scheduled processing does not accept parameters.'},{status:400,headers});
 let config:ReturnType<typeof workerConfiguration>;
 try{
  if(env.ORBIT_AUTH_PROVIDER!=='self-hosted'||env.ORBIT_PUBLIC_SIGNUP_ENABLED!=='0')throw new Error('Private account required');
  config=workerConfiguration({...env,ORBIT_WORKER_ENABLED:'1',ORBIT_WORKER_USER_IDS:env.ORBIT_ALLOWED_USER_IDS,ORBIT_WORKER_INTERVAL_SECONDS:'1200'});
  if(config.owners.length!==1)throw new Error('One account required');
 }catch{return Response.json({error:'The private scheduled worker is not configured.'},{status:503,headers});}
 const now=deps.now||Date.now;
 const controller=new AbortController(),deadline=setTimeout(()=>controller.abort(new Error('Scheduled execution limit reached.')),170000);
 const signal=AbortSignal.any([request.signal,controller.signal]);
 try{
  const result=await measureScheduledTransfer(config.owners[0],snapshot=>{
   let latestStatus:Record<string,unknown>|null=null,reservation:Record<string,unknown>|undefined;
   let run:ScheduledRun|undefined,month:ReturnType<typeof scheduledMonth>|undefined;
   let finalStatusWriteFailed=false;
   const writeStatus=async(owner:string,value:Record<string,unknown>,token:string,final:boolean)=>{
    // Keep the nominal daily window even when Vercel starts late in the hour.
    const at=now(),scheduled=nextDailyProcessing(at),saved=value.status==='paused'&&typeof value.nextRun==='string'?value.nextRun:scheduled;
    value={...value,nextRun:Date.parse(saved)>Date.parse(scheduled)?saved:scheduled,
     intervalSeconds:86400,source:'vercel-cron',schedule:'daily',scheduleWindowSeconds:3600};
    let latestDay:ScheduledTransferDayInput|undefined;
    if(run&&month){
     const transfer=snapshot();
     // Failure bookkeeping after a rejected final write leaves finalized samples intact.
     if(final&&!signal.aborted&&value.code!=='timeout'&&!finalStatusWriteFailed){
      latestDay={date:run.startedAt.slice(0,10),mode:run.mode,status:value.status,transfer};
     }
     value={...value,scheduledRun:{...run,transfer,...(final?{finishedAt:new Date(at).toISOString()}:{})},
      scheduledTransferMonth:final&&transfer?addScheduledSample(month,transfer):month};
    }else if(latestStatus){
     const {scheduledRun,scheduledTransferMonth}=latestStatus;
     value={...value,scheduledRun,scheduledTransferMonth};
    }
    try{
     await deps.write(owner,'worker-status',{
      ...value,scheduledTransferDays:scheduledTransferDays(latestStatus?.scheduledTransferDays,run?Date.parse(run.startedAt):at,latestDay),
     },token);
    }catch(error){
     if(final)finalStatusWriteFailed=true;
     throw error;
    }
   };
   return workerTick({...config,intervalMs:86400000},{...deps,
    read:async owner=>{latestStatus=await deps.read(owner);return latestStatus;},
    write:async(owner,key,value,token)=>{
     if(key!=='worker-status'){await deps.write(owner,key,value,token);return;}
     const reserving=value.status==='paused'&&run?.mode==='recent';
     await writeStatus(owner,value,token,!reserving);
     if(reserving)reservation=value;
    },
    synchronize:(owner,options)=>deps.synchronize(owner,{...options,timeoutMs:150000,analysisBatch:3,
     beforeStart:async guard=>{
      const start=now();
      const due=await options.beforeStart?.(guard);
      if(due){
       const previous=latestStatus?.scheduledRun as {mode?:unknown;startedAt?:unknown}|undefined;
       let startedAt=new Date(start).toISOString();
       // Keep the checkpoint identifier unique without changing its UTC date.
       if(previous?.mode==='full'&&previous.startedAt===startedAt){
        startedAt=new Date(start+(startedAt.endsWith('T23:59:59.999Z')?-1:1)).toISOString();
       }
       run={startedAt,mode:'full',providers:{},transfer:null};
       month=scheduledMonth(latestStatus?.scheduledTransferMonth,transferPeriod(start));
      }
      return due??true;
     },
     onDeferred:async(guard,usage)=>{
      const importer=canImport(usage,env.ORBIT_DAILY_IMPORT_CEILING_BYTES,now())?deps.importSubmissions:undefined;
      if(!options.onDeferred||!run)return;
      run.mode=importer?'recent':'blocked';
      // Reserve the daily window and initialize proof before making requests.
      await options.onDeferred(guard,usage);
      guard.check();
      if(importer&&reservation){
       await importer(owner,guard,run.startedAt);
       guard.check();
       await writeStatus(owner,reservation,guard.token,true);
      }
     },
     scheduledProviderCheckpoint:(provider,check)=>run?.mode==='full'&&month?{
      nextRun:run.startedAt,failures:0,
      scheduledRun:{...run,providers:{...run.providers,[provider]:scheduledProviderReceipt(check)},transfer:snapshot()},
      scheduledTransferMonth:month,
      scheduledTransferDays:scheduledTransferDays(latestStatus?.scheduledTransferDays,Date.parse(run.startedAt)),
     }:undefined,
     onProviderObservation:(provider,check)=>{if(run)run.providers[provider]=scheduledProviderReceipt(check);},
    }),
   },signal);
  });
  const failed=signal.aborted||result.failed>0;
  return Response.json({...result,...(signal.aborted?{interrupted:true}:{})},{status:failed?503:200,headers});
 }catch{return Response.json({error:'Scheduled processing did not finish. Saved work is retained.'},{status:503,headers});}
 finally{clearTimeout(deadline);}
}
