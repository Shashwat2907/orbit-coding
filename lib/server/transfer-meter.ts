import {randomUUID} from 'node:crypto';
import {databaseUsage,transferPeriod,type DatabaseUsage,type TransferTotals,transferConfiguration} from '../domain/database-usage.ts';

export type TransferSample={bytes:number;queries:number;transactions:number};
export interface TransferLedger{
 save(owner:string,period:string,processId:string,totals:TransferSample):Promise<void>;
 totals(owner:string,period:string):Promise<TransferTotals>;
}
type Pending={owner:string;period:string;processId:string;totals:TransferSample;saved:TransferSample;lastFlush:number;inFlight?:Promise<void>;failed:boolean};
const empty=():TransferSample=>({bytes:0,queries:0,transactions:0});
/** Bounded batching: no timers, SQL text, row contents, or background keep-alive. */
export class TransferMeter{
 private readonly pending=new Map<string,Pending>();
 private incomplete=false;
 private readonly ledger:TransferLedger;
 private readonly config:ReturnType<typeof transferConfiguration>;
 private readonly now:()=>number;
 constructor(ledger:TransferLedger,config:ReturnType<typeof transferConfiguration>,now:()=>number=Date.now){this.ledger=ledger;this.config=config;this.now=now;}
 async observe(owner:string,sample:TransferSample){
  if(![sample.bytes,sample.queries,sample.transactions].every(n=>Number.isSafeInteger(n)&&n>=0)){this.incomplete=true;return;}
  const period=transferPeriod(this.now()),key=owner+':'+period;
  let value=this.pending.get(key);
  if(!value){
   // One personal owner normally uses one entry. Old months and excess owners
   // flush before eviction; unavailable accounting pauses optional work.
   if(this.pending.size>=8){const first=this.pending.entries().next().value!;await this.flush(first[1]);if(first[1].failed){this.incomplete=true;return;}this.pending.delete(first[0]);}
   value={owner,period,processId:randomUUID(),totals:empty(),saved:empty(),lastFlush:0,failed:false};this.pending.set(key,value);
  }
  for(const key of ['bytes','queries','transactions'] as const)value.totals[key]=Math.min(Number.MAX_SAFE_INTEGER,value.totals[key]+sample[key]);
  if(value.failed){if(this.now()-value.lastFlush>=60000)await this.flush(value);return;}
  if(!value.lastFlush||value.totals.bytes-value.saved.bytes>=256_000||this.now()-value.lastFlush>=60000)await this.flush(value);
 }
 private async flush(value:Pending){
  while(value.inFlight)await value.inFlight;
  if(!value.failed&&value.totals.transactions===value.saved.transactions)return;
  const totals={...value.totals};
  const operation=(async()=>{
   try{await this.ledger.save(value.owner,value.period,value.processId,totals);value.saved=totals;value.lastFlush=this.now();value.failed=false;}
   catch{value.failed=true;value.lastFlush=this.now();}
  })();
  value.inFlight=operation;try{await operation;}finally{value.inFlight=undefined;}
 }
 async status(owner:string):Promise<DatabaseUsage>{
  const period=transferPeriod(this.now()),value=this.pending.get(owner+':'+period);
  if(this.incomplete)return databaseUsage(this.config,null,this.now());
  if(value){await this.flush(value);if(value.failed)return databaseUsage(this.config,null,this.now());}
  try{const totals=await this.ledger.totals(owner,period);if(value){totals.bytes+=value.totals.bytes-value.saved.bytes;totals.queries+=value.totals.queries-value.saved.queries;totals.transactions+=value.totals.transactions-value.saved.transactions;}return databaseUsage(this.config,totals,this.now());}
  catch{return databaseUsage(this.config,null,this.now());}
 }
 async close(){for(const value of this.pending.values())await this.flush(value);}
}
