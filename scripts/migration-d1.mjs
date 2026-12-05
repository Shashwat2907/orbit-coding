import {DatabaseSync} from 'node:sqlite';
import {collections} from '../lib/server/records.ts';
import {migrationTimestamp,validateSnapshot} from '../lib/server/migration-snapshot.ts';

const expected={workspaces:['owner','revision','data','updated_at','write_token','storage_version'],
  sync_leases:['owner','token','expires_at'],editing_activity:['owner','day','version','seconds','intervals'],
  editor_events:['owner','id','device_id','episode_id','sequence','problem_identity','problem_url','provider','occurred_at','active_ms','kind','object_key','content_hash','expires_at','engaged_ms'],
  ...Object.fromEntries(Object.values(collections).map(table=>[table,['owner','id','version','position','data','updated_at']]))};
const system=new Set(['d1_migrations','_cf_METADATA','sqlite_sequence']);
const iso=migrationTimestamp;

/** No application load/save or derived-data refresh: preserve the raw owned records. */
export function readD1Snapshot(path,explicitOwner) {
  const db=new DatabaseSync(path,{readOnly:true});
  try {
    db.exec('PRAGMA query_only=ON; BEGIN');
    const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row=>row.name);
    if(tables.some(table=>!Object.hasOwn(expected,table)&&!system.has(table))||Object.keys(expected).some(table=>!tables.includes(table)))throw new Error('Unrecognized migration schema.');
    for(const [table,columns] of Object.entries(expected)) {
      const actual=db.prepare(`PRAGMA table_info("${table}")`).all().map(row=>row.name);
      if(actual.length!==columns.length||actual.some(column=>!columns.includes(column)))throw new Error('Unrecognized migration columns.');
      if(table!=='workspaces'&&db.prepare(`SELECT count(*) AS n FROM "${table}" child WHERE NOT EXISTS (SELECT 1 FROM workspaces parent WHERE parent.owner=child.owner)`).get().n)throw new Error('Orphaned source rows.');
    }
    const owners=db.prepare('SELECT owner FROM workspaces ORDER BY owner').all();
    const owner=explicitOwner||(owners.length===1?owners[0].owner:null);
    if(!owner||!owners.some(row=>row.owner===owner))throw new Error('Select exactly one existing source owner.');
    const rows=table=>db.prepare(`SELECT * FROM "${table}" WHERE owner=?`).all(owner);
    const root=rows('workspaces')[0];if(root.storage_version!==2)throw new Error('Legacy layout must be upgraded before export.');
    const snapshot={format:'orbit-owned-snapshot',version:1,backend:'d1',owner,
      root:{revision:root.revision,metadata:JSON.parse(root.data),updatedAt:iso(root.updated_at)},
      records:Object.entries(collections).flatMap(([kind,table])=>rows(table).map(row=>{
        const data=JSON.parse(row.data),at=['attempts','messages','sessions','development'].includes(kind)?data.timestamp??data.startedAt:null;
        return {kind,id:row.id,position:row.position,version:row.version,data,occurredAt:at?iso(at):null,updatedAt:iso(row.updated_at)};
      })),
      events:rows('editor_events').map(row=>({id:row.id,deviceId:row.device_id,episodeId:row.episode_id,sequence:row.sequence,
        problemIdentity:row.problem_identity,problemUrl:row.problem_url,provider:row.provider,occurredAt:iso(row.occurred_at),
        activeMs:row.active_ms,engagedMs:row.engaged_ms,kind:row.kind,objectKey:row.object_key,contentHash:row.content_hash,expiresAt:iso(row.expires_at)})),
      activity:rows('editing_activity').map(row=>({day:row.day,version:row.version,seconds:row.seconds,intervals:JSON.parse(row.intervals)})),
      deletions:[],deletedEpisodes:[],runtime:[],operational:{leases:rows('sync_leases').map(row=>({token:row.token,expiresAt:iso(row.expires_at)})),
        legacy:{storageVersion:2,writeToken:root.write_token}},
    };
    return validateSnapshot(snapshot);
  } finally {db.close();}
}
