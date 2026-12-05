import {PostgresSyncLeases} from './postgres-sync-leases.ts';
import {z} from 'zod';
import {editorEvent, type EditorEvent} from '../domain/editor-event.ts';
import {problemIdentity} from '../domain/problem-history.ts';
import {mergeIntervals} from '../../shared/replay.mjs';
import {ownedTransaction, type TransactionalSql, type SqlTransaction} from './postgres-repository.ts';
import {objectDigest, type PrivateObjects} from './private-objects.ts';

const DAY = 86400_000, RETENTION = 90 * DAY;
type EventRow = {id: string; sequence: number; object_key: string; content_hash: string};
type PeriodRow = {id:string; deviceId:string; startedAt:Date|string; lastAt:Date|string; events:number; sourceEvents:number};
export class ReplayError extends Error {
  readonly status:number;
  constructor(status:number,message:string) {super(message);this.status=status;}
}
function affectedDays(events:{occurredAt:string;activeMs:number}[]) {
  const days=new Map<string,[number,number][]>();
  for(const event of events)for(const [day,interval] of activityDays(event))days.set(day,[...(days.get(day)||[]),interval]);
  return days;
}
// Keep legacy day boundaries during migration. Per-user timezone conversion is
// a separate feature; existing historical totals must not change at cutover.
function activityDays(event: {occurredAt:string;activeMs:number}) {
  const days = new Map<string, [number, number]>();
  const end = Date.parse(event.occurredAt), start = end - event.activeMs;
  if (!event.activeMs) return days;
  for (const at of new Set([start, end - 1])) {
    const day = new Date(at + 19800000).toISOString().slice(0, 10), midnight = Date.parse(day+'T00:00:00+05:30');
    days.set(day, [Math.max(start, midnight), Math.min(end, midnight + DAY)]);
  }
  return days;
}

export class PostgresReplayRepository {
  private readonly db: TransactionalSql;
  private readonly objects: PrivateObjects;
  constructor(db: TransactionalSql, objects: PrivateObjects) {this.db = db; this.objects = objects;}

