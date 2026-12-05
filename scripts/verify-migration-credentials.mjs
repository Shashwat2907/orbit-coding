import {readMigrationArchive} from './migration-archive.mjs';
import {verifyMigrationCredentials} from '../lib/server/migration-credentials.ts';
try {
  const [directory,...extra]=process.argv.slice(2);if(!directory||extra.length)throw new Error('Archive path required.');
  const archive=await readMigrationArchive(directory);
  console.log(JSON.stringify(await verifyMigrationCredentials(archive.snapshot,process.env.CREDENTIAL_KEY)));
} catch {
  console.error('Archive credential verification failed. Check the complete private archive and its original server encryption key. No credentials were printed or changed.');
  process.exitCode=1;
}
