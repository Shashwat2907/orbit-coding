import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {PostgresWorkspaceRepository,type TransactionalSql} from '../lib/server/postgres-repository.ts';
import {PostgresReplayRepository,ReplayError} from '../lib/server/postgres-replay.ts';
import {ownedTransaction} from '../lib/server/postgres-repository.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {ownedObjectKey,type PrivateObjects} from '../lib/server/private-objects.ts';
import {replayFrames,editBetween} from '../shared/replay.mjs';
const owner='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
const device='d0000000-0000-4000-8000-000000000001',episode='e0000000-0000-4000-8000-000000000001';
const url='https://leetcode.com/problems/two-sum/',now=Date.parse('2026-10-15T08:00:00Z');
function event(sequence:number){return {eventId:crypto.randomUUID(),deviceId:device,episodeId:episode,sequence,provider:'leetcode',problemUrl:url,title:'Two Sum',language:'cpp',occurredAt:new Date(now-10000+sequence*2000).toISOString(),activeMs:5000,engagedMs:5000,kind:'focus',payload:{}};}
async function fixture(){
  const db=new PGlite();await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE orbit_test; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);');
  await db.exec(await readFile(new URL('../lib/server/postgres-workspace.sql',import.meta.url),'utf8'));
  await db.query('INSERT INTO auth.users VALUES($1),($2)',[owner,other]);
  await db.exec('GRANT USAGE ON SCHEMA orbit_runtime TO orbit_test; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA orbit_runtime TO orbit_test; SET ROLE orbit_test;');
  const sql=db as unknown as TransactionalSql,workspaces=new PostgresWorkspaceRepository(sql);await workspaces.initialize(owner,initialWorkspace());await workspaces.initialize(other,initialWorkspace());
  const values=new Map<string,Uint8Array>(),state={failDelete:false,failUpload:false};
  const objects:PrivateObjects={async get(owner,key){ownedObjectKey(owner,key);return values.get(key)||null;},async putImmutable(owner,key,bytes){ownedObjectKey(owner,key);if(state.failUpload)throw new Error('storage offline');if(values.has(key))assert.deepEqual(values.get(key),bytes);values.set(key,bytes);},async removeReplay(owner,keys){if(state.failDelete)throw new Error('delete offline');for(const key of keys){ownedObjectKey(owner,key);assert.ok(key.startsWith(owner+'/replay/'));values.delete(key);}}};
  return {db,sql,objects,values,state,replay:new PostgresReplayRepository(sql,objects)};
}
test('retention retries a concurrent root revision conflict without rerunning provider work or deleting submitted code',async()=>{
 const f=await fixture();try{
  const captured={...event(0),kind:'checkpoint',payload:{code:'int x = 1;'}};await f.replay.capture(owner,[captured],now);
  let conflicts=0;
  const guarded:TransactionalSql={transaction:run=>f.sql.transaction(tx=>run({query:async<T>(sql:string,args?:unknown[])=>{
   if(sql.includes('SELECT revision FROM orbit_runtime.workspaces')&&sql.includes('FOR UPDATE')&&conflicts++===0)throw Object.assign(new Error('Concurrent fixture revision'),{code:'40001'});
   return tx.query<T>(sql,args);
  }}))};
  const replay=new PostgresReplayRepository(guarded,f.objects);
  assert.equal(await replay.expire(owner,now+91*86400000),1);assert(conflicts>=2);
 }finally{await f.db.close();}
});
test('Postgres capture replays out-of-order edits and deduplicates time across retries',async()=>{
  const f=await fixture();try{
    const first={...event(0),kind:'checkpoint',payload:{code:'int x = 1;'}},second={...event(1),kind:'edit',payload:editBetween('int x = 1;','int x = 2;',0)};
    await f.replay.capture(owner,[second,first],now);await f.replay.capture(owner,[first,second],now);
    const replay=await f.replay.replay(owner,url,episode,0,now);assert.equal(replay.events.length,2);assert.equal(replayFrames(replay.events).at(-1).code,'int x = 2;');
    assert.equal((await f.replay.activity(owner,'2026-10-15')).seconds,7);
    assert.equal((await f.replay.replay(other,url,episode,0,now)).events.length,0);
    assert.equal((await f.replay.replay(owner,'https://leetcode.com/problems/three-sum/',episode,0,now)).events.length,0);
    await assert.rejects(f.replay.capture(owner,[{...first,payload:{code:'changed'}}],now),/reused/);
    await assert.rejects(f.replay.capture(owner,[{...first,eventId:crypto.randomUUID()}],now));
    assert.equal((await f.replay.activity(owner,'2026-10-15')).seconds,7);
  }finally{await f.db.close();}
});

