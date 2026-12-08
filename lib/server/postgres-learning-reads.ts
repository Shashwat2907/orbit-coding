import type {Attempt,Problem,Task,Insight,Message,Job} from '../domain/types';
import type {DashboardDayRecords} from '../domain/dashboard.ts';
import type {ProcessingRecords} from '../domain/processing-status.ts';
import {ownedTransaction,type TransactionalSql,type SqlTransaction} from './postgres-repository.ts';
import {dashboardDayBounds,journalAssociation,type AttemptReference,type TimingEvidence,type TrackerRecords,type AttemptRecords,type JournalRecords,type ProfileProvider,type ProfileRecords} from './learning-read-types.ts';

async function records<T>(tx:SqlTransaction,owner:string,kind:string) {
  return (await tx.query<{data:T}>('SELECT data FROM orbit_runtime.records WHERE owner=$1 AND kind=$2 ORDER BY position',[owner,kind])).rows.map(row=>row.data);
}
export class PostgresLearningReads {
  private readonly db:TransactionalSql;
  constructor(db:TransactionalSql) {this.db=db;}
  async dashboardDay(owner:string,day:string):Promise<DashboardDayRecords|null> {
    const {start,end}=dashboardDayBounds(day);
    const firstSecond=new Date(start).toISOString().slice(0,19);
    const afterLastSecond=new Date(end+1000).toISOString().slice(0,19);
    return ownedTransaction(this.db,owner,async tx=>{
      const root=(await tx.query<{revision:number}>('SELECT revision FROM orbit_runtime.workspaces WHERE owner=$1',[owner])).rows[0];
      if(!root)return null;
      // Keep the indexed read separate from the fallback for older archives
      // whose submission records may lack the indexed timestamp.
      const attempts=(await tx.query<AttemptReference>(`WITH day_attempts AS (
        SELECT data,position FROM orbit_runtime.records
        WHERE owner=$1 AND kind='attempts' AND occurred_at>=to_timestamp($2) AND occurred_at<to_timestamp($3)
        UNION ALL
        SELECT data,position FROM orbit_runtime.records
        WHERE owner=$1 AND kind='attempts' AND occurred_at IS NULL AND (
          (data->>'timestamp'>=$4 AND data->>'timestamp'<$5)
          OR data->>'timestamp' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]+)?Z$'
        )
      )
      SELECT data->>'id' AS id,
        data->>'problemUrl' AS "problemUrl",data->>'provider' AS provider,data->>'providerId' AS "providerId",
        data->>'title' AS title,data->>'timestamp' AS timestamp,data->>'verdict' AS verdict
        FROM day_attempts ORDER BY position`,[owner,start/1000,end/1000,firstSecond,afterLastSecond])).rows;
      return {revision:root.revision,attempts};
    });
  }
  async processing(owner:string):Promise<ProcessingRecords> {
    return ownedTransaction(this.db,owner,async tx=>{
      const worker=(await tx.query<{data:Record<string,unknown>}>("SELECT data FROM orbit_runtime.runtime_values WHERE owner=$1 AND name='worker-status'",[owner])).rows[0]?.data??null;
      const clock=(await tx.query<{checkedAt:Date|string;leaseExpiresAt:Date|string|null}>(`SELECT clock_timestamp() AS "checkedAt",
        (SELECT expires_at FROM orbit_runtime.sync_leases WHERE owner=$1) AS "leaseExpiresAt"`,[owner])).rows[0];
      const jobs=(await tx.query<ProcessingRecords['jobs'][number]>(`SELECT data->>'kind' AS kind,data->>'status' AS status,
        data->>'nextAt' AS "nextAt",(data->>'attempts')::int AS attempts,count(*)::int AS count
        FROM orbit_runtime.records WHERE owner=$1 AND kind='jobs' AND data->>'status' IS DISTINCT FROM 'done' AND data->>'kind' IS DISTINCT FROM 'sheets'
        GROUP BY data->>'kind',data->>'status',data->>'nextAt',data->>'attempts'`,[owner])).rows;
      return {supported:true,worker,jobs,checkedAt:new Date(clock.checkedAt).toISOString(),leaseExpiresAt:clock.leaseExpiresAt?new Date(clock.leaseExpiresAt).toISOString():null};
    });
  }
  async tracker(owner:string):Promise<TrackerRecords> {
    return ownedTransaction(this.db,owner,async tx=>({problems:await records<Problem>(tx,owner,'problems'),attempts:await records<Attempt>(tx,owner,'attempts'),tasks:await records<Task>(tx,owner,'tasks')}));
  }
  async attempt(owner:string,id:string):Promise<AttemptRecords|null> {
    return ownedTransaction(this.db,owner,async tx=>{
      const original=(await tx.query<{data:Attempt}>("SELECT data FROM orbit_runtime.records WHERE owner=$1 AND kind='attempts' AND id=$2",[owner,id])).rows[0]?.data;
      if(!original)return null;
      const peers=original.provider==='manual'?(await tx.query<{data:Attempt}>("SELECT data FROM orbit_runtime.records WHERE owner=$1 AND kind='attempts' AND data->>'providerId'=$2 AND data->>'provider'!='manual'",[owner,original.providerId])).rows.map(row=>row.data):[];
      return {original,peers,problems:await records<Problem>(tx,owner,'problems')};
    });
  }
  async journalSource(owner:string,problemId:string,attemptId:string):Promise<Attempt|null> {
    return ownedTransaction(this.db,owner,async tx=>{
      const problem=(await tx.query<Pick<Problem,'url'>>("SELECT data->>'url' AS url FROM orbit_runtime.records WHERE owner=$1 AND kind='problems' AND id=$2",[owner,problemId])).rows[0];
      if(!problem)return null;
      const attempt=(await tx.query<{data:Attempt}>("SELECT data FROM orbit_runtime.records WHERE owner=$1 AND kind='attempts' AND id=$2",[owner,attemptId])).rows[0]?.data;
      if(!attempt)return null;
      const peers=attempt.provider==='manual'?(await tx.query<AttemptReference>(`SELECT id,data->>'problemUrl' AS "problemUrl",data->>'provider' AS provider,
        data->>'providerId' AS "providerId",data->>'title' AS title,data->>'timestamp' AS timestamp,data->>'verdict' AS verdict
        FROM orbit_runtime.records WHERE owner=$1 AND kind='attempts' AND data->>'providerId'=$2 AND data->>'provider'!='manual'`,[owner,attempt.providerId])).rows:[];
      return journalAssociation(problem,[attempt,...peers]).associatedIds.includes(attemptId)?attempt:null;
    });
  }
  async journal(owner:string,id:string,now=Date.now()):Promise<JournalRecords|null> {
    return ownedTransaction(this.db,owner,async tx=>{
      const problem=(await tx.query<{data:Problem}>("SELECT data FROM orbit_runtime.records WHERE owner=$1 AND kind='problems' AND id=$2",[owner,id])).rows[0]?.data;
      if(!problem)return null;
      // Legacy records need canonical URL matching and provider-ID conflict checks.
      // Read their metadata, then fetch only associated full submission records.
      const refs=(await tx.query<AttemptReference>(`SELECT id,data->>'problemUrl' AS "problemUrl",data->>'provider' AS provider,
        data->>'providerId' AS "providerId",data->>'title' AS title,data->>'timestamp' AS timestamp,data->>'verdict' AS verdict
        FROM orbit_runtime.records WHERE owner=$1 AND kind='attempts'`,[owner])).rows;
      const association=journalAssociation(problem,refs);
      const attempts=(await tx.query<{data:Attempt}>("SELECT data FROM orbit_runtime.records WHERE owner=$1 AND kind='attempts' AND id=ANY($2::text[])",[owner,association.associatedIds])).rows.map(row=>row.data);
      const timing=(await tx.query<Omit<TimingEvidence,'occurredAt'> & {occurredAt:Date|string}>(`SELECT episode_id AS "episodeId",occurred_at AS "occurredAt",active_ms AS "activeMs",engaged_ms AS "engagedMs"
        FROM orbit_runtime.editor_events WHERE owner=$1 AND problem_identity=$2 AND expires_at>$3 ORDER BY occurred_at`,[owner,association.identity,new Date(now).toISOString()])).rows.map(row=>({...row,occurredAt:new Date(row.occurredAt).toISOString()}));
      const editingPeriods=(await tx.query<{total:number}>('SELECT COUNT(DISTINCT episode_id)::int AS total FROM orbit_runtime.editor_events WHERE owner=$1 AND problem_identity=$2 AND expires_at>$3',[owner,association.identity,new Date(now).toISOString()])).rows[0].total;
      const messages=(await tx.query<{data:Message}>("SELECT data FROM orbit_runtime.records WHERE owner=$1 AND kind='messages' AND data->>'conversationId'=$2 ORDER BY occurred_at DESC,id DESC LIMIT 40",[owner,'problem:'+association.identity])).rows.map(row=>row.data).reverse();
      const jobs=(await tx.query<{data:Job}>("SELECT data FROM orbit_runtime.records WHERE owner=$1 AND kind='jobs' AND data->>'kind'='analysis'",[owner])).rows.map(row=>row.data);
      return {problem,attempts,tasks:await records<Task>(tx,owner,'tasks'),timing,insights:await records<Insight>(tx,owner,'insights'),messages,jobs,editingPeriods,...association};
    });
  }
  async profile(owner:string,provider:ProfileProvider):Promise<ProfileRecords> {
    return ownedTransaction(this.db,owner,async tx=>{
      const attempts=(await tx.query<ProfileRecords['attempts'][number]>("SELECT data->>'provider' AS provider,data->>'problemUrl' AS url,data->>'verdict' AS verdict,data->>'timestamp' AS timestamp FROM orbit_runtime.records WHERE owner=$1 AND kind='attempts' AND data->>'provider' IN ('leetcode','codeforces')",[owner])).rows;
      const filter=provider==='all'?"data->>'provider' IN ('leetcode','codeforces')":"data->>'provider'=$2";
      const recent=(await tx.query<{data:ProfileRecords['recent'][number]}>(`SELECT jsonb_build_object('id',data->'id','title',data->'title','provider',data->'provider','problemUrl',data->'problemUrl','timestamp',data->'timestamp','verdict',data->'verdict') AS data FROM orbit_runtime.records WHERE owner=$1 AND kind='attempts' AND ${filter} ORDER BY occurred_at DESC,id DESC LIMIT 8`,provider==='all'?[owner]:[owner,provider])).rows.map(row=>row.data);
      const connections=(await tx.query<{data:ProfileRecords['connections'][number]}>("SELECT jsonb_build_object('id',id,'data',jsonb_build_object('calendar',data->'data'->'calendar')) AS data FROM orbit_runtime.records WHERE owner=$1 AND kind='connections' AND id='leetcode'",[owner])).rows.map(row=>row.data);
      return {attempts,recent,connections};
    });
  }
}
