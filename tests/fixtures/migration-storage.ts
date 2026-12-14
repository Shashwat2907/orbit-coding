import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {collections,splitWorkspace} from '../../lib/server/records.ts';
import {initialWorkspace} from '../../lib/server/initial-workspace-node.ts';
import {digest} from '../../lib/server/migration-snapshot.ts';
import {ownedObjectKey,type PrivateObjects} from '../../lib/server/private-objects.ts';
import type {TransactionalSql} from '../../lib/server/postgres-repository.ts';
export const targetOwner='00000000-0000-4000-8000-000000000001',otherOwner='00000000-0000-4000-8000-000000000002';
export const legacyOwner='legacy-private-owner';
export async function migrationFixture() {
  const directory=await mkdtemp(join(tmpdir(),'orbit-migration-')),path=join(directory,'source.sqlite');
  const sqlite=new DatabaseSync(path);sqlite.exec('PRAGMA foreign_keys=ON');
  for(const name of (await readdir('drizzle')).filter(name=>name.endsWith('.sql')).sort())sqlite.exec(await readFile('drizzle/'+name,'utf8'));
  const at='2026-10-15T09:00:00.123Z',sourceKey=legacyOwner+'/attempts/code.txt',eventKey=legacyOwner+'/replay/event.json';
  const sourceValues=new Map<string,Uint8Array>([[sourceKey,Buffer.from('int sum(int a,int b){return a+b;}\n')]]);
  const event={eventId:randomUUID(),deviceId:randomUUID(),episodeId:randomUUID(),sequence:0,provider:'leetcode',problemUrl:'https://leetcode.com/problems/two-sum/',title:'Two Sum',language:'cpp',occurredAt:at,activeMs:3000,engagedMs:4000,kind:'checkpoint',payload:{code:'int sum(int a,int b){return a+b;}\n'}};
  const replay=Buffer.from(JSON.stringify(event));sourceValues.set(eventKey,replay);
  const {metadata}=splitWorkspace(initialWorkspace());
  Object.assign(metadata,{revision:8,_credentials:{GEMINI_API_KEY:'sealed-private-fixture',CODEFORCES_API_SECRET:'sealed-other-fixture'},_extensionDevices:[{id:event.deviceId,extensionId:'local-fixture',expiresAt:1}],
    customFutureField:{keep:[1,2]},chatTitles:{'chat:1':'My title'},privateText:'My private history'});
  sqlite.prepare('INSERT INTO workspaces(owner,revision,data,updated_at,storage_version,write_token) VALUES(?,?,?,?,2,?)').run(legacyOwner,8,JSON.stringify(metadata),at,'old-write-token');
  for(const [kind,table] of Object.entries(collections)) {
    const data={id:kind,endpoint:'https://push.invalid/example',kind:'problem',timestamp:at,endedAt:at,provider:'leetcode',providerId:'777',
      title:'Two Sum',url:event.problemUrl,problemUrl:event.problemUrl,notes:'My private notes',futureField:{nested:{codeKey:sourceKey}},
      editorialEdits:{attempt:{text:'My edited editorial',version:3,updatedAt:at}}};
    sqlite.prepare(`INSERT INTO "${table}"(owner,id,version,position,data,updated_at) VALUES(?,?,?,?,?,?)`).run(legacyOwner,kind,4,2,JSON.stringify(data),at);
  }
  sqlite.prepare(`INSERT INTO editor_events(owner,id,device_id,episode_id,sequence,problem_identity,problem_url,provider,occurred_at,active_ms,engaged_ms,kind,object_key,content_hash,expires_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(legacyOwner,event.eventId,event.deviceId,event.episodeId,0,'leetcode:two-sum',event.problemUrl,'leetcode',at,3000,4000,'checkpoint',eventKey,digest(replay),'2027-01-13T09:00:00.123Z');
  sqlite.prepare('INSERT INTO editing_activity(owner,day,version,seconds,intervals) VALUES(?,?,?,?,?)').run(legacyOwner,'2026-10-15',7,3,'[[1792054800000,1792054803000]]');
  sqlite.prepare('INSERT INTO sync_leases(owner,token,expires_at) VALUES(?,?,?)').run(legacyOwner,'old-lease-token',at);
  const db=new PGlite();await db.exec('CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE orbit_test;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY)');
  await db.exec(await readFile('lib/server/postgres-workspace.sql','utf8'));
  await db.query('INSERT INTO auth.users VALUES($1),($2)',[targetOwner,otherOwner]);
  await db.exec('GRANT USAGE ON SCHEMA orbit_runtime TO orbit_test;GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA orbit_runtime TO orbit_test;SET ROLE orbit_test');
  const values=new Map<string,Uint8Array>();let uploads=0,failAfter=Infinity;
  const objects:PrivateObjects={get:async(owner,key)=>{ownedObjectKey(owner,key);return values.get(key)||null;},
    putImmutable:async(owner,key,bytes)=>{ownedObjectKey(owner,key);if(++uploads>failAfter)throw new Error('Interrupted copy');const old=values.get(key);if(old&&digest(old)!==digest(bytes))throw new Error('Immutable conflict');values.set(key,new Uint8Array(bytes));},
    removeReplay:async(owner,keys)=>{for(const key of keys){ownedObjectKey(owner,key);if(!key.startsWith(owner+'/replay/'))throw new Error('Wrong file type');values.delete(key);}}};
  return {directory,path,sqlite,db,sql:db as unknown as TransactionalSql,objects,values,sourceValues,event,sourceKey,eventKey,
    uploadCount:()=>uploads,interrupt:()=>{failAfter=uploads+1;},resume:()=>{failAfter=Infinity;},
    close:async()=>{sqlite.close();await db.close();await rm(directory,{recursive:true,force:true});}};
}
