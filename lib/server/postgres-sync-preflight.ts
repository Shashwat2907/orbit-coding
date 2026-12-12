import {ownedTransaction,type TransactionalSql} from './postgres-repository.ts';
import {aiAvailable} from '../domain/ai-budget.mjs';
import {today} from '../domain/planning.ts';

export type SyncPreflight={revision:number;activityVersion:string;shouldRun:boolean;reason:'changed'|'due_provider'|'due_ai'|'daily'|'idle'};
export type SyncPreflightOptions={includeProviderDue?:boolean};
export function providerRefreshInterval(){return 15*60_000;}
export function providerRefreshDue(connection:{lastSync?:string;nextSync?:string},provider:string,now:number){
 return (provider==='leetcode'||provider==='codeforces') && !(connection.nextSync&&Date.parse(connection.nextSync)>now)
  &&!(connection.lastSync&&now-Date.parse(connection.lastSync)<providerRefreshInterval());
}

/** Compact operational fields only: no conversation, code, credentials or job payload. */
export async function postgresSyncPreflight(db:TransactionalSql,owner:string,now=Date.now(),{includeProviderDue=true}:SyncPreflightOptions={}):Promise<SyncPreflight|null>{
 return ownedTransaction(db,owner,async tx=>{
  const root=(await tx.query<{revision:number;consent:boolean;usage:{date:string;count:number};activeUntil:string|null;hasModelKey:boolean;providers:({id:string;lastSync?:string;nextSync?:string})[];saved:Record<string,unknown>|null;activityVersion:string}>(`SELECT w.revision,
   coalesce((w.metadata#>>'{settings,aiConsent}')::boolean,false) AS consent,
   w.metadata->'aiUsage' AS usage,w.metadata#>>'{activeCoachRequest,expiresAt}' AS "activeUntil",
   coalesce(w.metadata#>>'{_credentials,GEMINI_API_KEY}','')<>'' AS "hasModelKey",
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
  const active=root.activeUntil&&Date.parse(root.activeUntil)>now;
  let reason:SyncPreflight['reason']=changed?'changed':providerDue?'due_provider':daily?'daily':'idle';
  if(reason==='idle'&&root.consent&&root.hasModelKey&&!active&&root.usage){
   const due=(await tx.query<{kind:'analysis'|'coaching'}>(`SELECT DISTINCT j.data->>'kind' AS kind FROM orbit_runtime.records j
    JOIN orbit_runtime.workspaces w ON w.owner=j.owner
    WHERE j.owner=$1 AND j.kind='jobs' AND j.data->>'kind' IN ('analysis','coaching')
    AND (j.data->>'kind'<>'coaching' OR j.data#>>'{payload,contextSegmentId}' IS NOT DISTINCT FROM
      (w.metadata->'chatContextResets'->(j.data#>>'{payload,conversationId}')->>'id'))
    AND data#>>'{payload,attachment}' IS NULL
    AND data->>'status' IN ('failed','pending','running','needs_setup') AND (data->>'attempts')::int<5
    AND (data->>'nextAt')::timestamptz<=$2::timestamptz`,[owner,new Date(now).toISOString()])).rows;
   if(due.some(row=>aiAvailable(root.usage,row.kind,today(new Date(now)))))reason='due_ai';
  }
  return {revision:root.revision,activityVersion:root.activityVersion,shouldRun:reason!=='idle',reason};
 });
}
