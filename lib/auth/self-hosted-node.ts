import {Pool, type PoolConfig} from 'pg';
import {drizzle} from 'drizzle-orm/node-postgres';
import {drizzleAdapter} from 'better-auth/adapters/drizzle';
import {createSelfHostedAuth, selfHostedAuthConfiguration} from './self-hosted-core.ts';
import {selfHostedAuthSchema} from './self-hosted-schema.ts';
import {AuthMailOutbox} from './mail-outbox.ts';
import {resendMailConfiguration} from './mail-config.ts';
import {resendAuthMailSender} from './mail-resend.ts';
import {smtpAuthMailSender} from './mail-smtp.ts';
import {configuredOrigin} from './policy.ts';

export function authDatabaseConfiguration(env: Record<string, string | undefined>): PoolConfig {
  let url: URL;
  try {url = new URL(env.ORBIT_AUTH_DATABASE_URL || '');} catch {throw new Error('Self-hosted authentication database is not configured.');}
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.password
    || !/^orbit_auth_app(?:\.[a-z0-9]+)?$/.test(decodeURIComponent(url.username)) || url.hash
    || [...url.searchParams.keys()].some(key => key !== 'sslmode')
    || (url.searchParams.has('sslmode') && url.searchParams.get('sslmode') !== 'verify-full')) {
    throw new Error('Authentication requires its own restricted database login and verified TLS.');
  }
  url.search = '';
  return {connectionString: url.toString(), max: 2, min: 0, allowExitOnIdle: true, connectionTimeoutMillis: 5000,
    query_timeout: 15000, idleTimeoutMillis: 30000, application_name: 'orbit-auth',
    ssl: {rejectUnauthorized: true, ...(env.ORBIT_AUTH_DATABASE_CA ? {ca: env.ORBIT_AUTH_DATABASE_CA} : {})}};
}

let configured: Promise<ReturnType<typeof createSelfHostedAuth>> | undefined;
let authPool:Pool|undefined;
/** Reused by operator setup; never allow a schema owner to serve login requests. */
export async function verifyAuthDatabaseRole(connection:{query(sql:string):Promise<{rows:Record<string,unknown>[]}>}){
 const {rows}=await connection.query(`select current_user as name, rolsuper,rolbypassrls,rolcreaterole,rolcreatedb,
  exists(select 1 from pg_roles other where other.rolname<>current_user
    and pg_has_role(current_user,other.oid,'MEMBER')) as inherited_role
  from pg_roles where rolname=current_user`);
 const role=rows[0];
 if(!role||role.name!=='orbit_auth_app'||[role.rolsuper,role.rolbypassrls,role.rolcreaterole,role.rolcreatedb,role.inherited_role].some(value=>value!==false))throw new Error('Authentication database role is not restricted.');
}
/** Separate connection: learning-record code cannot read passwords or sessions. */
export function selfHostedAuth() {
  if (!configured) configured = initialize().catch(error => {configured = undefined; throw error;});
  return configured;
}
export async function deliverAuthMail(signal:AbortSignal){
 await selfHostedAuth();
 if(!authPool)throw new Error('Authentication database is unavailable.');
 const resend=process.env.ORBIT_PASSWORD_RECOVERY_ENABLED==='1'?resendMailConfiguration(process.env):null;
 const send=resend?resendAuthMailSender(resend,signal):smtpAuthMailSender(process.env,signal);
 return new AuthMailOutbox(authPool,configuredOrigin(process.env.ORBIT_APP_ORIGIN),Number(process.env.ORBIT_AUTH_MAIL_DAILY_LIMIT||50)).deliver(send,signal);
}
export async function closeSelfHostedAuth(){const pool=authPool;authPool=undefined;configured=undefined;await pool?.end();}
/** Bounded worker discovery from our own verified directory, without email fields. */
export async function selfHostedOwnerPage(page: number, signal: AbortSignal) {
  signal.throwIfAborted();
  if (!Number.isInteger(page) || page < 1 || page > 10) throw new Error('Invalid authentication directory page.');
  const context = await (await selfHostedAuth()).$context;
  const users = await context.adapter.findMany<{id: string; emailVerified: boolean}>({model: 'user',
    where: [{field: 'emailVerified', value: true}], select: ['id', 'emailVerified'], limit: 100, offset: (page - 1) * 100,
    sortBy: {field: 'id', direction: 'asc'}});
  signal.throwIfAborted();
  return {users: users.map(user => ({id: user.id, email_confirmed_at: user.emailVerified ? 'verified' : null}))};
}
async function initialize() {
  selfHostedAuthConfiguration(process.env);
  const pool = new Pool(authDatabaseConfiguration(process.env));
  pool.on('error', () => console.error('Orbit authentication database lost an idle connection.'));
  try {
    await verifyAuthDatabaseRole(pool);
    const db = drizzle(pool, {schema: selfHostedAuthSchema});
    authPool=pool;
    return createSelfHostedAuth(process.env, drizzleAdapter(db, {provider: 'pg', schema: selfHostedAuthSchema, transaction: true}));
  } catch {
    await pool.end();
    throw new Error('Self-hosted authentication is unavailable. Check its private server configuration.');
  }
}
