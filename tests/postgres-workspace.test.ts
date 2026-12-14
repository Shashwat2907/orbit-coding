import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {PostgresWorkspaceRepository, type TransactionalSql, postgresCollectionKinds} from '../lib/server/postgres-repository.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import type {Workspace} from '../lib/domain/types';
import {stageEditingActivityRestore} from '../lib/server/editing-restore.ts';
import {ownedTransaction} from '../lib/server/postgres-repository.ts';
import {PostgresReplayRepository} from '../lib/server/postgres-replay.ts';
import {captureFingerprint,captureReceiptKey,stageCaptureReceipt} from '../lib/server/capture-receipt.ts';
import {readPostgresSnapshot} from '../lib/server/postgres-migration.ts';

const alice = '00000000-0000-4000-8000-000000000001';
const bob = '00000000-0000-4000-8000-000000000002';
async function setup() {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE orbit_test;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);`);
  await db.exec(await readFile(new URL('../lib/server/postgres-workspace.sql', import.meta.url), 'utf8'));
  await db.query('INSERT INTO auth.users VALUES ($1),($2)', [alice, bob]);
  await db.exec(`GRANT USAGE ON SCHEMA orbit_runtime TO orbit_test;
    GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA orbit_runtime TO orbit_test;
    SET ROLE orbit_test;`);
  const repository = new PostgresWorkspaceRepository(db as unknown as TransactionalSql);
  return {db, repository};
}
function attempt(id: string, at = '2026-10-15T09:00:00Z') {
  return {id, provider: 'leetcode' as const, providerId: id, problemUrl: 'https://leetcode.com/problems/two-sum/', title: 'Two Sum', verdict: 'Accepted', timestamp: at, language: 'cpp', assistance: 'Unknown'};
}

test('Postgres preserves every collection, sealed metadata, user editorial and unknown fields', async () => {
  const {db, repository} = await setup();
  try {
    const state = initialWorkspace();
    state._credentials = {gemini: 'sealed-test-value-not-a-key'};
    state._extensionDevices = [{id: 'device', extensionId: 'app.orbit.coding.companion.Extension', expiresAt: 99,extensionOrigin:'safari-web-extension://abcdef12-abcd-4abc-8abc-abcdef123456'}];
    state.chatTitles = {'chat:1': 'My name for this chat'};
    const generic = state as unknown as Record<string, unknown>;
    for (const kind of postgresCollectionKinds) generic[kind] = [{id: kind, endpoint: 'https://push.invalid/one', kind: 'problem', timestamp: '2026-10-15T00:00:00Z', notes: 'My own notes', editorial: {userEdited: true, code: 'int main() { return 0; }'}, futureField: {preserve: [1, 2]}}];
    assert.equal(await repository.initialize(alice, state), true);
    assert.deepEqual(await repository.load(alice), state);
    assert.equal(await repository.initialize(alice, initialWorkspace()), false);
    assert.deepEqual(await repository.load(alice), state);
    assert.equal(await repository.load(bob), null);
    assert.equal(await repository.readRevision(bob), null);
    await assert.rejects(repository.load('old-sites-owner'));
  } finally {await db.close();}
});

test('stale edits cannot overwrite progress or enqueue jobs; unchanged rows keep their versions', async () => {
  const {db, repository} = await setup();
  try {
    const state = initialWorkspace(); state.attempts = [attempt('a')];
    await repository.initialize(alice, state);
    const first = (await repository.load(alice))!, stale = (await repository.load(alice))!;
    first.settings.theme = 'dark';
    assert.equal(await repository.commit(alice, first, 1), true);
    stale.settings.theme = 'light';
    stale.jobs.push({id: 'stale-job', kind: 'sheets', payload: {}, status: 'pending', attempts: 0, nextAt: '2026-10-15T00:00:00Z'});
    assert.equal(await repository.commit(alice, stale, 1), false);
    const current = (await repository.load(alice))!;
    assert.equal(current.settings.theme, 'dark'); assert.equal(current.revision, 2); assert.equal(current.jobs.length, 0);
    await db.transaction(async tx => {
      await tx.query("SELECT set_config('orbit.owner_id',$1,true)", [alice]);
      assert.equal((await tx.query<{version: number}>("SELECT version FROM orbit_runtime.records WHERE kind='attempts'")).rows[0].version, 1);
    });
  } finally {await db.close();}
});

test('constraint failure rolls back root, deletions and jobs in one transaction', async () => {
  const {db, repository} = await setup();
  try {
    const state = initialWorkspace(); state.attempts = [attempt('a')];
    await repository.initialize(alice, state);
    const changed = (await repository.load(alice))!;
    const savedBefore = structuredClone(changed);
    changed.connections = [];
    changed.attempts.push({...attempt('b'), providerId: 'a'});
    changed.jobs.push({id: 'analysis-job', kind: 'sheets', payload: {}, status: 'pending', attempts: 0, nextAt: '2026-10-15T00:00:00Z'});
    await assert.rejects(repository.commit(alice, changed, 1));
    assert.deepEqual(await repository.load(alice), savedBefore);
    changed.attempts.pop();
    assert.equal(await repository.commit(alice, changed, 1), true);
    assert.equal((await repository.load(alice))!.connections.length, 0);
    assert.equal((await repository.load(alice))!.jobs.length, 1);
  } finally {await db.close();}
});

test('large unchanged history sends no record writes; one edit updates only its record',async t=>{
  const {db,repository}=await setup();
  try {
    const state=initialWorkspace();state.attempts=Array.from({length:2000},(_,i)=>attempt('history-'+i));
    await repository.initialize(alice,state);const calls:string[]=[];let returnedBytes=0;
    const tracked={transaction:async(run:Parameters<TransactionalSql['transaction']>[0])=>db.transaction(tx=>run({
      query:async<R>(sql:string,parameters?:unknown[])=>{calls.push(sql);const result=await tx.query<R>(sql,parameters);returnedBytes+=Buffer.byteLength(JSON.stringify(result.rows));return result;},
    }))} as TransactionalSql;
    const repo=new PostgresWorkspaceRepository(tracked),current=(await repo.load(alice))!;
    calls.length=0;returnedBytes=0;assert(await repo.commit(alice,current,1));
    assert.equal(calls.filter(sql=>/^INSERT INTO|^DELETE FROM/.test(sql)).length,0);
    assert(returnedBytes<1000,'An unchanged save must not download history to compare it.');
    const unchangedSaveBytes=returnedBytes;
    const edited=(await repo.load(alice))!;edited.attempts[123].verdict='Wrong Answer';
    calls.length=0;returnedBytes=0;assert(await repo.commit(alice,edited,2));
    assert.equal(calls.filter(sql=>/^INSERT INTO/.test(sql)).length,1);
    assert.equal(calls.filter(sql=>/^DELETE FROM/.test(sql)).length,0);
    assert(returnedBytes<1000,'A one-record edit must return only its identity, not every document.');
    t.diagnostic(JSON.stringify({historyRecords:2000,unchangedSaveReturnedJsonBytes:unchangedSaveBytes,oneRecordEditReturnedJsonBytes:returnedBytes}));
    await ownedTransaction(db as unknown as TransactionalSql,alice,async tx=>{
      const versions=(await tx.query<{version:number;n:number}>("SELECT version,count(*)::int AS n FROM orbit_runtime.records WHERE kind='attempts' GROUP BY version ORDER BY version")).rows;
      assert.deepEqual(versions,[{version:1,n:1999},{version:2,n:1}]);
    });
  }finally{await db.close();}
});

test('revision-checked snapshots avoid repeat downloads but see another process, isolate owners and detach mutations',async()=>{
  const {db,repository}=await setup();
  try {
    const state=initialWorkspace();state.attempts=[attempt('a'),attempt('b'),attempt('c')];
    await repository.initialize(alice,state);await repository.initialize(bob,initialWorkspace());
    let documentReads=0;
    const tracked={transaction:async(run:Parameters<TransactionalSql['transaction']>[0])=>db.transaction(tx=>run({
      query:async<R>(sql:string,parameters?:unknown[])=>{
        if(sql.startsWith('SELECT kind,id,position,version,data')||sql.startsWith('WITH known AS'))documentReads++;
        return tx.query<R>(sql,parameters);
      },
    }))} as TransactionalSql;
    const reader=new PostgresWorkspaceRepository(tracked);
    const first=(await reader.load(alice))!;first.attempts[0].title='Unsaved mutation';
    assert.equal((await reader.load(alice))!.attempts[0].title,'Two Sum');assert.equal(documentReads,1);
    const elsewhere=(await repository.load(alice))!;
    elsewhere.attempts=[elsewhere.attempts[2],elsewhere.attempts[0]];
    elsewhere.attempts.push(attempt('new'));elsewhere.settings.theme='dark';
    assert(await repository.commit(alice,elsewhere,1));
    const refreshed=(await reader.load(alice))!;
    assert.equal(refreshed.revision,2);assert.equal(refreshed.settings.theme,'dark');
    assert.deepEqual(refreshed.attempts.map(a=>a.id),['c','a','new']);assert.equal(documentReads,2);
    assert.equal((await reader.load(bob))!.attempts.length,0);assert.equal(documentReads,3);
    refreshed.settings.theme='light';assert(await reader.commit(alice,refreshed,2));
    refreshed.settings.theme='dark';
    assert.equal((await reader.load(alice))!.settings.theme,'light');assert.equal(documentReads,3);
    assert.equal((await repository.load(alice))!.settings.theme,'light');
  }finally{await db.close();}
});

test('delta reads detect a deleted and reinserted identity even when version and position are reused',async()=>{
  const {db,repository}=await setup();
  try{
    const state=initialWorkspace();state.attempts=[attempt('reused')];await repository.initialize(alice,state);
    assert.equal((await repository.load(alice))!.attempts[0].title,'Two Sum');
    const writer=new PostgresWorkspaceRepository(db as unknown as TransactionalSql);
    const removed=(await writer.load(alice))!;removed.attempts=[];assert(await writer.commit(alice,removed,1));
    const inserted=(await writer.load(alice))!;inserted.attempts=[{...attempt('reused'),title:'Replacement captured source'}];assert(await writer.commit(alice,inserted,2));
    const version=await ownedTransaction(db as unknown as TransactionalSql,alice,async tx=>(await tx.query<{version:number}>("SELECT version FROM orbit_runtime.records WHERE owner=$1 AND kind='attempts' AND id='reused'",[alice])).rows[0].version);
    assert.equal(version,1);
    const refreshed=(await repository.load(alice))!;assert.equal(refreshed.revision,3);assert.equal(refreshed.attempts[0].title,'Replacement captured source');
  }finally{await db.close();}
});

test('a writer cache tracks unknown new-row stamps so another process can remove or replace them safely',async()=>{
  const {db,repository}=await setup();
  try{
    const state=initialWorkspace();state.attempts=[attempt('original')];await repository.initialize(alice,state);
    const current=(await repository.load(alice))!;current.attempts.push(attempt('new'));assert(await repository.commit(alice,current,1));
    const writer=new PostgresWorkspaceRepository(db as unknown as TransactionalSql),other=(await writer.load(alice))!;
    other.attempts=other.attempts.filter(a=>a.id!=='new');other.attempts[0].verdict='Wrong Answer';assert(await writer.commit(alice,other,2));
    const refreshed=(await repository.load(alice))!;assert.deepEqual(refreshed.attempts.map(a=>a.id),['original']);assert.equal(refreshed.attempts[0].verdict,'Wrong Answer');
    refreshed.attempts[0].title='Unsaved';assert.equal((await repository.load(alice))!.attempts[0].title,'Two Sum');
  }finally{await db.close();}
});

test('failed delta reads retry without publishing partial state and keep identical IDs isolated by owner',async()=>{
  const {db,repository}=await setup();
  try{
    const a=initialWorkspace(),b=initialWorkspace();a.attempts=[attempt('same')];b.attempts=[{...attempt('same'),title:'Other owner'}];
    await repository.initialize(alice,a);await repository.initialize(bob,b);
    let fail=false,deltaReads=0;
    const tracked:TransactionalSql={transaction:run=>db.transaction(tx=>run({query:async<R>(sql:string,parameters?:unknown[])=>{
      const result=await tx.query<R>(sql,parameters);if(sql.startsWith('WITH known AS')){deltaReads++;if(fail){fail=false;throw new Error('Simulated connection failure');}}return result;
    }}))};
    const reader=new PostgresWorkspaceRepository(tracked);await reader.load(alice);await reader.load(bob);
    const edited=(await repository.load(alice))!;edited.attempts[0].title='Latest owner edit';assert(await repository.commit(alice,edited,1));
    fail=true;await assert.rejects(reader.load(alice),/Simulated connection failure/);
    assert.equal((await reader.load(alice))!.attempts[0].title,'Latest owner edit');assert.equal(deltaReads,2);
    assert.equal((await reader.load(bob))!.attempts[0].title,'Other owner');
  }finally{await db.close();}
});

test('metadata-only changes return no unchanged record bodies and a reordered collection matches a cold reader',async()=>{
  const {db,repository}=await setup();
  try{
    const state=initialWorkspace();state.attempts=[attempt('a'),attempt('b'),attempt('c')];await repository.initialize(alice,state);
    const returned:number[]=[];
    const tracked:TransactionalSql={transaction:run=>db.transaction(tx=>run({query:async<R>(sql:string,parameters?:unknown[])=>{
      const result=await tx.query<R>(sql,parameters);if(sql.startsWith('WITH known AS'))returned.push(result.rows.length);return result;
    }}))};
    const reader=new PostgresWorkspaceRepository(tracked);await reader.load(alice);
    const edited=(await repository.load(alice))!;edited.settings.theme='dark';assert(await repository.commit(alice,edited,1));
    assert.equal((await reader.load(alice))!.settings.theme,'dark');assert.deepEqual(returned,[0]);
    const reordered=(await repository.load(alice))!;reordered.attempts.reverse();assert(await repository.commit(alice,reordered,2));
    const actual=(await reader.load(alice))!,cold=(await new PostgresWorkspaceRepository(db as unknown as TransactionalSql).load(alice))!;
    assert.deepEqual(actual,cold);assert.deepEqual(actual.attempts.map(a=>a.id),['c','b','a']);
  }finally{await db.close();}
});

test('RLS denies unscoped and cross-owner writes even without a WHERE clause; browser roles have no access', async () => {
  const {db, repository} = await setup();
  try {
    await repository.initialize(alice, initialWorkspace());
    await repository.initialize(bob, initialWorkspace());
    assert.equal((await db.query('SELECT * FROM orbit_runtime.workspaces')).rows.length, 0);
    await db.transaction(async tx => {
      await tx.query("SELECT set_config('orbit.owner_id',$1,true)", [bob]);
      const rows = (await tx.query<{owner: string}>('SELECT * FROM orbit_runtime.workspaces')).rows;
      assert.deepEqual(rows.map(row => row.owner), [bob]);
    });
    await assert.rejects(db.transaction(async tx => {
      await tx.query("SELECT set_config('orbit.owner_id',$1,true)", [bob]);
      await tx.query("INSERT INTO orbit_runtime.records(owner,kind,id,position,data) VALUES($1,'jobs','forged',0,'{}')", [alice]);
    }));
    for (const role of ['anon', 'authenticated']) {
      await db.exec('RESET ROLE; SET ROLE '+role);
      await assert.rejects(db.query('SELECT * FROM orbit_runtime.workspaces'));
      await assert.rejects(db.query('SELECT * FROM orbit_runtime.records'));
    }
  } finally {await db.close();}
});

test('bounded history uses actual instants, breaks timestamp ties and cannot read another owner', async () => {
  const {db, repository} = await setup();
  try {
    const state = initialWorkspace(); state.attempts = [attempt('a'), attempt('b'), attempt('c', '2026-10-15T13:00:00+05:30')];
    await repository.initialize(alice, state);
    await repository.initialize(bob, initialWorkspace());
    const first = await repository.history(alice, 'attempts', {limit: 1});
    assert.equal(first.records[0].id, 'b'); assert.ok(first.next);
    const next = await repository.history(alice, 'attempts', {limit: 2, before: first.next});
    assert.deepEqual(next.records.map(row => row.id), ['a', 'c']); assert.equal(next.next, null);
    assert.equal((await repository.history(bob, 'attempts')).records.length, 0);
    await assert.rejects(repository.history(alice, 'attempts', {limit: 201}));
    await assert.rejects(repository.history(alice, 'attempts', {before: {at: 'bad', id: "' OR TRUE"}}));
  } finally {await db.close();}
});

test('activity restore rejects a newly captured day and stale activity without changing progress or jobs', async () => {
  const {db,repository} = await setup();
  try {
    await repository.initialize(alice,initialWorkspace());
    const state=(await repository.load(alice))!;
    const objects={get:async()=>null,putImmutable:async()=>{},removeReplay:async()=>{}};
    const replay=new PostgresReplayRepository(db as unknown as TransactionalSql,objects);
    const now=Date.parse('2026-10-15T10:00:00Z');
    const event={eventId:crypto.randomUUID(),deviceId:crypto.randomUUID(),episodeId:crypto.randomUUID(),sequence:0,
      provider:'leetcode',problemUrl:'https://leetcode.com/problems/two-sum/',title:'Two Sum',language:'cpp',
      occurredAt:new Date(now).toISOString(),activeMs:5000,kind:'focus',payload:{}};
    // Restore preparation saw no activity. Capture adds a day without changing the workspace revision.
    stageEditingActivityRestore(state,[],await repository.editingActivityVersions(alice));
    state.jobs.push({id:'restore-job',kind:'sheets',payload:{},status:'pending',attempts:0,nextAt:new Date(now).toISOString()});
    await replay.capture(alice,[event],now);
    assert.equal(await repository.commit(alice,state,1),false);
    assert.equal((await repository.load(alice))!.jobs.length,0);
    assert.equal(await repository.readRevision(alice),1);
    const old=await repository.editingActivityVersions(alice);
    await replay.capture(alice,[{...event,eventId:crypto.randomUUID(),sequence:1,occurredAt:new Date(now+5000).toISOString()}],now+5000);
    stageEditingActivityRestore(state,[],old);
    assert.equal(await repository.commit(alice,state,1),false);
    assert.equal((await repository.editingActivityRows(alice))[0].seconds,10);
    assert.deepEqual(await repository.editingActivityRows(bob),[]);

    stageEditingActivityRestore(state,[{day:'2026-10-14',seconds:3,intervals:[[1000,4000]]}],await repository.editingActivityVersions(alice));
    assert.equal(await repository.commit(alice,state,1),true);
    assert.deepEqual((await repository.editingActivityRows(alice)).map(({day,seconds})=>({day,seconds})),
      [{day:'2026-10-14',seconds:3},{day:'2026-10-15',seconds:0}]);
    assert.equal((await repository.load(alice))!.jobs.length,1);

    // A later invalid record rolls back both root and staged activity writes.
    const broken=(await repository.load(alice))!;
    broken.attempts=[attempt('a'),{...attempt('b'),providerId:'a'}];
    stageEditingActivityRestore(broken,[],await repository.editingActivityVersions(alice));
    await assert.rejects(repository.commit(alice,broken,2));
    assert.equal(await repository.readRevision(alice),2);
    assert.equal((await repository.editingActivityRows(alice))[0].seconds,3);
    await ownedTransaction(db as unknown as TransactionalSql,bob,async tx=>{
      assert.equal((await tx.query('SELECT * FROM orbit_runtime.editing_activity')).rows.length,0);
    });
  } finally {await db.close();}
});

test('only one active timer is allowed and source JSON is not mutated by commit', async () => {
  const {db, repository} = await setup();
  try {
    const state = initialWorkspace();
    state.sessions = [{id: 'one', startedAt: '2026-10-15T00:00:00Z'}, {id: 'two', startedAt: '2026-10-15T00:00:00Z'}] as Workspace['sessions'];
    await assert.rejects(repository.initialize(alice, state));
    assert.equal(await repository.load(alice), null);
    state.sessions.pop(); await repository.initialize(alice, state);
    const before = structuredClone(state); await repository.commit(alice, state, 1);
    assert.deepEqual(state, before);
    assert.equal((await repository.load(alice))!.revision, 2);
  } finally {await db.close();}
});

test('capture receipt is private and follows only committed attempt revisions',async()=>{
 const {db,repository}=await setup();
 const sql=db as unknown as TransactionalSql;
 try{
  const first=attempt('a'),fingerprint=await captureFingerprint(first);
  const state=initialWorkspace();
  state.attempts=[first];
  Object.assign(state,{[captureReceiptKey]:{version:1,revision:state.revision,digest:fingerprint.digest,attemptId:first.id}});
  assert(await repository.initialize(alice,state));
  assert.equal(await repository.hasCaptureReceipt(alice,fingerprint),false,'initialization must drop injected receipts');

  const changed=(await repository.load(alice))!;
  changed.attempts.push({...first,id:'conflicting'});
  stageCaptureReceipt(changed,alice,{attemptId:first.id,digest:fingerprint.digest});
  await assert.rejects(repository.commit(alice,changed,1));
  assert.equal(await repository.hasCaptureReceipt(alice,fingerprint),false,'a failed transaction must not publish a receipt');

  changed.attempts.pop();
  assert(await repository.commit(alice,changed,1));
  assert.equal(await repository.hasCaptureReceipt(alice,fingerprint),false,'a later reuse of failed state must not publish an old receipt');

  const current=(await repository.load(alice))!;
  current.attempts[0].verdict='OK';
  stageCaptureReceipt(current,alice,{attemptId:first.id,digest:fingerprint.digest});
  assert(await repository.commit(alice,current,2));
  assert.equal(await repository.hasCaptureReceipt(alice,fingerprint),true);
  assert.equal(await repository.hasCaptureReceipt(bob,fingerprint),false);
  assert.equal(Object.hasOwn((await repository.load(alice))!,captureReceiptKey),false);
  assert.equal(Object.hasOwn((await new PostgresWorkspaceRepository(sql).load(alice))!,captureReceiptKey),false);
  assert.equal(Object.hasOwn((await readPostgresSnapshot(sql,alice))!.root.metadata,captureReceiptKey),false);

  const stale=(await repository.load(alice))!;
  stageCaptureReceipt(stale,alice,{attemptId:first.id,digest:fingerprint.digest});
  assert.equal(await repository.commit(alice,stale,2),false);
  await ownedTransaction(sql,alice,tx=>tx.query('UPDATE orbit_runtime.workspaces SET revision=revision+1 WHERE owner=$1',[alice]));
  assert.equal(await repository.hasCaptureReceipt(alice,fingerprint),false,'a narrow revision bump must invalidate the receipt');

  const next=(await repository.load(alice))!;
  Object.assign(next,{[captureReceiptKey]:{version:1,revision:next.revision+1,digest:fingerprint.digest,attemptId:first.id}});
  assert(await repository.commit(alice,next,4));
  assert.equal(await repository.hasCaptureReceipt(alice,fingerprint),false,'ordinary mutations must not inject receipts');
 }finally{await db.close();}
});
