import {z} from 'zod';
import {ownedTransaction,type TransactionalSql} from './postgres-repository.ts';
import type {TransferLedger,TransferSample} from './transfer-meter.ts';
const periodSchema=z.string().regex(/^\d{4}-\d{2}-01$/),count=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export class PostgresTransferLedger implements TransferLedger{
 private readonly db:TransactionalSql;
 constructor(db:TransactionalSql){this.db=db;}
 async save(owner:string,period:string,processId:string,totals:TransferSample){
  periodSchema.parse(period);z.string().guid().parse(processId);const value=z.object({bytes:count,queries:count,transactions:count}).parse(totals);
  // Cumulative per-process totals make a lost acknowledgement/retry idempotent.
  await ownedTransaction(this.db,owner,async tx=>{await tx.query(`INSERT INTO orbit_runtime.transfer_usage(owner,period,process_id,returned_bytes,queries,transactions)
   VALUES($1,$2::date,$3::uuid,$4,$5,$6) ON CONFLICT(owner,period,process_id) DO UPDATE SET
   returned_bytes=GREATEST(transfer_usage.returned_bytes,excluded.returned_bytes),
   queries=GREATEST(transfer_usage.queries,excluded.queries),transactions=GREATEST(transfer_usage.transactions,excluded.transactions),updated_at=now()`,
   [owner,period,processId,value.bytes,value.queries,value.transactions]);},{measure:false});
 }
 async totals(owner:string,period:string){
  periodSchema.parse(period);
  return ownedTransaction(this.db,owner,async tx=>{
   const row=(await tx.query<{bytes:string;queries:string;transactions:string;since:Date|null;updated:Date|null}>(`SELECT coalesce(sum(returned_bytes),0)::text AS bytes,
    coalesce(sum(queries),0)::text AS queries,coalesce(sum(transactions),0)::text AS transactions,min(created_at) AS since,max(updated_at) AS updated
    FROM orbit_runtime.transfer_usage WHERE owner=$1 AND period=$2::date`,[owner,period])).rows[0];
   return {bytes:Number(row.bytes),queries:Number(row.queries),transactions:Number(row.transactions),measuredSince:row.since?new Date(row.since).toISOString():undefined,updatedAt:row.updated?new Date(row.updated).toISOString():undefined};
  },{measure:false});
 }
}