  async capture(owner: string, input: unknown, now = Date.now()) {
    z.string().guid().parse(owner);
    const events = z.array(editorEvent).max(200).parse(input);
    for (const event of events) {
      if (Date.parse(event.occurredAt) > now + 300000) throw new ReplayError(400,'Device clock is ahead. Correct its time before syncing editor events.');
      if (!problemIdentity(event.problemUrl).startsWith(event.provider+':')) throw new ReplayError(400,'Unsupported problem identity.');
    }
    // Deduplicate before uploads; a retry may follow a committed request whose
    // HTTP acknowledgement was lost. Never replace a different event's bytes.
    const prepared=new Map<string,{event:EditorEvent;hash:string;key:string;bytes:Uint8Array}>();
    for(const event of events){
      if(Date.parse(event.occurredAt)<now-RETENTION)continue;
      const bytes=new TextEncoder().encode(JSON.stringify(event)),hash=objectDigest(bytes),old=prepared.get(event.eventId);
      if(old&&old.hash!==hash)throw new ReplayError(409,'Editor event ID was reused with different content.');
      prepared.set(event.eventId,{event,bytes,hash,key:`${owner}/replay/${event.episodeId}/${event.eventId}-${hash}.json`});
    }
    const values=[...prepared.values()];
    if(!values.length)return {acknowledged:events.map(e=>e.eventId),retentionDays:90};
    const episodes=[...new Set(values.map(row=>row.event.episodeId))];
    const initial=await ownedTransaction(this.db,owner,async tx=>({
      saved:(await tx.query<{id:string;content_hash:string}>('SELECT id,content_hash FROM orbit_runtime.editor_events WHERE owner=$1 AND id=ANY($2::uuid[])',[owner,values.map(row=>row.event.eventId)])).rows,
      deleted:(await tx.query<{episode_id:string}>('SELECT episode_id FROM orbit_runtime.deleted_editor_episodes WHERE owner=$1 AND episode_id=ANY($2::uuid[])',[owner,episodes])).rows,
    }));
    const saved=new Map(initial.saved.map(row=>[row.id,row.content_hash])),deleted=new Set(initial.deleted.map(row=>row.episode_id));
    for(const row of values)if(saved.has(row.event.eventId)&&saved.get(row.event.eventId)!==row.hash)throw new ReplayError(409,'Editor event ID was reused with different content.');
    // Migration can retain event metadata while the old provider's file is
    // unavailable. A queued identical event is a recovery opportunity: save its
    // missing bytes before acknowledging it, without counting its time twice.
    const known=values.filter(row=>saved.has(row.event.eventId)&&!deleted.has(row.event.episodeId));
    const missing=new Set(this.objects.missingImmutableKeys?await this.objects.missingImmutableKeys(owner,known.map(row=>row.key)):[]);
    const pending=values.filter(row=>(!saved.has(row.event.eventId)||missing.has(row.key))&&!deleted.has(row.event.episodeId));
    // Immutable files precede metadata: a failed transaction can leave an orphan
    // file, never a saved replay pointing at absent bytes. Batch-capable storage
    // keeps network round trips independent of the number of recording events.
    if(this.objects.putImmutableBatch){
      for(let i=0;i<pending.length;i+=10)await this.objects.putImmutableBatch(owner,pending.slice(i,i+10).map(row=>({key:row.key,bytes:row.bytes,contentType:'application/json'})));
    }else for(const row of pending)await this.objects.putImmutable(owner,row.key,row.bytes,'application/json');
    let needsCleanup=false;
    if(pending.length)for(let retry=0;retry<3;retry++)try{
      await ownedTransaction(this.db,owner,async tx=>{
        if(!(await tx.query('SELECT revision FROM orbit_runtime.workspaces WHERE owner=$1 FOR UPDATE',[owner])).rows.length)throw new Error('Initialize the workspace before capturing editor events.');
        // Deletion and capture share this root lock. Recheck after file upload so
        // a recording removed during delivery cannot reappear from a late batch.
        const removed=new Set((await tx.query<{episode_id:string}>('SELECT episode_id FROM orbit_runtime.deleted_editor_episodes WHERE owner=$1 AND episode_id=ANY($2::uuid[])',[owner,episodes])).rows.map(row=>row.episode_id));
        const late=pending.filter(row=>removed.has(row.event.episodeId));
        if(late.length){await tx.query('INSERT INTO orbit_runtime.replay_deletions(owner,object_key) SELECT $1,unnest($2::text[]) ON CONFLICT DO NOTHING',[owner,late.map(row=>row.key)]);needsCleanup=true;}
        const live=pending.filter(row=>!removed.has(row.event.episodeId));if(!live.length)return;
        const periods=(await tx.query<{episode_id:string;device_id:string;problem_identity:string}>(`SELECT DISTINCT ON (episode_id) episode_id,device_id,problem_identity
          FROM orbit_runtime.editor_events WHERE owner=$1 AND episode_id=ANY($2::uuid[]) ORDER BY episode_id,sequence`,[owner,episodes])).rows;
        const identities=new Map(periods.map(row=>[row.episode_id,{device:row.device_id,problem:row.problem_identity}]));
        for(const {event} of live){
          const known=identities.get(event.episodeId),identity={device:event.deviceId,problem:problemIdentity(event.problemUrl)};
          if(known&&(known.device!==identity.device||known.problem!==identity.problem))throw new ReplayError(409,'This recording ID already belongs to another device or problem.');
          identities.set(event.episodeId,identity);
        }
        const incoming=live.map(({event,hash,key})=>({id:event.eventId,device:event.deviceId,episode:event.episodeId,sequence:event.sequence,
          identity:problemIdentity(event.problemUrl),at:event.occurredAt,active:event.activeMs,engaged:event.engagedMs??null,kind:event.kind,key,hash,
          expires:new Date(Math.min(now,Date.parse(event.occurredAt))+RETENTION).toISOString(),url:event.problemUrl,provider:event.provider}));
        const inserted=new Set((await tx.query<{id:string}>(`INSERT INTO orbit_runtime.editor_events
          (owner,id,device_id,episode_id,sequence,problem_identity,occurred_at,active_ms,engaged_ms,kind,object_key,content_hash,expires_at,problem_url,provider)
          SELECT $1,id::uuid,device::uuid,episode::uuid,sequence,identity,at::timestamptz,active,engaged,kind,key,hash,expires::timestamptz,url,provider
          FROM jsonb_to_recordset($2::jsonb) AS incoming(id text,device text,episode text,sequence integer,identity text,at text,active integer,engaged integer,kind text,key text,hash text,expires text,url text,provider text)
          ON CONFLICT(owner,id) DO NOTHING RETURNING id`,[owner,JSON.stringify(incoming)])).rows.map(row=>row.id));
        const stored=(await tx.query<{id:string;content_hash:string}>('SELECT id,content_hash FROM orbit_runtime.editor_events WHERE owner=$1 AND id=ANY($2::uuid[])',[owner,live.map(row=>row.event.eventId)])).rows;
        const expected=new Map(live.map(row=>[row.event.eventId,row.hash]));
        if(stored.length!==expected.size||stored.some(row=>expected.get(row.id)!==row.content_hash))throw new ReplayError(409,'Editor event ID was reused with different content.');
        const days=affectedDays(live.filter(row=>inserted.has(row.event.eventId)).map(row=>row.event));
        if(days.size){
          const names=[...days.keys()].sort();
          await tx.query('INSERT INTO orbit_runtime.editing_activity(owner,day) SELECT $1,unnest($2::date[]) ON CONFLICT DO NOTHING',[owner,names]);
          const previous=(await tx.query<{day:string;intervals:[number,number][]}>('SELECT day::text AS day,intervals FROM orbit_runtime.editing_activity WHERE owner=$1 AND day=ANY($2::date[]) ORDER BY day FOR UPDATE',[owner,names])).rows;
          const updates=previous.map(row=>{const intervals=mergeIntervals([...row.intervals,...days.get(row.day)!]) as [number,number][];return {day:row.day,intervals,seconds:Math.round(intervals.reduce((n,[a,b])=>n+b-a,0)/1000)};});
          await tx.query(`UPDATE orbit_runtime.editing_activity AS stored SET intervals=updated.intervals,seconds=updated.seconds,version=stored.version+1
            FROM jsonb_to_recordset($2::jsonb) AS updated(day text,intervals jsonb,seconds integer)
            WHERE stored.owner=$1 AND stored.day=updated.day::date`,[owner,JSON.stringify(updates)]);
        }
      });break;
    }catch(error){if(retry===2||(error as {code?:string}).code!=='40001')throw error;}
    if(needsCleanup)await this.flushDeletions(owner);
    return {acknowledged:events.map(event=>event.eventId),retentionDays:90};
  }

