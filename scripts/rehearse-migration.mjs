import {PGlite} from '@electric-sql/pglite';
import {readFile,writeFile} from 'node:fs/promises';
import {readMigrationArchive} from './migration-archive.mjs';
import {importMigrationArchive,verifyMigrationArchive} from '../lib/server/postgres-migration.ts';
import {digest} from '../lib/server/migration-snapshot.ts';
import {ownedObjectKey} from '../lib/server/private-objects.ts';

// Explicitly a local disposable engine, not the user's Supabase project or Auth.
// No environment secrets are read. No provider request, schema push or source write.
let db;
try {
  const [directory,report,...extra]=process.argv.slice(2);if(!directory||!report||extra.length)throw new Error('Arguments required.');
  const archive=await readMigrationArchive(directory),owner='00000000-0000-4000-8000-000000000001';
  globalThis.fetch=async()=>{throw new Error('Network is disabled during the local rehearsal.');};
  db=new PGlite();
  await db.exec('CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE orbit_rehearsal;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY)');
  await db.exec(await readFile(new URL('../lib/server/postgres-workspace.sql',import.meta.url),'utf8'));
  await db.query('INSERT INTO auth.users VALUES($1)',[owner]);
  await db.exec('GRANT USAGE ON SCHEMA orbit_runtime TO orbit_rehearsal;GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA orbit_runtime TO orbit_rehearsal;SET ROLE orbit_rehearsal');
  const values=new Map(),objects={get:async(owner,key)=>{ownedObjectKey(owner,key);return values.get(key)||null;},
    putImmutable:async(owner,key,bytes)=>{ownedObjectKey(owner,key);const old=values.get(key);if(old&&digest(old)!==digest(bytes))throw new Error('Immutable conflict');values.set(key,new Uint8Array(bytes));},
    removeReplay:async()=>{throw new Error('Deletion is disabled during the local rehearsal.');}};
  const imported=await importMigrationArchive({db,objects,archive,targetOwner:owner});
  const verified=await verifyMigrationArchive({db,objects,archive,targetOwner:owner});
  const retry=await importMigrationArchive({db,objects,archive,targetOwner:owner});
  const result={format:'orbit-migration-rehearsal',version:1,createdAt:new Date().toISOString(),archiveSha256:archive.archiveSha256,
    engine:'local-pglite',networkDisabled:true,liveTargetTouched:false,verifiedRealAuth:false,
    ...verified,firstImport:imported.result,retry:retry.result,discardedLeases:imported.discardedLeases};
  await writeFile(report,JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log(JSON.stringify({records:verified.records,replayEvents:verified.replayEvents,objects:verified.objects,recordsVerified:true,objectBytesVerified:true,retry:retry.result,readyForCutover:false}));
} catch {
  console.error('Local migration rehearsal failed. Check the private archive, schema and a new report path. No live destination or source records were written.');
  process.exitCode=1;
} finally {await db?.close();}
