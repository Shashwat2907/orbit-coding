import {SyncLeaseLost} from './sync-fence.ts';
export type LeaseServices={acquire(owner:string):Promise<string|null>;renew(owner:string,token:string):Promise<boolean>;release(owner:string,token:string):Promise<void>};
export type SyncGuard={token:string;signal:AbortSignal;check():void};
export class SyncPassTimeout extends Error {constructor(){super('This sync pass reached its time limit. Saved progress is retained; pending work can resume in another pass.');}}

// A work deadline is separate from lease ownership: after work is cancelled the
// holder may still save a fenced failure receipt before releasing its own lease.
export async function withSyncDeadline<T>(lease:SyncGuard,run:(guard:SyncGuard)=>Promise<T>,timeoutMs=180000) {
  if(!Number.isFinite(timeoutMs)||timeoutMs<1||timeoutMs>180000)throw new Error('Sync deadline must be between 1 and 180000 milliseconds.');
  lease.check();
  const deadline=new AbortController(),until=performance.now()+timeoutMs;
  const signal=AbortSignal.any([lease.signal,deadline.signal]);
  const expire=()=>deadline.abort(new SyncPassTimeout());
  const timer=setTimeout(expire,timeoutMs);
  const guard:SyncGuard={token:lease.token,signal,check(){lease.check();if(performance.now()>=until)expire();signal.throwIfAborted();}};
  let rejectCancelled:(reason:unknown)=>void=()=>{};
  const cancelled=new Promise<never>((_resolve,reject)=>{rejectCancelled=reject;});
  const abort=()=>rejectCancelled(signal.reason);
  signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
  // The losing promise remains handled. Late continuations see an aborted guard
  // and every durable commit retains its original database lease fence.
  const work=Promise.resolve().then(async()=>{guard.check();const result=await run(guard);guard.check();return result;});
  try{return await Promise.race([work,cancelled]);}
  finally{clearTimeout(timer);signal.removeEventListener('abort',abort);deadline.abort(new Error('Sync pass ended.'));}
}
export async function usingSyncLease<T>(services:LeaseServices,owner:string,run:(guard:SyncGuard)=>Promise<T>,options:{signal?:AbortSignal;heartbeatMs?:number}={}) {
  options.signal?.throwIfAborted();
  const token=await services.acquire(owner);if(!token)return {running:true as const};
  const controller=new AbortController(),abort=()=>controller.abort(options.signal?.reason);
  options.signal?.addEventListener('abort',abort,{once:true});if(options.signal?.aborted)abort();
  let renewing:Promise<void>|undefined;
  const timer=setInterval(()=>{
    if(renewing||controller.signal.aborted)return;
    renewing=services.renew(owner,token).then(ok=>{if(!ok)controller.abort(new SyncLeaseLost());},()=>{controller.abort(new SyncLeaseLost());}).finally(()=>{renewing=undefined;});
  },options.heartbeatMs??30000);
  const guard={token,signal:controller.signal,check:()=>controller.signal.throwIfAborted()};
  try {guard.check();const result=await run(guard);guard.check();return result;}
  finally {clearInterval(timer);options.signal?.removeEventListener('abort',abort);await renewing;await services.release(owner,token);}
}