  async replay(owner: string, url: string, episode: string, from = 0, now = Date.now(), through?:string) {
    z.string().guid().parse(episode); z.number().int().nonnegative().parse(from);
    if(through)z.string().datetime({offset:true}).parse(through);
    const args:unknown[]=[owner,problemIdentity(url),episode,from,new Date(now).toISOString()];if(through)args.push(through);
    const rows = await ownedTransaction(this.db,owner,async tx => (await tx.query<EventRow>(`SELECT id,sequence,object_key,content_hash FROM orbit_runtime.editor_events
      WHERE owner=$1 AND problem_identity=$2 AND episode_id=$3 AND sequence >= $4 AND expires_at > $5
      ${through?'AND occurred_at <= $6':''} ORDER BY sequence LIMIT 501`,args)).rows);
    const events: EditorEvent[] = [];
    for (const row of rows.slice(0,500)) {
      const bytes = await this.objects.get(owner,row.object_key);
      if (!bytes || objectDigest(bytes) !== row.content_hash) throw new Error('Replay source is missing or damaged.');
      events.push(editorEvent.parse(JSON.parse(new TextDecoder().decode(bytes))));
    }
    return {events, next: rows.length>500?rows[500].sequence:null};
  }

  async periods(owner:string,url:string,selected?:string,now=Date.now()) {
    if(selected)z.string().guid().parse(selected);
    return ownedTransaction(this.db,owner,async tx=>{
      const summary=`SELECT episode_id AS id,device_id AS "deviceId",MIN(occurred_at) AS "startedAt",MAX(occurred_at) AS "lastAt",
        COUNT(*)::int AS events,SUM(CASE WHEN kind IN ('checkpoint','edit') THEN 1 ELSE 0 END)::int AS "sourceEvents" FROM orbit_runtime.editor_events`;
      const args=[owner,problemIdentity(url),new Date(now).toISOString()];
      const rows=(await tx.query<PeriodRow>(summary+' WHERE owner=$1 AND problem_identity=$2 AND expires_at>$3 GROUP BY episode_id,device_id ORDER BY MAX(occurred_at) DESC,episode_id LIMIT 30',args)).rows;
      if(selected&&!rows.some(row=>row.id===selected))rows.push(...(await tx.query<PeriodRow>(summary+' WHERE owner=$1 AND problem_identity=$2 AND expires_at>$3 AND episode_id=$4 GROUP BY episode_id,device_id',[...args,selected])).rows);
      return rows.map(row=>({...row,startedAt:new Date(row.startedAt).toISOString(),lastAt:new Date(row.lastAt).toISOString()}));
    });
  }

