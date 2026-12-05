import {workerConfiguration,workerOnceTimeout} from '../lib/server/worker-config';
import {runWorker} from '../lib/server/worker-loop';
import {synchronize} from '../lib/server/synchronization';
import {postgresConnection,privateObjects,workspaceRepository,readRuntimeValue,writeRuntimeValue,closeStorage} from '../lib/server/storage-services-node';
import {inspectPostgresStorage,inspectSelfHostedStorage} from '../lib/server/postgres-readiness';
import {authProvider} from '../lib/auth/provider';
import {publicSignupEnabled} from '../lib/auth/policy';
import {publicWorkerOwners} from '../lib/server/public-worker-owners';

const controller=new AbortController();
let deadline:ReturnType<typeof setTimeout>|undefined,deadlineExpired=false;
const stop=()=>controller.abort(new Error('Worker is stopping.'));
process.once('SIGTERM',stop);process.once('SIGINT',stop);
try {
  const args=process.argv.slice(2);if(args.some(arg=>!['--once','--check'].includes(arg)))throw new Error('Use --once or --check.');
  const config=workerConfiguration(process.env);
  if(args.includes('--once')&&!args.includes('--check'))deadline=setTimeout(()=>{
    deadlineExpired=true;controller.abort(new Error('Scheduled execution limit reached.'));
  },workerOnceTimeout(process.env));
  const database=await (authProvider(process.env)==='self-hosted'?inspectSelfHostedStorage:inspectPostgresStorage)(postgresConnection());await privateObjects().verifyConfiguration();
  console.log(JSON.stringify({event:'worker.ready',accounts:config.owners.length,intervalSeconds:config.intervalMs/1000,databaseTables:database.tables,checkOnly:args.includes('--check')}));
  if(!args.includes('--check')){
   const result=await runWorker(config,{
    ...(publicSignupEnabled(process.env)?{discoverOwners:(signal:AbortSignal)=>publicWorkerOwners(process.env,signal)}:{}),
    revision:owner=>workspaceRepository().readRevision(owner),read:owner=>readRuntimeValue(owner,'worker-status'),
    write:writeRuntimeValue,synchronize,log:event=>console.log(JSON.stringify(event)),
  },controller.signal,args.includes('--once'));
   if(args.includes('--once')&&(deadlineExpired||result?.failed))throw new Error('Scheduled processing did not finish successfully.');
  }
}catch {
  if(deadlineExpired){console.error('Orbit scheduled worker reached its execution limit. Saved progress is retained; inspect its receipt before retrying.');process.exitCode=1;}
  else if(!controller.signal.aborted){console.error('Orbit worker could not run. Check explicit enablement, verified account IDs, migrated schema, restricted database/private storage and server secrets.');process.exitCode=1;}
}finally {clearTimeout(deadline);process.removeListener('SIGTERM',stop);process.removeListener('SIGINT',stop);await closeStorage();}
