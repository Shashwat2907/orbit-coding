import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createPostgresConnection} from '../lib/server/postgres-connection.ts';
import {PostgresWorkspaceRepository} from '../lib/server/postgres-repository.ts';
import {readPostgresSnapshot} from '../lib/server/postgres-migration.ts';
import {canonical} from '../lib/server/migration-snapshot.ts';

// Actual optimistic-write acceptance with no product edits. One successful
// identical commit advances only the system revision; the stale writer loses.
// Run while the application/worker are paused, then take a fresh native backup.
let first,second,stage='configuration';
try {
 const [path,flag,...extra]=process.argv.slice(2);
 if(!path||flag!=='--advance-revision-only'||extra.length||process.env.ORBIT_WORKER_ENABLED!=='0')throw new Error('Explicit paused acceptance required.');
 const plan=JSON.parse(await readFile(path,'utf8')),owner=plan.targetOwner;
 assert.deepEqual((process.env.ORBIT_ALLOWED_USER_IDS||'').split(',').map(v=>v.trim()).filter(Boolean),[owner]);
 first=createPostgresConnection(process.env);second=createPostgresConnection(process.env);
 stage='read';const before=await readPostgresSnapshot(first,owner);assert(before);
 const repo=new PostgresWorkspaceRepository(first),other=new PostgresWorkspaceRepository(second),state=await repo.load(owner);assert(state);
 stage='commits';const settled=await Promise.allSettled([repo.commit(owner,state,before.root.revision),other.commit(owner,structuredClone(state),before.root.revision)]);
 const failed=settled.find(item=>item.status==='rejected');if(failed)throw failed.reason;
 const result=settled.map(item=>item.value);
 stage='single-winner';
 assert.equal(result.filter(Boolean).length,1);const after=await readPostgresSnapshot(first,owner);
 const expected=structuredClone(before);expected.root.revision++;expected.root.metadata.revision=expected.root.revision;expected.root.updatedAt=after.root.updatedAt;
 stage='preservation';assert.equal(canonical(after),canonical(expected));
 console.log(JSON.stringify({independentPools:true,acceptedWriters:1,staleWritersRejected:1,
  revision:after.root.revision,allRecordDataAndVersionsPreserved:true,metadataPreserved:true,providerRequests:0}));
}catch(error){console.error(JSON.stringify({concurrentAcceptanceFailed:true,stage,errorType:error?.name,
 reason:error?.message==='Database request could not be completed. Please retry.'?'database-transport':
 error?.message==='Database role is not restricted to the Orbit server.'?'role-check':'acceptance-or-application',
 code:/^[A-Z0-9_]{2,64}$/.test(error?.code||'')?error.code:undefined}));process.exitCode=1;}
finally{await first?.close();await second?.close();}
