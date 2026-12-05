import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {auditMigrationSource} from '../scripts/audit-migration-source.mjs';

test('migration inventory includes non-exported records without leaking their contents or mutating SQLite', () => {
  const directory = mkdtempSync(join(tmpdir(), 'orbit-migration-')), path = join(directory, 'source.sqlite');
  const db = new DatabaseSync(path);
  try {
    for (const file of ['0000_tiresome_ronan.sql','0001_furry_mesmero.sql','0002_uneven_piledriver.sql','0003_lying_rachel_grey.sql','0004_tough_spirit.sql','0005_heavy_timeslip.sql','0006_lazy_ronan.sql']) db.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
    db.prepare('INSERT INTO workspaces(owner,revision,data,updated_at,storage_version) VALUES (?,?,?,?,2)').run('private-owner', 3, JSON.stringify({_credentials: {gemini:'sealed-private'}, _extensionDevices:[{id:'private-device'}], chatTitles:{one:'private-title'}}), '2026-10-15');
    db.prepare('INSERT INTO coaching_messages(owner,id,position,data,updated_at) VALUES (?,?,?,?,?)').run('private-owner','chat',0,JSON.stringify({text:'private-chat',context:{codeKey:'private-owner/attempts/code.txt'}}),'2026-10-15');
    db.exec("INSERT INTO editing_activity(owner,day,seconds,intervals) VALUES('private-owner','2026-10-15',4,'[[1000,5000]]')");
    const before = readFileSync(path), result = auditMigrationSource(path), text = JSON.stringify(result);
    assert.equal(result.sourceChecksPass, true); assert.equal(result.readyForCutover, false);
    assert.equal(result.workspaces[0].inventory.coaching_messages.count, 1);
    assert.equal(result.workspaces[0].inventory.editing_activity.count, 1);
    assert.equal(result.workspaces[0].sealedCredentialCount, 1); assert.equal(result.workspaces[0].pairedDeviceCount, 1);
    assert.equal(result.workspaces[0].referencedObjectCount, 1);
    for (const secret of ['private-owner','sealed-private','private-device','private-title','private-chat','code.txt']) assert.equal(text.includes(secret), false);
    assert.deepEqual(readFileSync(path), before);
    db.exec('CREATE TABLE unhandled_data(owner text)');
    assert.equal(auditMigrationSource(path).sourceChecksPass, false);
    db.exec('DROP TABLE unhandled_data');
    db.prepare('UPDATE coaching_messages SET data=?').run(JSON.stringify({context:{codeKey:'other-owner/attempts/code.txt'}}));
    assert.equal(auditMigrationSource(path).workspaces[0].foreignObjectReferences, 1);
    // Simulate a damaged legacy export; normal writes enforce this foreign key.
    db.exec("PRAGMA foreign_keys=OFF; INSERT INTO editing_activity(owner,day) VALUES('orphan','2026-10-15')");
    assert.equal(auditMigrationSource(path).orphanCounts.editing_activity, 1);
  } finally {db.close(); rmSync(directory, {recursive: true, force: true});}
});
