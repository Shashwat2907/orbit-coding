import {ownedTransaction,type TransactionalSql} from './postgres-repository.ts';

export type SyncPreflight={revision:number;activityVersion:string;shouldRun:boolean;reason:'changed'|'due_provider'|'daily'|'idle'};
export type SyncPreflightOptions={includeProviderDue?:boolean};
export function providerRefreshInterval(){return 15*60_000;}
export function providerRefreshDue(connection:{lastSync?:string;nextSync?:string},provider:string,now:number){
 return (provider==='leetcode'||provider==='codeforces') && !(connection.nextSync&&Date.parse(connection.nextSync)>now)
  &&!(connection.lastSync&&now-Date.parse(connection.lastSync)<providerRefreshInterval());
}

/** Compact operational fields only: no conversation, code, credentials or job payload. */
export async function postgresSyncPreflight(db:TransactionalSql,owner:string,now=Date.now(),{includeProviderDue=true}:SyncPreflightOptions={}):Promise<SyncPreflight|null>{
 return ownedTransaction(db,owner,async tx=>{
  const root=(await tx.query<{revision:number;providers:({id:string;lastSync?:string;nextSync?:string})[];saved:Record<string,unknown>|null;activityVersion:string}>(`SELECT w.revision,
   CASE WHEN $2::boolean THEN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'lastSync',r.data->'lastSync','nextSync',r.data->'nextSync')),'[]'::jsonb)
    FROM orbit_runtime.records r WHERE r.owner=$1 AND r.kind='connections' AND r.id IN ('leetcode','codeforces')
    AND coalesce(w.metadata->'identity'->'handles'->>r.id,'')<>'') ELSE '[]'::jsonb END AS providers,
   (SELECT jsonb_build_object('lastRun',v.data->'lastRun','observedRevision',v.data->'observedRevision','activityVersion',v.data->'activityVersion') FROM orbit_runtime.runtime_values v WHERE v.owner=$1 AND v.name='last-sync') AS saved,
   (SELECT coalesce(sum(a.version::bigint),0)::text FROM orbit_runtime.editing_activity a WHERE a.owner=$1) AS "activityVersion"
   FROM orbit_runtime.workspaces w WHERE w.owner=$1`,[owner,includeProviderDue])).rows[0];
  if(!root)return null;
  const changed=root.saved?.observedRevision!==root.revision||root.saved?.activityVersion!==root.activityVersion;
  const last=Date.parse(String(root.saved?.lastRun||''));
  const daily=!Number.isFinite(last)||last>now||now-last>=86400000;
  const providerDue=root.providers.some(provider=>providerRefreshDue(provider,provider.id,now));
  const reason:SyncPreflight['reason']=changed?'changed':providerDue?'due_provider':daily?'daily':'idle';
  return {revision:root.revision,activityVersion:root.activityVersion,shouldRun:reason!=='idle',reason};
 });
}