test('retained replay selection, submission cutoffs and sequence pages do not substitute later work',async()=>{
  const f=await fixture();try{
    const events=Array.from({length:501},(_,sequence)=>({...event(sequence),activeMs:0,engagedMs:0,occurredAt:new Date(now-600000+sequence*1000).toISOString(),kind:'checkpoint',payload:{code:'// '+sequence}}));
    for(let i=0;i<events.length;i+=200)await f.replay.capture(owner,events.slice(i,i+200),now);
    const first=await f.replay.replay(owner,url,episode,0,now);assert.equal(first.events.length,500);assert.equal(first.next,500);
    const next=await f.replay.replay(owner,url,episode,first.next!,now);assert.deepEqual(next.events.map(e=>e.sequence),[500]);assert.equal(next.next,null);
    const cutoff=await f.replay.replay(owner,url,episode,0,now,events[1].occurredAt);assert.deepEqual(cutoff.events.map(e=>e.sequence),[0,1]);
    for(let i=0;i<31;i++)await f.replay.capture(owner,[{...event(0),eventId:crypto.randomUUID(),episodeId:crypto.randomUUID(),occurredAt:new Date(now-1000+i).toISOString(),activeMs:0,kind:'checkpoint',payload:{code:'// later'}}],now);
    assert.equal((await f.replay.periods(owner,url,undefined,now)).length,30);
    const selected=await f.replay.periods(owner,url,episode,now);assert.equal(selected.length,31);assert.equal(selected.find(p=>p.id===episode)?.sourceEvents,501);
    assert.equal((await f.replay.periods(other,url,episode,now)).length,0);
    assert.equal((await f.replay.periods(owner,'https://leetcode.com/problems/three-sum/',episode,now)).length,0);
  }finally{await f.db.close();}
});

test('private replay deletion survives storage failure and cannot be recreated by queued extension retries',async()=>{
  const f=await fixture();try{
    const captured=event(0);await f.replay.capture(owner,[captured],now);
    const submitted=owner+'/attempts/keep.txt';f.values.set(submitted,new TextEncoder().encode('submitted code'));
    f.state.failDelete=true;
    await assert.rejects(f.replay.deleteEpisode(owner,episode,false,now),error=>error instanceof ReplayError&&error.status===503);
    assert.equal((await f.replay.periods(owner,url,episode,now)).length,0);
    assert.equal((await f.replay.activity(owner,'2026-10-15')).seconds,5);
    assert.equal(await ownedTransaction(f.sql,owner,async tx=>(await tx.query('SELECT * FROM orbit_runtime.replay_deletions')).rows.length),1);
    const before=f.values.size;
    assert.deepEqual((await f.replay.capture(owner,[captured],now)).acknowledged,[captured.eventId]);assert.equal(f.values.size,before);
    f.state.failDelete=false;
    await new PostgresReplayRepository(f.sql,f.objects).flushDeletions(owner);
    assert.deepEqual([...f.values.keys()],[submitted]);
    assert.equal(await ownedTransaction(f.sql,owner,async tx=>(await tx.query('SELECT * FROM orbit_runtime.replay_deletions')).rows.length),0);
  }finally{await f.db.close();}
});

test('activity correction preserves remaining captured periods and rejects incomplete old-day reconstruction',async()=>{
  const f=await fixture();try{
    const first=event(0),second={...event(1),episodeId:crypto.randomUUID(),sequence:0};
    await f.replay.capture(owner,[first,second],now);assert.equal((await f.replay.activity(owner,'2026-10-15')).seconds,7);
    assert.deepEqual(await f.replay.deleteEpisode(other,episode,true,now),{deleted:0});
    assert.equal((await f.replay.replay(owner,url,episode,0,now)).events.length,1);
    assert.deepEqual(await f.replay.deleteEpisode(owner,episode,true,now),{deleted:1});
    assert.equal((await f.replay.activity(owner,'2026-10-15')).seconds,5);
    await f.replay.deleteEpisode(owner,second.episodeId,true,now);assert.equal((await f.replay.activity(owner,'2026-10-15')).seconds,0);
    const old={...event(0),eventId:crypto.randomUUID(),episodeId:crypto.randomUUID(),occurredAt:new Date(now-89.5*86400000).toISOString()};
    await f.replay.capture(owner,[old],now);
    await assert.rejects(f.replay.deleteEpisode(owner,old.episodeId,true,now),error=>error instanceof ReplayError&&error.status===400);
    assert.equal((await f.replay.replay(owner,url,old.episodeId,0,now)).events.length,1);
  }finally{await f.db.close();}
});

test('a recording deleted during an in-flight upload stays deleted and the late file is purged',async()=>{
  const f=await fixture();try{
    await f.replay.capture(owner,[event(0)],now);
    const upload=f.objects.putImmutable.bind(f.objects);
    f.objects.putImmutable=async(user,key,bytes,type)=>{
      await upload(user,key,bytes,type);
      await f.replay.deleteEpisode(user,episode,false,now);
    };
    const late=event(1);const result=await f.replay.capture(owner,[late],now);
    assert.deepEqual(result.acknowledged,[late.eventId]);assert.equal(f.values.size,0);
    assert.equal((await f.replay.replay(owner,url,episode,0,now)).events.length,0);
    assert.equal(await ownedTransaction(f.sql,owner,async tx=>(await tx.query('SELECT * FROM orbit_runtime.replay_deletions')).rows.length),0);
  }finally{await f.db.close();}
});

