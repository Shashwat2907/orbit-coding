import {AsyncLocalStorage} from 'node:async_hooks';
import type {TransferSample} from './transfer-meter.ts';

type Scope={owner:string;sample:TransferSample|null;active:boolean};
const scheduled=new AsyncLocalStorage<Scope>();

/** One owner and one invocation, even when an instance serves concurrent requests.
 * A snapshot contains only measured transactions that have already finished.
 * Final receipt persistence, lease release and accounting SQL are outside it. */
export function measureScheduledTransfer<T>(owner:string,run:(snapshot:()=>TransferSample|null)=>Promise<T>):Promise<T>{
 const scope:Scope={owner,active:true,sample:{bytes:0,queries:0,transactions:0}};
 return scheduled.run(scope,async()=>{
  try{
   return await run(()=>scope.sample?.transactions?{...scope.sample}:null);
  }finally{
   // Timed-out work can still settle. It cannot amend a closed run.
   scope.active=false;
  }
 });
}

/** Consume the existing driver estimate once. Never retain SQL, parameters or rows. */
export function observeScheduledTransfer(owner:string,sample:TransferSample|null){
 const scope=scheduled.getStore();
 if(!scope?.active||scope.owner!==owner||!scope.sample)return;
 if(!sample){scope.sample=null;return;}
 for(const key of ['bytes','queries','transactions'] as const){
  const value=sample[key],next=scope.sample[key]+value;
  if(!Number.isSafeInteger(value)||value<0||!Number.isSafeInteger(next)){
   scope.sample=null;
   return;
  }
  scope.sample[key]=next;
 }
}
