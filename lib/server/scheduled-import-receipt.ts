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

export function scheduledProviderReceipt({outcome,checkedAt,returned}:SubmissionCheck):ScheduledProviderReceipt{
 return {outcome,checkedAt,...(returned===undefined?{}:{returned})};
}
