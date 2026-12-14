import {lockSyncFence} from './postgres-sync-fence.ts';
import {z} from 'zod';
import {ownedTransaction,type TransactionalSql} from './postgres-repository.ts';
import type {RuntimeValueKey} from './storage-types.ts';
const names=z.enum(['speech-model','last-sync','last-reminders','worker-status']);
export class PostgresRuntimeValues {
  private readonly db:TransactionalSql;
  constructor(db:TransactionalSql) {this.db=db;}
  async read(owner:string,key:RuntimeValueKey) {
    names.parse(key);
    return ownedTransaction(this.db,owner,async tx=>(await tx.query<{data:Record<string,unknown>}>('SELECT data FROM orbit_runtime.runtime_values WHERE owner=$1 AND name=$2',[owner,key])).rows[0]?.data??null);
  }
  async write(owner:string,key:RuntimeValueKey,value:unknown,token?:string) {
    names.parse(key);const data=z.record(z.string(),z.unknown()).parse(value),serialized=JSON.stringify(data);
    if(new TextEncoder().encode(serialized).byteLength>1000000)throw new Error('Runtime status is too large.');
    await ownedTransaction(this.db,owner,async tx=>{if(token)await lockSyncFence(tx,owner,token);await tx.query(`INSERT INTO orbit_runtime.runtime_values AS previous(owner,name,data)
      VALUES($1,$2,$3::jsonb) ON CONFLICT(owner,name) DO UPDATE SET data=
       CASE WHEN $4::boolean AND $2='worker-status' AND excluded.data#>>'{scheduledRun,mode}' IN ('recent','full')
        AND previous.data#>>'{scheduledRun,mode}'=excluded.data#>>'{scheduledRun,mode}'
        AND excluded.data#>>'{scheduledRun,startedAt}'=previous.data#>>'{scheduledRun,startedAt}'
        AND jsonb_typeof(previous.data#>'{scheduledRun,providers}')='object'
       THEN jsonb_set(excluded.data,'{scheduledRun,providers}',
        coalesce(excluded.data#>'{scheduledRun,providers}','{}'::jsonb)||(previous.data#>'{scheduledRun,providers}'))
       ELSE excluded.data END,updated_at=now()`,[owner,key,serialized,Boolean(token)]);});
  }
}
