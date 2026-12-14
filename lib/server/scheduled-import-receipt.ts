import {z} from 'zod';
import type {CodingPlatform} from '../domain/profile.ts';
import type {SubmissionCheck} from '../domain/types.ts';
import type {TransferSample} from './transfer-meter.ts';

export type ScheduledProviderReceipt=Pick<SubmissionCheck,'outcome'|'checkedAt'|'returned'>;
export type ScheduledRun={
 mode:'recent'|'full'|'blocked';
 startedAt:string;
 finishedAt?:string;
 providers:Partial<Record<CodingPlatform,ScheduledProviderReceipt>>;
 transfer:TransferSample|null;
};
export type ScheduledCheckpoint={
 nextRun:string;
 failures:number;
 scheduledRun:ScheduledRun;
 scheduledTransferMonth:ReturnType<typeof scheduledMonth>;
 scheduledTransferDays:ScheduledTransferDay[];
};

const count=z.number().int().nonnegative();
const monthlyTransfer=z.object({
 period:z.string().regex(/^\d{4}-\d{2}-01$/),runs:count,bytes:count,queries:count,transactions:count,
});
export function scheduledMonth(value:unknown,period:string){
 const parsed=monthlyTransfer.safeParse(value);
 return parsed.success&&parsed.data.period===period?parsed.data:{period,runs:0,bytes:0,queries:0,transactions:0};
}
export function addScheduledSample(month:ReturnType<typeof scheduledMonth>,sample:TransferSample){
 const add=(a:number,b:number)=>Math.min(Number.MAX_SAFE_INTEGER,a+b);
 return {...month,runs:add(month.runs,1),bytes:add(month.bytes,sample.bytes),
  queries:add(month.queries,sample.queries),transactions:add(month.transactions,sample.transactions)};
}

const transferDay=z.object({
 date:z.iso.date(),
 mode:z.enum(['full','recent','blocked']),
 status:z.enum(['completed','paused','retrying']),
 transfer:z.object({bytes:count,queries:count,transactions:count}).nullable(),
});
type ScheduledTransferDay=z.infer<typeof transferDay>;
export type ScheduledTransferDayInput=Omit<ScheduledTransferDay,'status'>&{status:unknown};
const transferWindowDays=7,utcDayMs=86_400_000;
export function scheduledTransferDays(value:unknown,at:number,latest?:ScheduledTransferDayInput):ScheduledTransferDay[]{
 const today=new Date(at).toISOString().slice(0,10);
 const firstDay=new Date(at-(transferWindowDays-1)*utcDayMs).toISOString().slice(0,10);
 const days=new Map<string,ScheduledTransferDay>();
 // Stored entries are newest first. Read at most one window, even for malformed receipts.
 for(const entry of [latest,...(Array.isArray(value)?value.slice(0,transferWindowDays):[])]){
  const parsed=transferDay.safeParse(entry);
  if(!parsed.success)continue;
  const day=parsed.data;
  if(day.date>=firstDay&&day.date<=today&&!days.has(day.date))days.set(day.date,day);
 }
 return [...days.values()].sort((a,b)=>b.date.localeCompare(a.date));
}

export function scheduledProviderReceipt({outcome,checkedAt,returned}:SubmissionCheck):ScheduledProviderReceipt{
 return {outcome,checkedAt,...(returned===undefined?{}:{returned})};
}
