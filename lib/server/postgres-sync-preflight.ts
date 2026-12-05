import {ownedTransaction,type TransactionalSql} from './postgres-repository.ts';
import {aiAvailable} from '../domain/ai-budget.mjs';
import {today} from '../domain/planning.ts';

export type SyncPreflight={revision:number;activityVersion:string;shouldRun:boolean;reason:'changed'|'due_ai'|'daily'|'idle'};
/** Compact operational fields only: no conversation, code, credentials or job payload. */
export async function postgresSyncPreflight(db:TransactionalSql,owner:string,now=Date.now()):Promise<SyncPreflight|null>{
 return ownedTransaction(db,owner,async tx=>{
  const root=(await tx.query<{revision:number;consent:boolean;usage:{date:string;count:number};activeUntil:string|null;saved:Record<string,unknown>|null;activityVersion:string}>(`SELECT w.revision,
   coalesce((w.metadata#>>'{settings,aiConsent}')::boolean,false) AS consent,
   w.metadata->'aiUsage' AS usage,w.metadata#>>'{activeCoachRequest,expiresAt}' AS "activeUntil",
   (SELECT jsonb_build_object('lastRun',v.data->'lastRun','observedRevision',v.data->'observedRevision','activityVersion',v.data->'activityVersion') FROM orbit_runtime.runtime_values v WHERE v.owner=$1 AND v.name='last-sync') AS saved,
   (SELECT coalesce(sum(a.version::bigint),0)::text FROM orbit_runtime.editing_activity a WHERE a.owner=$1) AS "activityVersion"
   FROM orbit_runtime.workspaces w WHERE w.owner=$1`,[owner])).rows[0];
  if(!root)return null;
  const due=(await tx.query<{kind:'analysis'|'coaching'}>(`SELECT DISTINCT data->>'kind' AS kind FROM orbit_runtime.records
   WHERE owner=$1 AND kind='jobs' AND data->>'kind' IN ('analysis','coaching')
   AND data->>'status' IN ('failed','pending','running','needs_setup') AND (data->>'attempts')::int<5
   AND (data->>'nextAt')::timestamptz<=$2::timestamptz`,[owner,new Date(now).toISOString()])).rows;
  const changed=root.saved?.observedRevision!==root.revision||root.saved?.activityVersion!==root.activityVersion;
  const last=Date.parse(String(root.saved?.lastRun||''));
  const daily=!Number.isFinite(last)||last>now||now-last>=86400000;
  const kind=due.some(row=>row.kind==='coaching')?'coaching':due.some(row=>row.kind==='analysis')?'analysis':null;
  const active=root.activeUntil&&Date.parse(root.activeUntil)>now;
  const runnable=Boolean(root.consent&&!active&&kind&&root.usage&&aiAvailable(root.usage,kind,today(new Date(now))));
  const reason=changed?'changed':runnable?'due_ai':daily?'daily':'idle';
  return {revision:root.revision,activityVersion:root.activityVersion,shouldRun:reason!=='idle',reason};
 });
}