  async timing(owner:string,now=Date.now()) {
    return ownedTransaction(this.db,owner,async tx=>(await tx.query<{problemIdentity:string;episodeId:string;occurredAt:Date;activeMs:number;engagedMs:number|null}>(`SELECT problem_identity AS "problemIdentity",episode_id AS "episodeId",occurred_at AS "occurredAt",active_ms AS "activeMs",engaged_ms AS "engagedMs"
      FROM orbit_runtime.editor_events WHERE owner=$1 AND expires_at>$2 ORDER BY occurred_at`,[owner,new Date(now).toISOString()])).rows.map(row=>({...row,occurredAt:new Date(row.occurredAt).toISOString()})));
  }

  private async rebuildDays(tx:SqlTransaction,owner:string,days:Iterable<string>) {
    for(const day of days) {
      const start=Date.parse(day+'T00:00:00+05:30');
      const rows=(await tx.query<{occurredAt:Date;activeMs:number}>(`SELECT occurred_at AS "occurredAt",active_ms AS "activeMs" FROM orbit_runtime.editor_events
        WHERE owner=$1 AND occurred_at>=$2 AND occurred_at<$3`,[owner,new Date(start).toISOString(),new Date(start+DAY+5000).toISOString()])).rows.map(row=>({...row,occurredAt:new Date(row.occurredAt).toISOString()}));
      const intervals=mergeIntervals(affectedDays(rows).get(day)||[]) as [number,number][];
      const seconds=Math.round(intervals.reduce((sum,[a,b])=>sum+b-a,0)/1000);
      await tx.query('UPDATE orbit_runtime.editing_activity SET intervals=$3::jsonb,seconds=$4,version=version+1 WHERE owner=$1 AND day=$2',[owner,day,JSON.stringify(intervals),seconds]);
    }
  }

