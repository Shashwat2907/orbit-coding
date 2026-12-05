import {resolve} from 'node:path';
import {getPlatformProxy} from 'wrangler';
import {readD1Snapshot} from './migration-d1.mjs';
import {createMigrationArchive} from './migration-archive.mjs';

// No remote bindings, secret environment loader, source writes, uploads or deletes.
let proxy;
try {
  const [database,config,state,directory,...extra]=process.argv.slice(2);
  if(!database||!config||!state||!directory||extra.length)throw new Error('Arguments required.');
  const initial=readD1Snapshot(database);
  proxy=await getPlatformProxy({configPath:resolve(config),envFiles:[],persist:{path:resolve(state)},remoteBindings:false});
  if(!proxy.env.BUCKET)throw new Error('Local object binding unavailable.');
  const result=await createMigrationArchive({directory,readSnapshot:()=>readD1Snapshot(database,initial.owner),readObject:async key=>{
    const object=await proxy.env.BUCKET.get(key);if(!object||object.size>5_000_000)return null;
    return new Uint8Array(await object.arrayBuffer());
  }});
  console.log(JSON.stringify(result));
} catch {
  console.error('Local archive failed. Check source paths, schema, free disk space and a new private output directory. A changed source or missing file requires a fresh export. No source records were written.');
  process.exitCode=1;
} finally {await proxy?.dispose();}
