import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readD1Snapshot} from '../scripts/migration-d1.mjs';
import {legacySheetMapping,attachMigratedSheetMapping,sourceWithSheetMapping} from '../lib/server/migration-sheet-mapping.ts';
import {migrationFixture,targetOwner} from './fixtures/migration-storage.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {PostgresWorkspaceRepository} from '../lib/server/postgres-repository.ts';
import {readPostgresSnapshot} from '../lib/server/postgres-migration.ts';
import {canonical,destinationSnapshot} from '../lib/server/migration-snapshot.ts';

const ids={webSpreadsheetId:'w'.repeat(25),dsaSpreadsheetId:'d'.repeat(25)};
test('legacy mapping requires matching source IDs and rows and preserves original baselines',async()=>{
 const f=await migrationFixture();try{
  const snapshot=readD1Snapshot(f.path);
  snapshot.records.find(row=>row.kind==='tasks')!.data.sourceRow=10;
  snapshot.records.find(row=>row.kind==='problems')!.data.sourceRow=20;
  const seed={tasks:[{id:'tasks',date:'2026-10-15',dateDerived:true,sourceRow:10}],problems:[{id:'problems',sourceRow:20,difficulty:'Medium',pattern:'Window',revision:'Yes',assistance:'Partial'}],checks:[{id:'checks'}]};
  const mapping=legacySheetMapping(snapshot,seed,ids);
  assert.equal(mapping.taskOrigins.tasks.dateDerived,true);assert.equal(mapping.problemOrigins.problems.difficulty,'Medium');assert.equal(mapping.checkRows.checks,7);
  const changed=structuredClone(seed);changed.tasks[0].sourceRow=11;assert.throws(()=>legacySheetMapping(snapshot,changed,ids),/do not match/);
  changed.tasks[0].id='foreign-task';assert.throws(()=>legacySheetMapping(snapshot,changed,ids),/do not match/);
  assert.throws(()=>legacySheetMapping(snapshot,{...seed,checks:[...seed.checks,...seed.checks]},ids),/Duplicate/);
 }finally{await f.close();}
});

test('mapping attachment changes only the owned Sheets connection and root revision; retry preserves edits',async()=>{
 const f=await migrationFixture();try{
  const repo=new PostgresWorkspaceRepository(f.sql),state=initialWorkspace();
  state.connections.push({id:'sheets',label:'Legacy import source',status:'not_connected',message:'Archive fixture',data:{customMetadata:'Keep this'}});
  await repo.initialize(targetOwner,state);const before=(await readPostgresSnapshot(f.sql,targetOwner))!;
  const mapping={version:1 as const,...ids,taskOrigins:{},problemOrigins:{},checkRows:{}};
  const input={db:f.sql,owner:targetOwner,expectedRevision:1,mapping,archiveSha256:'a'.repeat(64)};
  await assert.rejects(attachMigratedSheetMapping({...input,expectedRevision:9}),/changed/);
  assert.equal(canonical(await readPostgresSnapshot(f.sql,targetOwner)),canonical(before));
  assert.deepEqual(await attachMigratedSheetMapping(input),{attached:true,revision:2});
  const after=(await readPostgresSnapshot(f.sql,targetOwner))!,sheet=after.records.find(row=>row.kind==='connections'&&row.id==='sheets')!;
  assert.equal((sheet.data.data as Record<string,unknown>).customMetadata,'Keep this');
  assert.equal(sheet.version,2);assert.equal(after.root.revision,2);
  assert.equal(canonical(after),canonical(destinationSnapshot(sourceWithSheetMapping(before,after,mapping,input.archiveSha256),targetOwner)));
  const changed=structuredClone(after);changed.root.metadata.privateNote='A new edit';
  assert.notEqual(canonical(changed),canonical(destinationSnapshot(sourceWithSheetMapping(before,changed,mapping,input.archiveSha256),targetOwner)));
  assert.equal(canonical(after.records.filter(row=>row!==sheet)),canonical(before.records.filter(row=>row.id!=='sheets')));
  assert.deepEqual(await attachMigratedSheetMapping(input),{attached:false,revision:2});
  await assert.rejects(attachMigratedSheetMapping({...input,mapping:{...mapping,dsaSpreadsheetId:'x'.repeat(25)}}),/differs/);
  assert.equal(canonical(await readPostgresSnapshot(f.sql,targetOwner)),canonical(after));
 }finally{await f.close();}
});