  async deleteEpisode(owner:string,episode:string,removeActivity=false,now=Date.now()) {
    z.string().guid().parse(episode);
    const deleted=await ownedTransaction(this.db,owner,async tx=>{
      await tx.query('SELECT revision FROM orbit_runtime.workspaces WHERE owner=$1 FOR UPDATE',[owner]);
      const rows=(await tx.query<{id:string;object_key:string;occurredAt:Date;activeMs:number}>(`SELECT id,object_key,occurred_at AS "occurredAt",active_ms AS "activeMs"
        FROM orbit_runtime.editor_events WHERE owner=$1 AND episode_id=$2`,[owner,episode])).rows;
      if(removeActivity&&rows.some(row=>new Date(row.occurredAt).getTime()<now-89*DAY))throw new ReplayError(400,'Only recent editing summaries can be recalculated from complete retained events.');
      await tx.query('INSERT INTO orbit_runtime.deleted_editor_episodes(owner,episode_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[owner,episode]);
      for(const row of rows)await tx.query('INSERT INTO orbit_runtime.replay_deletions(owner,object_key) VALUES($1,$2) ON CONFLICT DO NOTHING',[owner,row.object_key]);
      await tx.query('DELETE FROM orbit_runtime.editor_events WHERE owner=$1 AND id=ANY($2::uuid[])',[owner,rows.map(row=>row.id)]);
      if(removeActivity)await this.rebuildDays(tx,owner,affectedDays(rows.map(row=>({...row,occurredAt:new Date(row.occurredAt).toISOString()}))).keys());
      return rows.length;
    });
    await this.flushDeletions(owner);
    return {deleted};
  }

  async flushDeletions(owner:string) {
    const rows=await ownedTransaction(this.db,owner,async tx=>(await tx.query<{object_key:string}>('SELECT object_key FROM orbit_runtime.replay_deletions WHERE owner=$1 ORDER BY queued_at,object_key LIMIT 1000',[owner])).rows);
    if(!rows.length)return;
    try {await this.objects.removeReplay(owner,rows.map(row=>row.object_key));}
    catch {throw new ReplayError(503,'Recording removed from your history. Private file cleanup is pending and will retry.');}
    await ownedTransaction(this.db,owner,async tx=>{await tx.query('DELETE FROM orbit_runtime.replay_deletions WHERE owner=$1 AND object_key=ANY($2::text[])',[owner,rows.map(row=>row.object_key)]);});
    const pending=await ownedTransaction(this.db,owner,async tx=>(await tx.query('SELECT object_key FROM orbit_runtime.replay_deletions WHERE owner=$1 LIMIT 1',[owner])).rows.length>0);
    if(pending)throw new ReplayError(503,'Recording removed from your history. Private file cleanup is pending and will retry.');
  }

  async activity(owner: string, day: string) {
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(day);
    return ownedTransaction(this.db,owner,async tx => {
      const row = (await tx.query<{seconds:number}>('SELECT seconds FROM orbit_runtime.editing_activity WHERE owner=$1 AND day=$2',[owner,day])).rows[0];
      return {day, seconds: row?.seconds || 0, source:'foreground editor activity'};
    });
  }

  async expire(owner: string, now = Date.now()) {
    await this.flushDeletions(owner);
    const until = new Date(now).toISOString();
    const rows = await ownedTransaction(this.db,owner,async tx => (await tx.query<EventRow>(`SELECT id,object_key FROM orbit_runtime.editor_events
      WHERE owner=$1 AND expires_at <= $2 ORDER BY expires_at,id LIMIT 1000`,[owner,until])).rows);
    // Failed deletes leave rows in place for retry. Never remove attempt objects.
    await this.objects.removeReplay(owner,rows.map(row=>row.object_key));
    for(let retry=0;retry<3;retry++)try{return await ownedTransaction(this.db,owner,async tx => {
      await tx.query('SELECT revision FROM orbit_runtime.workspaces WHERE owner=$1 FOR UPDATE', [owner]);
      await tx.query("UPDATE orbit_runtime.editing_activity SET intervals='[]',version=version+1 WHERE owner=$1 AND day < $2 AND intervals != '[]'::jsonb",
        [owner,new Date(now-RETENTION+19800000).toISOString().slice(0,10)]);
      const result = await tx.query<{id:string}>('DELETE FROM orbit_runtime.editor_events WHERE owner=$1 AND id=ANY($2::uuid[]) AND expires_at <= $3 RETURNING id',[owner,rows.map(row=>row.id),until]);
      return result.rows.length;
    });}catch(error){if(retry===2||(error as {code?:string}).code!=='40001')throw error;}
    throw new Error('Replay retention could not settle.');
  }

  acquireLease(owner:string,now?:number) {return new PostgresSyncLeases(this.db).acquire(owner,now);}
  releaseLease(owner:string,token:string) {return new PostgresSyncLeases(this.db).release(owner,token);}
}
