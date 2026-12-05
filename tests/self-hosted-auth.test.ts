import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
import {drizzleAdapter} from 'better-auth/adapters/drizzle';
import {hashPassword} from 'better-auth/crypto';
import {hash as bcryptHash} from 'bcryptjs';
import {createSelfHostedAuth, selfHostedAuthConfiguration, selfHostedUserAllowed} from '../lib/auth/self-hosted-core.ts';
import {selfHostedAuthSchema} from '../lib/auth/self-hosted-schema.ts';
import {authDatabaseConfiguration} from '../lib/auth/self-hosted-node.ts';
import {selfHostedSessionForm, selfHostedApi} from '../lib/auth/self-hosted-http.ts';
import {authProvider} from '../lib/auth/provider.ts';

const alice = '00000000-0000-4000-8000-000000000001';
const bob = '00000000-0000-4000-8000-000000000002';
const unverified = '00000000-0000-4000-8000-000000000003';
const origin = 'http://localhost:5197', password = 'Local auth fixture password only!';
const env = {ORBIT_APP_ORIGIN: origin, ORBIT_AUTH_SECRET: 'isolated-test-secret-with-at-least-32-characters', ORBIT_ALLOWED_USER_IDS: alice + ',' + unverified};
async function setup() {
  const db = new PGlite();
  await db.exec(await readFile(new URL('../lib/server/self-hosted-auth.sql', import.meta.url), 'utf8'));
  const hashed = await hashPassword(password);
  for (const [id, email, verified] of [[alice, 'alice@fixture.invalid', true], [bob, 'bob@fixture.invalid', true], [unverified, 'unverified@fixture.invalid', false]] as const) {
    await db.query('insert into orbit_auth.users(id,name,email,email_verified,created_at,updated_at) values($1,$2,$3,$4,now(),now())', [id, 'Fixture learner', email, verified]);
    await db.query("insert into orbit_auth.accounts(id,account_id,provider_id,user_id,password,created_at,updated_at) values($1,$2,'credential',$3,$4,now(),now())", [id, id, id, hashed]);
  }
  // Run the real adapter under its DML-only role, not the schema owner.
  await db.exec('set role orbit_auth_app');
  const makeAuth = (settings = env) => createSelfHostedAuth(settings, drizzleAdapter(drizzle(db, {schema: selfHostedAuthSchema}), {provider: 'pg', schema: selfHostedAuthSchema, transaction: true}));
  const auth = makeAuth();
  const post = (values: Record<string, string>, cookie = '', extra: Record<string, string> = {}) => selfHostedSessionForm(new Request(origin + '/auth/session', {
    method: 'POST', headers: {origin, cookie, ...extra}, body: new URLSearchParams(values),
  }), env, async () => auth);
  return {db, auth, post, makeAuth};
}
const cookies = (response: Response) => response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');

test('migrated verified owner signs in with the original bcrypt password and retains the original UUID',async()=>{
 const f=await setup();try{
  const legacy=await bcryptHash(password,4);await f.db.query("update orbit_auth.accounts set password=$1 where user_id=$2 and provider_id='credential'",[legacy,alice]);
  const good=await f.post({email:'alice@fixture.invalid',password});assert.match(good.headers.get('location')||'',/auth\/complete/);
  const session=await f.auth.api.getSession({headers:new Headers({cookie:cookies(good)})});assert.equal(session?.user.id,alice);
  const wrong=await f.post({email:'alice@fixture.invalid',password:'Wrong fixture credential'});assert.match(wrong.headers.get('location')||'',/error=invalid/);
 }finally{await f.db.close();}
});

test('self-hosted configuration is explicit, rejects elevated/weak-TLS connections, and leaves Supabase as default', () => {
  assert.equal(authProvider({}), 'supabase');
  assert.equal(authProvider({ORBIT_AUTH_PROVIDER: 'self-hosted'}), 'self-hosted');
  assert.throws(() => authProvider({ORBIT_AUTH_PROVIDER: 'fallback'}));
  assert.throws(() => selfHostedAuthConfiguration({ORBIT_APP_ORIGIN: origin}));
  assert.throws(() => selfHostedAuthConfiguration({...env, CREDENTIAL_KEY: env.ORBIT_AUTH_SECRET}));
  assert.throws(() => selfHostedAuthConfiguration({...env, ORBIT_APP_ORIGIN: 'http://example.com'}));
  const good = 'postgresql://orbit_auth_app:fixture-only@db.invalid/orbit';
  const config = authDatabaseConfiguration({ORBIT_AUTH_DATABASE_URL: good});
  assert.equal((config.ssl as {rejectUnauthorized: boolean}).rejectUnauthorized, true);
  assert.equal(config.max, 2);
  for (const url of [good.replace('orbit_auth_app', 'postgres'), good.replace('orbit_auth_app', 'orbit_app'), good + '?sslmode=disable', good + '?options=role%3Dpostgres', good + '#other']) {
    assert.throws(() => authDatabaseConfiguration({ORBIT_AUTH_DATABASE_URL: url}));
  }
  assert.equal(selfHostedUserAllowed({id: alice, emailVerified: false}, env), false);
});

