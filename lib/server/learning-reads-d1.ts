import type {Attempt,Problem,Task,Insight,Message,Job} from '../domain/types';
import type {DashboardDayRecords} from '../domain/dashboard.ts';
import {dashboardDayBounds,journalAssociation,type AttemptReference,type TimingEvidence,type TrackerRecords,type AttemptRecords,type JournalRecords,type ProfileProvider,type ProfileRecords} from './learning-read-types.ts';
const parsed=<T>(result:{results:{data:string}[]})=>result.results.map(row=>JSON.parse(row.data) as T);
const toJulianDay=(epochMilliseconds:number)=>2440587.5+epochMilliseconds/86400_000;

export class D1LearningReads {
  private readonly db:D1Database;
  constructor(db:D1Database) {this.db=db;}
  async dashboardDay(owner:string,day:string):Promise<DashboardDayRecords|null> {
    const {start,end}=dashboardDayBounds(day);
    // Read both D1 layouts in one snapshot. Non-ISO legacy timestamps SQLite
    // cannot interpret are left to the domain's existing Date.parse filter.
    const row=await this.db.prepare(`WITH workspace AS (
      SELECT revision,storage_version FROM workspaces WHERE owner=?1
    ), saved_attempts AS (
      SELECT a.data,a.timestamp,a.position FROM workspace w JOIN attempts a ON a.owner=?1 WHERE w.storage_version=2
      UNION ALL
      SELECT a.value,json_extract(a.value,'$.timestamp'),a.key FROM workspaces w,json_each(w.data,'$.attempts') a
      WHERE w.owner=?1 AND w.storage_version=1
    )
    SELECT revision,(
      SELECT json_group_array(json_object(
        'id',json_extract(data,'$.id'),'provider',json_extract(data,'$.provider'),
        'providerId',json_extract(data,'$.providerId'),'title',json_extract(data,'$.title'),
        'verdict',json_extract(data,'$.verdict'),'timestamp',timestamp,'problemUrl',json_extract(data,'$.problemUrl')
      ))
      FROM (
        SELECT data,timestamp FROM saved_attempts
        WHERE timestamp IS NOT NULL AND COALESCE(julianday(timestamp)>=?2 AND julianday(timestamp)<?3,1)
        ORDER BY position
      )
    ) AS attempts FROM workspace`).bind(owner,toJulianDay(start),toJulianDay(end)).first<{revision:number;attempts:string}>();
    return row?{revision:row.revision,attempts:JSON.parse(row.attempts) as AttemptReference[]}:null;
  }
  async tracker(owner:string):Promise<TrackerRecords> {
    const rows=await this.db.batch<{data:string}>(['problems','attempts','tasks'].map(table=>this.db.prepare(`SELECT data FROM ${table} WHERE owner=?`).bind(owner)));
    return {problems:parsed<Problem>(rows[0]),attempts:parsed<Attempt>(rows[1]),tasks:parsed<Task>(rows[2])};
  }
  async attempt(owner:string,id:string):Promise<AttemptRecords|null> {
    const row=await this.db.prepare('SELECT data FROM attempts WHERE owner=? AND id=?').bind(owner,id).first<{data:string}>();
    if(!row)return null;const original=JSON.parse(row.data) as Attempt;
    const peers=original.provider==='manual'?parsed<Attempt>(await this.db.prepare("SELECT data FROM attempts WHERE owner=? AND json_extract(data,'$.providerId')=? AND json_extract(data,'$.provider')!='manual'").bind(owner,original.providerId).all<{data:string}>()):[];
    const problems=parsed<Problem>(await this.db.prepare('SELECT data FROM problems WHERE owner=?').bind(owner).all<{data:string}>());
    return {original,peers,problems};
  }
  async journalSource(owner:string,problemId:string,attemptId:string):Promise<Attempt|null> {
    const problem=await this.db.prepare("SELECT json_extract(data,'$.url') AS url FROM problems WHERE owner=? AND id=?").bind(owner,problemId).first<Pick<Problem,'url'>>();
    if(!problem)return null;
    const row=await this.db.prepare('SELECT data FROM attempts WHERE owner=? AND id=?').bind(owner,attemptId).first<{data:string}>();
    if(!row)return null;
    const attempt=JSON.parse(row.data) as Attempt;
    const peers=attempt.provider==='manual'?(await this.db.prepare(`SELECT id,json_extract(data,'$.problemUrl') AS problemUrl,json_extract(data,'$.provider') AS provider,
      json_extract(data,'$.providerId') AS providerId,json_extract(data,'$.title') AS title,json_extract(data,'$.timestamp') AS timestamp,json_extract(data,'$.verdict') AS verdict
      FROM attempts WHERE owner=? AND json_extract(data,'$.providerId')=? AND json_extract(data,'$.provider')!='manual'`).bind(owner,attempt.providerId).all<AttemptReference>()).results:[];
    return journalAssociation(problem,[attempt,...peers]).associatedIds.includes(attemptId)?attempt:null;
  }
  async journal(owner:string,id:string):Promise<JournalRecords|null> {
    const row=await this.db.prepare('SELECT data FROM problems WHERE owner=? AND id=?').bind(owner,id).first<{data:string}>();
    if(!row)return null;const problem=JSON.parse(row.data) as Problem;
    const refs=await this.db.prepare("SELECT id,json_extract(data,'$.problemUrl') AS problemUrl,json_extract(data,'$.provider') AS provider,json_extract(data,'$.providerId') AS providerId,json_extract(data,'$.title') AS title,json_extract(data,'$.timestamp') AS timestamp,json_extract(data,'$.verdict') AS verdict FROM attempts WHERE owner=?").bind(owner).all<AttemptReference>();
    const association=journalAssociation(problem,refs.results),attempts:Attempt[]=[];
    for(let i=0;i<association.associatedIds.length;i+=80) {
      const ids=association.associatedIds.slice(i,i+80);
      attempts.push(...parsed<Attempt>(await this.db.prepare(`SELECT data FROM attempts WHERE owner=? AND id IN (${ids.map(()=>'?').join(',')})`).bind(owner,...ids).all<{data:string}>()));
    }
    const tasks=parsed<Task>(await this.db.prepare('SELECT data FROM tasks WHERE owner=?').bind(owner).all<{data:string}>());
    const timing=(await this.db.prepare('SELECT episode_id AS episodeId,occurred_at AS occurredAt,active_ms AS activeMs,engaged_ms AS engagedMs FROM editor_events WHERE owner=? AND problem_identity=? AND expires_at>? ORDER BY occurred_at').bind(owner,association.identity,new Date().toISOString()).all<TimingEvidence>()).results;
    const insights=parsed<Insight>(await this.db.prepare('SELECT data FROM insights WHERE owner=?').bind(owner).all<{data:string}>());
    const editor=await this.db.prepare('SELECT COUNT(DISTINCT episode_id) AS total FROM editor_events WHERE owner=? AND problem_identity=? AND expires_at>?').bind(owner,association.identity,new Date().toISOString()).first<{total:number}>();
    const messages=parsed<Message>(await this.db.prepare("SELECT data FROM coaching_messages WHERE owner=? AND json_extract(data,'$.conversationId')=? ORDER BY json_extract(data,'$.timestamp') DESC LIMIT 40").bind(owner,'problem:'+association.identity).all<{data:string}>()).reverse();
    const jobs=parsed<Job>(await this.db.prepare("SELECT data FROM sync_jobs WHERE owner=? AND json_extract(data,'$.kind')='analysis'").bind(owner).all<{data:string}>());
    return {problem,attempts,tasks,timing,insights,messages,jobs,editingPeriods:editor?.total||0,...association};
  }
  async profile(owner:string,provider:ProfileProvider):Promise<ProfileRecords> {
    const attempts=(await this.db.prepare("SELECT json_extract(data,'$.provider') AS provider,json_extract(data,'$.problemUrl') AS url,json_extract(data,'$.verdict') AS verdict,json_extract(data,'$.timestamp') AS timestamp FROM attempts WHERE owner=? AND json_extract(data,'$.provider') IN ('leetcode','codeforces')").bind(owner).all<ProfileRecords['attempts'][number]>()).results;
    const filter=provider==='all'?" AND json_extract(data,'$.provider') IN ('leetcode','codeforces')":" AND json_extract(data,'$.provider')=?";
    const recent=parsed<ProfileRecords['recent'][number]>(await this.db.prepare(`SELECT json_object('id',id,'title',json_extract(data,'$.title'),'provider',json_extract(data,'$.provider'),'problemUrl',json_extract(data,'$.problemUrl'),'timestamp',json_extract(data,'$.timestamp'),'verdict',json_extract(data,'$.verdict')) AS data FROM attempts WHERE owner=?${filter} ORDER BY json_extract(data,'$.timestamp') DESC,id DESC LIMIT 8`).bind(...(provider==='all'?[owner]:[owner,provider])).all<{data:string}>());
    const connections=parsed<ProfileRecords['connections'][number]>(await this.db.prepare("SELECT json_object('id',id,'data',json_object('calendar',json_extract(data,'$.data.calendar'))) AS data FROM connections WHERE owner=? AND id='leetcode'").bind(owner).all<{data:string}>());
    return {attempts,recent,connections};
  }
}
