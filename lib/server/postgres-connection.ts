import {Pool, type PoolConfig} from 'pg';
import type {SqlTransaction, TransactionalSql} from './postgres-repository.ts';
import {observeScheduledTransfer} from './scheduled-transfer.ts';
import {TransferMeter} from './transfer-meter.ts';
import {PostgresTransferLedger} from './postgres-transfer-usage.ts';
import {databaseUsage,transferConfiguration} from '../domain/database-usage.ts';
import {transferCategory,type PostgresTransferOptions} from './transfer-context.ts';

type Client = {
  query(sql: string, parameters?: unknown[]): Promise<{rows: unknown[]}>;
  release(destroy?: boolean): void;
  on?(event:'error',listener:()=>void):unknown;
  removeListener?(event:'error',listener:()=>void):unknown;
};
export type ConnectionPool = {connect(): Promise<Client>; end(): Promise<void>};

/** Explicit configuration only: never inherit PG* variables or disable TLS checks. */
export function postgresConfiguration(env: Record<string, string | undefined>): PoolConfig {
  let url: URL;
  try {url = new URL(env.ORBIT_DATABASE_URL || '');} catch {throw new Error('Independent database connection is not configured.');}
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.password
    || !/^orbit_app(?:\.[a-z0-9]+)?$/.test(decodeURIComponent(url.username))
    || [...url.searchParams.keys()].some(key => key !== 'sslmode')
    || (url.searchParams.has('sslmode') && url.searchParams.get('sslmode') !== 'verify-full')) {
    throw new Error('Use the restricted Orbit database connection with verified TLS.');
  }
  url.search = '';
  const max = Number(env.ORBIT_DATABASE_POOL_SIZE || 5);
  if (!Number.isInteger(max) || max < 1 || max > 20) throw new Error('Database pool size must be between 1 and 20.');
  return {connectionString: url.toString(), max, min: 0, connectionTimeoutMillis: 5000, query_timeout: 15000,
    idleTimeoutMillis: 30000, application_name: 'orbit',
    ssl: {rejectUnauthorized: true, ...(env.ORBIT_DATABASE_CA ? {ca: env.ORBIT_DATABASE_CA} : {})}};
}

function databaseError(error: unknown) {
  const safe = new Error('Database request could not be completed. Please retry.') as Error & {code?: string};
  const code = (error as {code?: string})?.code;
  if (code && /^[0-9A-Z]{5}$/.test(code)) safe.code = code;
  return safe;
}

/** Every statement, including ownership context, runs on the acquired client. */
export class PgTransactionalSql implements TransactionalSql {
  private readonly pool: ConnectionPool;
  private meter?:TransferMeter;
  constructor(pool: ConnectionPool) {this.pool = pool;}
  attachTransferMeter(meter:TransferMeter){if(this.meter)throw new Error('Transfer accounting is already attached.');this.meter=meter;}
  transferStatus(owner:string,includeBreakdown=false){return this.meter?this.meter.status(owner,includeBreakdown):Promise.resolve(databaseUsage({enabled:false,budgetBytes:1_000_000_000},null));}
  async transaction<T>(run: (connection: SqlTransaction) => Promise<T>,context?:PostgresTransferOptions&{owner:string}): Promise<T> {
    let client: Client;
    try {client = await this.pool.connect();} catch {throw databaseError(null);}
    // pg's pool owns the error listener only while a client is idle. A reset
    // between statements on a checked-out client must fail this transaction,
    // rather than emit an unhandled error that terminates the worker process.
    let begun = false, destroy = false, active = true, broken = false;
    const sample={bytes:0,queries:0,transactions:1},measured=Boolean(this.meter&&context?.owner&&context.measure!==false);
    const disconnected=()=>{broken=true;};client.on?.('error',disconnected);
    const query = async (sql: string, parameters?: unknown[]) => {
      if(broken)throw databaseError(null);
      try {const result=await client.query(sql, parameters);if(measured){sample.queries++;try{if(sample.bytes>=0)sample.bytes+=Buffer.byteLength(JSON.stringify(result.rows));}catch{sample.bytes=-1;}}if(broken)throw databaseError(null);return result;} catch (error) {throw databaseError(error);}
    };
    try {
      // The schema owner and BYPASSRLS roles must never serve application traffic.
      const role = (await query(`SELECT current_user AS name,rolsuper,rolbypassrls,rolcreaterole,rolcreatedb,
        EXISTS(SELECT 1 FROM pg_roles browser WHERE browser.rolname='anon'
          AND pg_has_role(current_user,browser.oid,'MEMBER')) AS browser_anon,
        EXISTS(SELECT 1 FROM pg_roles browser WHERE browser.rolname='authenticated'
          AND pg_has_role(current_user,browser.oid,'MEMBER')) AS browser_auth,
        EXISTS(SELECT 1 FROM pg_roles elevated WHERE
          (elevated.rolsuper OR elevated.rolbypassrls OR elevated.rolcreaterole OR elevated.rolcreatedb)
          AND pg_has_role(current_user,elevated.oid,'MEMBER')) AS elevated_membership
        FROM pg_roles WHERE rolname=current_user`)).rows[0] as {
          name: string; rolsuper: boolean; rolbypassrls: boolean; rolcreaterole: boolean; rolcreatedb: boolean;
          browser_anon: boolean; browser_auth: boolean; elevated_membership: boolean;
        } | undefined;
      if (!role || role.name !== 'orbit_app' || [role.rolsuper,role.rolbypassrls,role.rolcreaterole,role.rolcreatedb,
        role.browser_anon,role.browser_auth,role.elevated_membership].some(value=>value!==false)) {
        throw new Error('Database role is not restricted to the Orbit server.');
      }
      await query('BEGIN'); begun = true;
      const result = await run({query: async <R>(sql: string, parameters?: unknown[]) => {
        if (!active) throw new Error('Database transaction has ended.');
        return await query(sql, parameters) as {rows: R[]};
      }});
      await query('COMMIT'); begun = false;
      return result;
    } catch (error) {
      if (begun&&!broken) {try {await client.query('ROLLBACK');} catch {destroy = true;}}
      else destroy = true;
      // Keep application errors useful; database errors must not expose row data,
      // SQL details or connection strings through the HTTP error boundary.
      if ((error as {code?: string})?.code) throw databaseError(error);
      throw error;
    } finally {active = false;try{client.release(destroy||broken);}finally{client.removeListener?.('error',disconnected);}
      // Release first: a one-connection pool must never deadlock on accounting.
      if(context?.owner&&context.measure!==false)observeScheduledTransfer(context.owner,measured?sample:null);
      if(measured)try{await this.meter!.observe(context!.owner,sample,transferCategory(context?.transferCategory));}catch{/* Metrics cannot turn a successful capture into a failed acknowledgement. */}
    }
  }
  async close() {await this.meter?.close();await this.pool.end();}
}

export function createPostgresConnection(env: Record<string, string | undefined>) {
  const pool = new Pool(postgresConfiguration(env));
  // Idle network failures must not crash Node or print connection secrets.
  pool.on('error', () => {console.error('Orbit database pool lost an idle connection.');});
  const db=new PgTransactionalSql(pool),config=transferConfiguration(env);
  if(config.enabled)db.attachTransferMeter(new TransferMeter(new PostgresTransferLedger(db),config));
  return db;
}
