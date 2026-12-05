import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createMigrationArchive,readMigrationArchive} from '../scripts/migration-archive.mjs';
import {readD1Snapshot} from '../scripts/migration-d1.mjs';
import {canonical} from '../lib/server/migration-snapshot.ts';
import {importMigrationArchive,readPostgresSnapshot,verifyMigrationArchive} from '../lib/server/postgres-migration.ts';
import {ownedTransaction} from '../lib/server/postgres-repository.ts';
import {migrationFixture,targetOwner} from './fixtures/migration-storage.ts';

test('recovery recognizes the exact optional usage schema and never resets existing counters',async()=>{
 const f=await migrationFixture();
 try{
  await f.db.exec('RESET ROLE');
  await f.db.exec((await readFile('lib/server/postgres-transfer-usage.sql','utf8')).replaceAll('orbit_app','orbit_test'));
  await f.db.exec('SET ROLE orbit_test');
  const directory=join(f.directory,'archive');
  await createMigrationArchive({directory,readSnapshot:()=>readD1Snapshot(f.path),readObject:async(key:string)=>f.sourceValues.get(key)||null});
  const archive=await readMigrationArchive(directory);
  await importMigrationArchive({db:f.sql,objects:f.objects,archive,targetOwner});
  const before=await readPostgresSnapshot(f.sql,targetOwner);
  await ownedTransaction(f.sql,targetOwner,tx=>tx.query(`INSERT INTO orbit_runtime.transfer_usage(owner,period,process_id,returned_bytes,queries,transactions)
   VALUES($1,'2026-11-01','00000000-0000-4000-8000-000000000099',53000000,30,10)`,[targetOwner]));
  assert.equal(canonical(await readPostgresSnapshot(f.sql,targetOwner)),canonical(before),'Aggregate accounting is operational data, not learning evidence');
  await verifyMigrationArchive({db:f.sql,objects:f.objects,archive,targetOwner});
  await importMigrationArchive({db:f.sql,objects:f.objects,archive,targetOwner});
  const rows=await ownedTransaction(f.sql,targetOwner,tx=>tx.query<{returned_bytes:string;queries:string;transactions:string}>('SELECT returned_bytes::text,queries::text,transactions::text FROM orbit_runtime.transfer_usage WHERE owner=$1',[targetOwner]));
  assert.deepEqual(rows.rows,[{returned_bytes:'53000000',queries:'30',transactions:'10'}]);
  assert(!JSON.stringify(before).includes('returned_bytes'),'The learning archive does not pretend to be a usage-ledger backup');
  await f.db.exec('RESET ROLE; ALTER TABLE orbit_runtime.transfer_usage ADD COLUMN unrecognized text; SET ROLE orbit_test');
  await assert.rejects(readPostgresSnapshot(f.sql,targetOwner),/Unrecognized independent archive schema/);
 }finally{await f.close();}
});
