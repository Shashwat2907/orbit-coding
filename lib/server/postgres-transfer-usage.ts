import {z} from 'zod';
import {ownedTransaction,type TransactionalSql} from './postgres-repository.ts';
import {transferCategories,transferCounters,type TransferBreakdown,type TransferSample} from '../domain/database-usage.ts';
import type {TransferLedger} from './transfer-meter.ts';

const periodSchema=z.string().regex(/^\d{4}-\d{2}-01$/),count=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const sampleSchema=z.object({bytes:count,queries:count,transactions:count});
const processIdSchema=z.string().guid();
const sessionIdSchema=z.uuidv4();
// Stable UUIDv8 encoding for transfer_usage.process_id. The first 24 bits
// identify Orbit and its category, version is 8, and the RFC variant stays 10.
// Each pending session supplies the remaining 98 random bits from a UUIDv4.
// Legacy v4 rows and unrecognized v8 rows count as other. Never reuse these tags.
const prefixes={acknowledgement:'0b17a1',source:'0b17a2',replay:'0b17a3',other:'0b17a4'} as const;
const attributed=['acknowledgement','source','replay'] as const;
const returnedColumns=['returned_bytes','queries','transactions'] as const;
const attributionColumns=attributed.map(category=>{
 const match=`process_id::text ~ '^${prefixes[category]}[0-9a-f]{2}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab]'`;
 const sums=returnedColumns.map(column=>`coalesce(sum(${column}) FILTER (WHERE ${match}),0)::text`);
 return `ARRAY[${sums.join(',')}] AS ${category}`;
}).join(',');
type StoredSample={id:string;sample:TransferSample};
type UsageRow={bytes:string;queries:string;transactions:string;since:Date|null;updated:Date|null}&Partial<Record<typeof attributed[number],[string,string,string]>>;

export class PostgresTransferLedger implements TransferLedger{
 private readonly db:TransactionalSql;
 constructor(db:TransactionalSql){this.db=db;}
 async save(owner:string,period:string,processId:string,totals:TransferSample){
  return this.write(owner,period,[{id:processIdSchema.parse(processId),sample:sampleSchema.parse(totals)}]);
 }
 async saveBreakdown(owner:string,period:string,processId:string,totals:Partial<TransferBreakdown>){
  const random=sessionIdSchema.parse(processId);
  const rows:StoredSample[]=[];
  for(const category of transferCategories){
   const sample=totals[category];
   if(!sample)continue;
   const id=prefixes[category]+random.slice(6,14)+'8'+random.slice(15);
   rows.push({id,sample:sampleSchema.parse(sample)});
  }
  if(rows.length)await this.write(owner,period,rows);
 }
 private async write(owner:string,period:string,rows:StoredSample[]){
  periodSchema.parse(period);
  // One atomic write of cumulative counters keeps a lost acknowledgement or
  // an older retry from duplicating transfer or rolling any category backward.
  await ownedTransaction(this.db,owner,async tx=>{await tx.query(`INSERT INTO orbit_runtime.transfer_usage(owner,period,process_id,returned_bytes,queries,transactions)
   SELECT $1::uuid,$2::date,process_id,bytes,queries,transactions
   FROM unnest($3::uuid[],$4::bigint[],$5::bigint[],$6::bigint[]) AS incoming(process_id,bytes,queries,transactions)
   ON CONFLICT(owner,period,process_id) DO UPDATE SET
   returned_bytes=GREATEST(transfer_usage.returned_bytes,excluded.returned_bytes),
   queries=GREATEST(transfer_usage.queries,excluded.queries),transactions=GREATEST(transfer_usage.transactions,excluded.transactions),updated_at=now()`,
   [owner,period,rows.map(row=>row.id),...transferCounters.map(key=>rows.map(row=>row.sample[key]))]);},{measure:false});
 }
 async totals(owner:string,period:string,includeBreakdown=false){
  periodSchema.parse(period);
  return ownedTransaction(this.db,owner,async tx=>{
   const row=(await tx.query<UsageRow>(`SELECT coalesce(sum(returned_bytes),0)::text AS bytes,
    coalesce(sum(queries),0)::text AS queries,coalesce(sum(transactions),0)::text AS transactions,min(created_at) AS since,max(updated_at) AS updated${includeBreakdown?','+attributionColumns:''}
    FROM orbit_runtime.transfer_usage WHERE owner=$1 AND period=$2::date`,[owner,period])).rows[0];
   const totals={bytes:Number(row.bytes),queries:Number(row.queries),transactions:Number(row.transactions)};
   const dates={measuredSince:row.since?new Date(row.since).toISOString():undefined,updatedAt:row.updated?new Date(row.updated).toISOString():undefined};
   if(!row.acknowledgement||!row.source||!row.replay)return {...totals,...dates};
   const sample=([bytes,queries,transactions]:[string,string,string]):TransferSample=>({bytes:Number(bytes),queries:Number(queries),transactions:Number(transactions)});
   const breakdown:TransferBreakdown={acknowledgement:sample(row.acknowledgement),source:sample(row.source),replay:sample(row.replay),other:{...totals}};
   for(const category of attributed)for(const key of transferCounters)breakdown.other[key]-=breakdown[category][key];
   return {...totals,...dates,transferBreakdown:breakdown};
  },{measure:false});
 }
}
