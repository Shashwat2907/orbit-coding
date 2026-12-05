import {DatabaseSync} from 'node:sqlite';
import {writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {getPlatformProxy} from 'wrangler';
import {collections} from '../lib/server/records.ts';

// Local Miniflare only. No cloud credentials, remote bindings, uploads or deletes.
const [databasePath, configPath, statePath, outputPath] = process.argv.slice(2);
if (!databasePath || !configPath || !statePath || !outputPath || process.argv.length !== 6) {
  throw new Error('Usage: node scripts/audit-migration-objects.mjs <source.sqlite> <local-wrangler-config> <local-state-v3> <new-private-report.json>');
}
const db = new DatabaseSync(databasePath,{readOnly:true});
const keys = new Map();
let sourceRevisions;
try {
  db.exec('PRAGMA query_only=ON; BEGIN');
  sourceRevisions=db.prepare('SELECT owner,revision FROM workspaces ORDER BY owner').all();
  function collect(owner,value) {
    if (!value || typeof value !== 'object') return;
    for (const [name,item] of Object.entries(value)) {
      if (['codeKey','patchKey'].includes(name) && typeof item === 'string' && item) add(owner,item,null);
      else if (item && typeof item === 'object') collect(owner,item);
    }
  }
  function add(owner,key,expectedHash) {
    if (!key.startsWith(owner+'/') || key.split('/').some(part => !part || part==='.' || part==='..' || /[\\%\u0000-\u001f]/.test(part))) throw new Error('Invalid owned object reference.');
    const previous=keys.get(key);
    if (previous && previous.expectedHash && expectedHash && previous.expectedHash!==expectedHash) throw new Error('Conflicting object hashes.');
    keys.set(key,{owner,expectedHash:expectedHash||previous?.expectedHash||null});
  }
  for(const table of ['workspaces',...Object.values(collections)]) {
    for(const row of db.prepare(`SELECT owner,data FROM "${table}"`).iterate()) collect(row.owner,JSON.parse(row.data));
  }
  for(const row of db.prepare('SELECT owner,object_key,content_hash FROM editor_events').iterate()) add(row.owner,row.object_key,row.content_hash);
  db.exec('ROLLBACK');
} finally {db.close();}

const proxy=await getPlatformProxy({configPath:resolve(configPath),envFiles:[],persist:{path:resolve(statePath)},remoteBindings:false});
try {
  if (!proxy.env.BUCKET) throw new Error('Local object binding missing.');
  const references=[...keys.entries()],objects=[],failures=[];
  for(let start=0;start<references.length;start+=8) {
    await Promise.all(references.slice(start,start+8).map(async([sourceKey,{owner,expectedHash}])=>{
      const object=await proxy.env.BUCKET.get(sourceKey);
      if (!object) {failures.push({sourceKey,reason:'missing'});return;}
      if(object.size>5_000_000) {failures.push({sourceKey,reason:'oversized'});return;}
      const bytes=new Uint8Array(await object.arrayBuffer());
      const sha256=createHash('sha256').update(bytes).digest('hex');
      if(expectedHash && sha256!==expectedHash) {failures.push({sourceKey,reason:'hash-mismatch'});return;}
      objects.push({sourceOwner:owner,sourceKey,bytes:bytes.length,sha256,contentType:sourceKey.includes('/replay/')?'application/json':'text/plain'});
    }));
  }
  objects.sort((a,b)=>a.sourceKey.localeCompare(b.sourceKey));failures.sort((a,b)=>a.sourceKey.localeCompare(b.sourceKey));
  const result={format:'orbit-local-object-inventory',version:1,sourceRevisions,objects,failures,verified:objects.length,referenced:references.length,readyForCutover:false,
    limitation:'Read-only live-source check, not a frozen archive or verified target copy. Includes private owner IDs/object paths; keep this report local.'};
  await writeFile(outputPath,JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log(JSON.stringify({referenced:references.length,verified:objects.length,failures:failures.length,readyForCutover:false}));
  if(failures.length)process.exitCode=2;
} finally {await proxy.dispose();}
