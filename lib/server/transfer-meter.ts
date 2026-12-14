import {randomUUID} from 'node:crypto';
import {
 databaseUsage,emptyTransferSample,transferCategories,transferCounters,transferPeriod,validTransferSample,
 type DatabaseUsage,type TransferBreakdown,type TransferCategory,type TransferSample,type TransferTotals,type transferConfiguration,
} from '../domain/database-usage.ts';

export type {TransferSample};
type BreakdownTotals=Partial<TransferBreakdown>;
export interface TransferLedger{
 save(owner:string,period:string,processId:string,totals:TransferSample):Promise<void>;
 saveBreakdown?(owner:string,period:string,processId:string,totals:BreakdownTotals):Promise<void>;
 totals(owner:string,period:string,includeBreakdown?:boolean):Promise<TransferTotals>;
}
type Counters={totals:TransferSample;breakdown:BreakdownTotals};
type Pending={owner:string;period:string;processId:string;current:Counters;saved:Counters;lastFlush:number;inFlight?:Promise<void>;failed:boolean};
const empty=():Counters=>({totals:emptyTransferSample(),breakdown:{}});
/** Bounded batching: no timers, SQL text, row contents, or background keep-alive. */
export class TransferMeter{
 private readonly pending=new Map<string,Pending>();
 private eviction?:Promise<boolean>;
 private incomplete=false;
 private readonly ledger:TransferLedger;
 private readonly config:ReturnType<typeof transferConfiguration>;
 private readonly now:()=>number;
 constructor(ledger:TransferLedger,config:ReturnType<typeof transferConfiguration>,now:()=>number=Date.now){this.ledger=ledger;this.config=config;this.now=now;}
 async observe(owner:string,sample:TransferSample,category:TransferCategory='other'){
  if(!validTransferSample(sample)){this.incomplete=true;return;}
  const period=transferPeriod(this.now()),key=owner+':'+period;
  let value=this.pending.get(key);
  // A full map must finish saving an old session before admitting another.
  while(!value&&this.pending.size>=8){
   if(!await this.evict()) {this.incomplete=true;return;}
   value=this.pending.get(key);
  }
  if(!value){
   value={owner,period,processId:randomUUID(),current:empty(),saved:empty(),lastFlush:0,failed:false};this.pending.set(key,value);
  }
  const {totals,breakdown}=value.current;
  const bucket=breakdown[category]??=emptyTransferSample();
  for(const key of transferCounters){
   const increment=Math.min(Number.MAX_SAFE_INTEGER-totals[key],sample[key]);
   totals[key]+=increment;
   bucket[key]+=increment;
  }
  if(value.failed){if(this.now()-value.lastFlush>=60000)await this.flush(value);return;}
  if(!value.lastFlush||totals.bytes-value.saved.totals.bytes>=256_000||this.now()-value.lastFlush>=60000)await this.flush(value);
 }

 private async exclusive<T>(value:Pending,run:()=>Promise<T>):Promise<T>{
  while(value.inFlight)await value.inFlight;
  let release!:()=>void;
  value.inFlight=new Promise<void>(resolve=>{release=resolve;});
  try{return await run();}finally{value.inFlight=undefined;release();}
 }
 private dirty(value:Pending){
  return transferCounters.some(key=>value.current.totals[key]!==value.saved.totals[key]);
 }
 private async save(value:Pending){
  if(!value.failed&&!this.dirty(value))return;
  const snapshot:Counters={totals:{...value.current.totals},breakdown:{}};
  const changed:BreakdownTotals={};
  for(const category of transferCategories){
   const sample=value.current.breakdown[category];
   if(!sample)continue;
   const saved=value.saved.breakdown[category];
   const copy={...sample};
   snapshot.breakdown[category]=copy;
   if(transferCounters.some(key=>sample[key]!== (saved?.[key]??0)))changed[category]=copy;
  }
  try{
   if(this.ledger.saveBreakdown)await this.ledger.saveBreakdown(value.owner,value.period,value.processId,changed);
   else await this.ledger.save(value.owner,value.period,value.processId,snapshot.totals);
   value.saved=snapshot;value.failed=false;
  }catch{value.failed=true;}
  value.lastFlush=this.now();
 }
 private flush(value:Pending){
  return this.exclusive(value,()=>this.save(value));
 }
 private async evict(){
  if(this.eviction)return this.eviction;
  const [key,value]=this.pending.entries().next().value!;
  this.eviction=this.exclusive(value,async()=>{
   await this.save(value);
   if(value.failed)return false;
   if(!this.dirty(value))this.pending.delete(key);
   return true;
  });
  try{return await this.eviction;}finally{this.eviction=undefined;}
 }
 async status(owner:string,includeBreakdown=false):Promise<DatabaseUsage>{
  const now=this.now(),period=transferPeriod(now),value=this.pending.get(owner+':'+period);
  const unavailable=()=>databaseUsage(this.config,null,now);
  if(this.incomplete)return unavailable();
  const read=async()=>{
   if(value){await this.save(value);if(value.failed)return unavailable();}
   const {transferBreakdown,...totals}=await this.ledger.totals(owner,period,includeBreakdown);
   const breakdown=includeBreakdown&&transferBreakdown&&transferCategories.every(category=>transferBreakdown[category]&&validTransferSample(transferBreakdown[category]))
    ?{acknowledgement:{...transferBreakdown.acknowledgement},source:{...transferBreakdown.source},replay:{...transferBreakdown.replay},other:{...transferBreakdown.other}}
    :undefined;
   if(value){
    for(const key of transferCounters)totals[key]+=value.current.totals[key]-value.saved.totals[key];
    if(breakdown){
     for(const category of transferCategories){
      const current=value.current.breakdown[category];
      if(!current)continue;
      const saved=value.saved.breakdown[category],target=this.ledger.saveBreakdown?category:'other';
      for(const key of transferCounters)breakdown[target][key]+=current[key]-(saved?.[key]??0);
     }
    }
   }
   return this.incomplete?unavailable():databaseUsage(this.config,{...totals,transferBreakdown:breakdown},now);
  };
  // Keep local writes out of the SELECT snapshot while adding unsaved samples.
  try{return await (value?this.exclusive(value,read):read());}catch{return unavailable();}
 }
 async close(){for(const value of this.pending.values())await this.flush(value);}
}
