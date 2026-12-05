import {z} from 'zod';
import type {SqlTransaction} from './postgres-repository.ts';
import {SyncLeaseLost} from './sync-fence.ts';
export async function lockSyncFence(tx:SqlTransaction,owner:string,token:string) {
  z.string().guid().parse(token);
  const row=(await tx.query(`SELECT token FROM orbit_runtime.sync_leases
    WHERE owner=$1 AND token=$2 AND expires_at>clock_timestamp() FOR UPDATE`,[owner,token])).rows[0];
  if(!row)throw new SyncLeaseLost();
}
