import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {collections} from '../lib/server/records.ts';

const sha = value => createHash('sha256').update(value).digest('hex');
const quoted = name => '"'+name.replaceAll('"', '""')+'"';
const auxiliary = ['sync_leases', 'editor_events', 'editing_activity'];
const systemTables = new Set(['d1_migrations', '_cf_METADATA', 'sqlite_sequence']);

/** Read one consistent D1 snapshot. Report counts/hashes, never record contents. */
export function auditMigrationSource(path) {
  const db = new DatabaseSync(path, {readOnly: true});
  try {
    db.exec('PRAGMA query_only=ON; BEGIN');
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(row => row.name);
    const required = ['workspaces', ...Object.values(collections), ...auxiliary];
    const missingTables = required.filter(name => !tables.includes(name));
    const unexpectedTables = tables.filter(name => !required.includes(name) && !systemTables.has(name));
    if (missingTables.length) throw new Error('Required migration tables are missing: '+missingTables.join(', '));
    const owners = db.prepare('SELECT owner,revision,data,storage_version FROM workspaces ORDER BY owner').all();
    const workspaces = owners.map(root => {
      const metadata = JSON.parse(root.data);
      const objectReferences = new Set();
      let foreignObjectReferences = 0;
      function references(value) {
        if (!value || typeof value !== 'object') return;
        for (const [key, item] of Object.entries(value)) {
          if (['codeKey', 'patchKey', 'objectKey', 'object_key'].includes(key) && typeof item === 'string' && item) {
            objectReferences.add(item);
            if (!item.startsWith(root.owner+'/')) foreignObjectReferences++;
          } else if (item && typeof item === 'object') references(item);
        }
      }
      references(metadata);
      const inventory = {};
      for (const table of required.filter(name => name !== 'workspaces')) {
        const columns = db.prepare(`PRAGMA table_info(${quoted(table)})`).all().map(row => row.name);
        const order = columns.includes('position') ? 'position,id' : columns.includes('day') ? 'day' : columns.includes('id') ? 'id' : 'owner';
        const hash = createHash('sha256');
        let count = 0;
        for (const row of db.prepare(`SELECT * FROM ${quoted(table)} WHERE owner=? ORDER BY ${order}`).iterate(root.owner)) {
          hash.update(JSON.stringify(row)+'\n'); count++;
          references(row);
          if (typeof row.data === 'string') references(JSON.parse(row.data));
        }
        inventory[table] = {count, sha256: hash.digest('hex')};
      }
      return {
        ownerFingerprint: sha(root.owner), revision: root.revision, storageVersion: root.storage_version,
        metadataSha256: sha(root.data), sealedCredentialCount: Object.keys(metadata._credentials || {}).length,
        pairedDeviceCount: (metadata._extensionDevices || []).length, inventory,
        referencedObjectCount: objectReferences.size, foreignObjectReferences,
      };
    });
    // A child without a root would otherwise be silently omitted by the owner scan.
    const orphanCounts = Object.fromEntries(required.filter(name => name !== 'workspaces').map(table => [table,
      db.prepare(`SELECT count(*) AS n FROM ${quoted(table)} child WHERE NOT EXISTS
        (SELECT 1 FROM workspaces parent WHERE parent.owner=child.owner)`).get().n,
    ]));
    db.exec('ROLLBACK');
    return {
      format: 'orbit-migration-inventory', version: 1,
      workspaces, unexpectedTables, orphanCounts,
      sourceChecksPass: unexpectedTables.length === 0 && Object.values(orphanCounts).every(n => n === 0)
        && workspaces.every(w => w.storageVersion === 2 && w.foreignObjectReferences === 0),
      objectBytesVerified: false, ownerMappingVerified: false, readyForCutover: false,
      limits: ['Inventory only; not a data export or a migration.', 'Object bytes, encryption-key availability and target owner identities still require verification.', 'Pause writers for the final archive; a live source may change after this snapshot.'],
    };
  } finally {db.close();}
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [source, report, ...extra] = process.argv.slice(2);
    if (!source || !report || extra.length) throw new Error('Usage: node scripts/audit-migration-source.mjs <source.sqlite> <new-report.json>');
    const result = auditMigrationSource(source);
    // Exclusive create prevents overwriting the database or an earlier audit.
    await writeFile(report, JSON.stringify(result, null, 2)+'\n', {flag: 'wx', mode: 0o600});
    console.log(JSON.stringify({workspaces: result.workspaces.length, sourceChecksPass: result.sourceChecksPass, readyForCutover: false}));
    if (!result.sourceChecksPass) process.exitCode = 2;
  } catch {
    // Do not leak malformed private record contents in parser errors.
    console.error('Migration inventory failed. Check paths, report existence and source schema. No source writes were made.');
    process.exitCode = 1;
  }
}
