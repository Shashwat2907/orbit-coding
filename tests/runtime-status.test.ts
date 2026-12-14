import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';
import {moduleAt} from './fixtures/module-at.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {PostgresRuntimeValues} from '../lib/server/postgres-runtime-values.ts';
import {ownedTransaction,PostgresWorkspaceRepository} from '../lib/server/postgres-repository.ts';
import {PostgresStorageServices} from '../lib/server/postgres-storage.ts';
import {PostgresSyncLeases} from '../lib/server/postgres-sync-leases.ts';
import {postgresSyncPreflight} from '../lib/server/postgres-sync-preflight.ts';
import type {RuntimeValueKey} from '../lib/server/storage-types.ts';

test('native runtime values are owner-scoped, replaceable and restricted to known status/cache names',async()=>{
  const f=await learningStorage('postgres',initialWorkspace(),initialWorkspace());try{
    const values=new PostgresRuntimeValues(f.sql!);
    await values.write(alice,'speech-model',{fingerprint:'one-way-test-hash',model:'eligible-model',until:123});
    assert.equal(await values.read(bob,'speech-model'),null);
    await values.write(alice,'speech-model',{fingerprint:'updated-hash',model:'another-model',until:456});
    assert.deepEqual(await values.read(alice,'speech-model'),{fingerprint:'updated-hash',model:'another-model',until:456});
    await values.write(bob,'last-sync',{lastRun:'bob-only'});
    assert.equal(await values.read(alice,'last-sync'),null);
    assert.equal(await ownedTransaction(f.sql!,bob,async tx=>(await tx.query('SELECT * FROM orbit_runtime.runtime_values')).rows.length),1);
    await assert.rejects(values.write(alice,'arbitrary-key' as RuntimeValueKey,{}));
    await assert.rejects(values.write(alice,'last-sync','not an object'));
    await assert.rejects(values.write(alice,'last-sync',{text:'x'.repeat(1000001)}),/too large/);
  }finally{await f.close();}
});

test('native jobs route stores receipts per user and rejects legacy service headers and public probes',async()=>{
  const f=await learningStorage('postgres',initialWorkspace(),initialWorkspace());try{
    const storage=moduleAt<typeof import('../lib/server/storage-services-node.ts')>('lib/server/storage-services-node.ts',{
      './capture-receipt.ts':{},'./runtime-node.ts':{environment:()=>({})},'./postgres-connection.ts':{createPostgresConnection:()=>f.sql},
      './postgres-repository.ts':{PostgresWorkspaceRepository},'./private-objects.ts':{privateObjectsFromEnvironment:()=>f.objects},'./postgres-sync-preflight.ts':{postgresSyncPreflight},
      './postgres-storage.ts':{PostgresStorageServices},'./postgres-sync-leases.ts':{PostgresSyncLeases},'./postgres-runtime-values.ts':{PostgresRuntimeValues},'zod':{z},
    });
    let current:string|null=alice;const seen:string[]=[];
    class HttpError extends Error {status:number;constructor(status:number,text:string){super(text);this.status=status;}}
    const route=moduleAt<typeof import('../app/api/jobs/route.ts')>('app/api/jobs/route.ts',{
      '@/lib/server/http':{HttpError,owner:async()=>current,json:(v:unknown)=>Response.json(v),endpoint:async(run:()=>Promise<Response>)=>{
        try{return await run();}catch(error){return Response.json({error:String(error)},{status:error instanceof HttpError?error.status:400});}
      }},'@/lib/server/identity':{legacyServiceDispatch:false,getWorkspaceUser:async()=>current?{userId:current}:null},
      '@/lib/server/storage-services':storage,'@/lib/server/store':{initialWorkspace},
      '@/lib/server/synchronization':{synchronize:async(owner:string)=>{seen.push(owner);return {owner,changed:true};},synchronizeReminders:async(owner:string)=>{seen.push(owner);return {owner,reminders:true};}},
      '@/lib/server/providers':{refreshProvider:()=>{throw new Error('Public account probe must not run in the native app.');}},
    });
    const first=await route.POST(new Request('http://orbit.invalid/api/jobs?probe=1',{method:'POST'}));assert.equal(first.status,200);
    const saved=await first.json();assert.deepEqual(seen,[alice]);
    current=bob;assert.deepEqual(await (await route.GET(new Request('http://orbit.invalid/api/jobs'))).json(),{lastRun:null});
    assert.equal((await route.POST(new Request('http://orbit.invalid/api/jobs?mode=reminders',{method:'POST'}))).status,200);
    assert.deepEqual(seen,[alice,bob]);
    current=alice;
    await storage.writeRuntimeValue(alice,'worker-status',{status:'completed',nextRun:'2099-01-01T00:00:00.000Z'});
    assert.equal(z.object({status:z.string()}).parse(await (await route.GET(new Request('http://orbit.invalid/api/jobs?mode=worker'))).json()).status,'completed');
    current=bob;assert.deepEqual(await (await route.GET(new Request('http://orbit.invalid/api/jobs?mode=worker'))).json(),{lastRun:null,status:'not_observed'});current=alice;
    const latest=await (await route.GET(new Request('http://orbit.invalid/api/jobs'))).json();
    const {ok,...receipt}=z.object({ok:z.literal(true)}).passthrough().parse(saved);assert.equal(ok,true);
    assert.deepEqual(latest,receipt);
    assert.deepEqual(await (await route.GET(new Request('http://orbit.invalid/api/jobs?mode=reminders'))).json(),{lastRun:null});
    current=null;
    const forged=new Request('http://orbit.invalid/api/jobs',{method:'POST',headers:{'X-Orbit-Service':'1','oai-authenticated-user-id':alice}});
    assert.equal((await route.POST(forged)).status,401);
    await assert.rejects(storage.jobOwners(null),/authorization/);
    assert.throws(()=>storage.readRuntimeValue(null,'last-sync'),/authorization/);
  }finally{await f.close();}
});