test('one recording cannot mix sources from different problems or devices',async()=>{
  const f=await fixture();try{
    await f.replay.capture(owner,[event(0)],now);
    await assert.rejects(f.replay.capture(owner,[{...event(1),problemUrl:'https://leetcode.com/problems/three-sum/'}],now),/another device or problem/);
    await assert.rejects(f.replay.capture(owner,[{...event(1),deviceId:crypto.randomUUID()}],now),/another device or problem/);
    assert.equal((await f.replay.replay(owner,url,episode,0,now)).events.length,1);
  }finally{await f.db.close();}
});

test('a conflicting event rolls back a whole metadata batch without inflating time, and a clean retry settles once',async()=>{
 const f=await fixture();try{
  const original=event(0),fresh=event(1);await f.replay.capture(owner,[original],now);
  const reused={...event(2),sequence:0};
  await assert.rejects(f.replay.capture(owner,[fresh,reused],now));
  assert.equal((await f.replay.replay(owner,url,episode,0,now)).events.length,1);
  assert.equal((await f.replay.activity(owner,'2026-10-15')).seconds,5);
  await f.replay.capture(owner,[fresh,fresh],now);assert.equal((await f.replay.replay(owner,url,episode,0,now)).events.length,2);
  await assert.rejects(f.replay.capture(owner,[event(3),{...fresh,title:'reused ID changed'}],now),/reused/);
  assert.equal((await f.replay.replay(owner,url,episode,0,now)).events.length,2);
 }finally{await f.db.close();}
});
test('capture rejects bad clocks, expired input and unavailable source storage without acknowledging new rows',async()=>{
  const f=await fixture();try{
    await assert.rejects(f.replay.capture(owner,[{...event(0),occurredAt:new Date(now+301000).toISOString()}],now),/clock/);
    await f.replay.capture(owner,[{...event(0),occurredAt:new Date(now-91*86400000).toISOString()}],now);assert.equal(f.values.size,0);
    f.state.failUpload=true;await assert.rejects(f.replay.capture(owner,[event(0)],now),/offline/);
    assert.equal((await f.replay.replay(owner,url,episode,0,now)).events.length,0);assert.equal((await f.replay.activity(owner,'2026-10-15')).seconds,0);
  }finally{await f.db.close();}
});
test('retention retries failed object deletion and preserves historical activity totals',async()=>{
  const f=await fixture();try{
    await f.replay.capture(owner,[event(0)],now);
    const future=now+91*86400000;f.state.failDelete=true;await assert.rejects(f.replay.expire(owner,future),/offline/);assert.equal(f.values.size,1);
    f.state.failDelete=false;assert.equal(await f.replay.expire(owner,future),1);assert.equal(f.values.size,0);
    assert.equal((await f.replay.activity(owner,'2026-10-15')).seconds,5);assert.equal(await f.replay.expire(owner,future),0);
  }finally{await f.db.close();}
});
test('damaged or missing replay source is reported instead of silently returning incomplete replay',async()=>{
  const f=await fixture();try{
    await f.replay.capture(owner,[event(0)],now);const key=[...f.values.keys()][0];f.values.set(key,new Uint8Array([1]));
    await assert.rejects(f.replay.replay(owner,url,episode,0,now),/damaged/);f.values.delete(key);await assert.rejects(f.replay.replay(owner,url,episode,0,now),/missing/);
  }finally{await f.db.close();}
});
test('sync leases enforce exclusivity and token-checked release for each owner',async()=>{
  const f=await fixture();try{
    const first=await f.replay.acquireLease(owner,now);assert.ok(first);assert.equal(await f.replay.acquireLease(owner,now+1),null);
    assert.ok(await f.replay.acquireLease(other,now));const next=await f.replay.acquireLease(owner,now+600001);assert.ok(next);assert.notEqual(next,first);
    await f.replay.releaseLease(owner,first);assert.equal(await f.replay.acquireLease(owner,now+600002),null);
    await f.replay.releaseLease(owner,next);assert.ok(await f.replay.acquireLease(owner,now+600003));
  }finally{await f.db.close();}
});

test('a timed-out batch retry acknowledges saved bytes even while object storage is unavailable',async()=>{
 const f=await fixture();try{
  const events=[event(0),event(1)];await f.replay.capture(owner,events,now);f.state.failUpload=true;
  const result=await f.replay.capture(owner,events,now);assert.deepEqual(result.acknowledged,events.map(e=>e.eventId));
  await assert.rejects(f.replay.capture(owner,[{...events[0],activeMs:1000}],now),/reused/);
  assert.equal((await f.replay.replay(owner,url,episode,0,now)).events.length,2);
 }finally{await f.db.close();}
});
