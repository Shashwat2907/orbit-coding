import {z} from 'zod';
import {ownedTransaction,type TransactionalSql} from './postgres-repository.ts';

export class PostgresSyncLeases {
  private readonly db:TransactionalSql;
  constructor(db:TransactionalSql) {this.db=db;}
  async acquire(owner:string,now?:number) {
    const token=crypto.randomUUID();
    return ownedTransaction(this.db,owner,async tx=>{
      const {rows}=await tx.query<{token:string}>(`INSERT INTO orbit_runtime.sync_leases(owner,token,expires_at)
        VALUES($1,$2,coalesce($3::timestamptz,clock_timestamp())+interval '10 minutes')
        ON CONFLICT(owner) DO UPDATE SET token=excluded.token,expires_at=excluded.expires_at
        WHERE sync_leases.expires_at<=coalesce($3::timestamptz,clock_timestamp()) RETURNING token`,[owner,token,now===undefined?null:new Date(now).toISOString()]);
      return rows[0]?.token??null;
    });
  }
  async renew(owner:string,token:string) {
    z.string().guid().parse(token);
    return ownedTransaction(this.db,owner,async tx=>(await tx.query(`UPDATE orbit_runtime.sync_leases
      SET expires_at=clock_timestamp()+interval '10 minutes'
      WHERE owner=$1 AND token=$2 AND expires_at>clock_timestamp() RETURNING token`,[owner,token])).rows.length===1);
  }
  async release(owner:string,token:string) {
    z.string().guid().parse(token);
    await ownedTransaction(this.db,owner,async tx=>{await tx.query('DELETE FROM orbit_runtime.sync_leases WHERE owner=$1 AND token=$2',[owner,token]);});
  }
}
