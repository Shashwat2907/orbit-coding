import {z} from 'zod';
import {createPostgresConnection} from '../lib/server/postgres-connection.ts';
import {inspectPostgresStorage} from '../lib/server/postgres-readiness.ts';
import {privateObjectsFromEnvironment} from '../lib/server/private-objects.ts';
import {readPostgresSnapshot} from '../lib/server/postgres-migration.ts';
import {createMigrationArchive} from './migration-archive.mjs';

// Explicit server-side backup for a configured private pilot account. Read-only on
// the database/bucket. No Auth creation, schema changes, uploads or environment-file discovery.
let db;
try {
  const [owner,directory,...extra]=process.argv.slice(2);
  z.string().guid().parse(owner);
  const allowed=(process.env.ORBIT_ALLOWED_USER_IDS||'').split(',').map(value=>value.trim());
  if(!directory||extra.length||!allowed.includes(owner))throw new Error('Select an explicitly allowed private account.');
  db=createPostgresConnection(process.env);const objects=privateObjectsFromEnvironment(process.env,db);
  await inspectPostgresStorage(db);await objects.verifyConfiguration();
  const result=await createMigrationArchive({directory,readSnapshot:()=>readPostgresSnapshot(db,owner),readObject:key=>objects.get(owner,key)});
  console.log(JSON.stringify(result));
} catch {
  console.error('Independent archive failed. Check the private account scope, configured storage, schema, stable source and a new private output directory. No source records were written.');
  process.exitCode=1;
} finally {await db?.close();}