test('real password hashing, SQL sessions, browser cookie, restart and sign-out revocation work without a hosted provider', async () => {
  const {db, auth, post, makeAuth} = await setup();
  try {
    const login = await post({email: 'alice@fixture.invalid', password, return_to: '/setup/verify'});
    assert.equal(login.status, 303); assert.match(login.headers.get('location')!, /\/auth\/complete\?return_to=%2Fsetup%2Fverify$/);
    const cookie = cookies(login); assert.match(cookie, /orbit-auth.session_token=/);
    assert.match(login.headers.getSetCookie()[0], /HttpOnly/i); assert.match(login.headers.getSetCookie()[0], /SameSite=Lax/i);
    assert.match(login.headers.get('cache-control')!, /no-store/);
    const first = await auth.api.getSession({headers: new Headers({cookie})});
    assert.equal(first?.user.id, alice);
    const restarted = makeAuth();
    assert.equal((await restarted.api.getSession({headers: new Headers({cookie})}))?.user.id, alice);
    const wrongSecret = makeAuth({...env, ORBIT_AUTH_SECRET: 'a-different-server-secret-with-32-characters'});
    assert.equal(await wrongSecret.api.getSession({headers: new Headers({cookie})}), null);
    const noLongerApproved = await selfHostedApi(new Request(origin + '/api/auth/get-session', {headers: {cookie}}), {...env, ORBIT_ALLOWED_USER_IDS: bob}, async () => restarted);
    assert.equal(await noLongerApproved.json(), null);
    const logout = await post({action: 'signout'}, cookie);
    assert.match(logout.headers.get('location')!, /error=signed-out/);
    assert.equal(await restarted.api.getSession({headers: new Headers({cookie})}), null);
    assert.equal((await db.query('select * from orbit_auth.sessions')).rows.length, 0);
  } finally {await db.close();}
});

test('wrong passwords, unverified/private-denied users, forged identities, bad origins and direct signup cannot acquire a session', async () => {
  const {db, auth, post} = await setup();
  try {
    for (const [email, pass] of [['alice@fixture.invalid', 'wrong-password'], ['bob@fixture.invalid', password], ['unverified@fixture.invalid', password]]) {
      const result = await post({email, password: pass}); assert.equal(result.headers.getSetCookie().length, 0); assert.match(result.headers.get('location')!, /error=(invalid|unavailable)/);
    }
    assert.equal((await db.query('select * from orbit_auth.sessions')).rows.length, 0);
    assert.equal(await auth.api.getSession({headers: new Headers({'oai-authenticated-user-id': alice, cookie: 'orbit-auth.session_token=forged'})}), null);
    assert.equal((await post({email: 'alice@fixture.invalid', password}, '', {origin: 'https://evil.invalid'})).status, 403);
    assert.equal((await post({email: 'alice@fixture.invalid', password}, '', {'sec-fetch-site': 'cross-site'})).status, 403);
    assert.equal((await post({email: 'alice@fixture.invalid', password: 'x'.repeat(9000)})).status, 413);
    const direct = await auth.handler(new Request(origin + '/api/auth/sign-up/email', {method: 'POST', headers: {origin, 'content-type': 'application/json'}, body: JSON.stringify({name: 'Nobody', email: 'new@fixture.invalid', password})}));
    assert.equal(direct.status, 400);
    const api = await selfHostedApi(new Request(origin + '/api/auth/sign-up/email', {method: 'POST'}), env, async () => auth); assert.equal(api.status, 404);
    const attack = await post({email: 'alice@fixture.invalid', password, return_to: '//evil.invalid'});
    assert.match(attack.headers.get('location')!, /return_to=%2F$/);
  } finally {await db.close();}
});

test('sign-in limits survive auth instance recreation and forged forwarding headers', async () => {
  const {db, makeAuth} = await setup();
  try {
    for (let i = 0; i < 12; i++) {
      const request = new Request(origin + '/auth/session', {method: 'POST', headers: {origin, 'x-forwarded-for': '192.0.2.' + i, 'x-orbit-auth-client': '192.0.2.' + i}, body: new URLSearchParams({email: 'alice@fixture.invalid', password: 'wrong-password'})});
      const result = await selfHostedSessionForm(request, env, async () => makeAuth());
      assert.match(result.headers.get('location')!, i < 10 ? /error=invalid/ : /error=rate-limited/);
    }
    assert.ok((await db.query('select * from orbit_auth.rate_limits')).rows.length > 0);
  } finally {await db.close();}
});

test('authentication tables are private and expired sessions cannot be replayed', async () => {
  const {db, auth, post} = await setup();
  try {
    await db.exec('reset role; create role orbit_records_test; set role orbit_records_test');
    await assert.rejects(db.query('select password from orbit_auth.accounts'));
    await db.exec('reset role; set role orbit_auth_app');
    const login = await post({email: 'alice@fixture.invalid', password});
    assert.match(login.headers.get('location')!, /\/auth\/complete/);
    const cookie = cookies(login);
    await db.exec("update orbit_auth.sessions set expires_at=now()-interval '1 second'");
    assert.equal(await auth.api.getSession({headers: new Headers({cookie})}), null);
    await assert.rejects(db.exec('create table orbit_auth.unexpected(id int)'));
  } finally {await db.close();}
});

test('HTTPS deployments issue Secure, HttpOnly cookies and reject plaintext public origins', async () => {
  const {db, makeAuth} = await setup();
  try {
    const secureEnv = {...env, ORBIT_APP_ORIGIN: 'https://orbit.fixture.invalid'};
    const auth = makeAuth(secureEnv);
    const request = new Request(secureEnv.ORBIT_APP_ORIGIN + '/auth/session', {method: 'POST', headers: {origin: secureEnv.ORBIT_APP_ORIGIN}, body: new URLSearchParams({email: 'alice@fixture.invalid', password})});
    const result = await selfHostedSessionForm(request, secureEnv, async () => auth);
    assert.match(result.headers.get('location')!, /\/auth\/complete/);
    assert.match(result.headers.getSetCookie()[0], /Secure/);
    assert.match(result.headers.getSetCookie()[0], /HttpOnly/);
    assert.match(cookies(result), /__Secure-orbit-auth.session_token=/);
  } finally {await db.close();}
});
