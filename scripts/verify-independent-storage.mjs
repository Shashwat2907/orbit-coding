import {createPostgresConnection} from '../lib/server/postgres-connection.ts';
import {inspectPostgresStorage,inspectSelfHostedStorage} from '../lib/server/postgres-readiness.ts';
import {privateObjectsFromEnvironment} from '../lib/server/private-objects.ts';
import {authProvider} from '../lib/auth/provider.ts';

// Load secrets through the host environment (or Node's explicit --env-file).
// No legacy secret loader, source data, migrations, uploads or identity inference.
let connection;
try {
  connection=createPostgresConnection(process.env);
  const objects=privateObjectsFromEnvironment(process.env,connection);
  const database=await (authProvider(process.env)==='self-hosted'?inspectSelfHostedStorage:inspectPostgresStorage)(connection);
  await objects.verifyConfiguration();
  console.log(JSON.stringify({connectionVerified:true,database,privateBucket:true,readyForCutover:false,
    remaining:'Real owner mapping, data migration and recovery acceptance are still required.'}));
} catch {
  // Drivers and validation errors can contain credentials; do not print them.
  console.error('Independent storage verification failed. Check the restricted database connection, private bucket, server secrets and schema permissions.');
  process.exitCode=1;
} finally {await connection?.close();}
