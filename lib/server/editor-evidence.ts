import {z} from 'zod';
import {environment} from './store';
import {HttpError} from './http';
import {problemIdentity} from '../domain/problem-history';
import {activeMilliseconds,mergeIntervals} from '../../shared/replay.mjs';
const context={eventId:z.string().uuid(),deviceId:z.string().uuid(),episodeId:z.string().uuid(),sequence:z.number().int().min(0).max(10_000_000),provider:z.enum(['leetcode','codeforces']),problemUrl:z.string().url().max(1000),title:z.string().min(1).max(300),language:z.string().max(100),occurredAt:z.string().datetime(),activeMs:z.number().int().min(0).max(5000),engagedMs:z.number().int().min(0).max(5000).optional()};
export const editorEvent=z.discriminatedUnion('kind',[
 z.object({...context,kind:z.literal('checkpoint'),payload:z.object({code:z.string().max(100000)}).strict()}),
 z.object({...context,kind:z.literal('edit'),payload:z.object({prefix:z.number().int().min(0).max(100000),remove:z.number().int().min(0).max(100000),insert:z.string().max(100000),baseSequence:z.number().int().min(0)}).strict()}),
 z.object({...context,kind:z.enum(['focus','idle','submission_marker']),payload:z.object({providerId:z.string().max(200).optional()}).strict()})
]).superRefine((event,ctx)=>{if(event.engagedMs!==undefined&&event.activeMs>event.engagedMs)ctx.addIssue({code:z.ZodIssueCode.custom,path:['engagedMs'],message:'Problem-work time must include its editor activity.'});});
export type EditorEvent=z.infer<typeof editorEvent>;
async function digest(value:unknown){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}
export async function recordEditorEvents(user:string,events:EditorEvent[]){
 const {DB:db,BUCKET:bucket}=environment();if(!db||!bucket)throw new HttpError(503,'Editor storage is unavailable. Events remain queued in your extension.');
 const received=Date.now(),acknowledged:string[]=[];
 for(const e of events){if(Date.parse(e.occurredAt)>received+5*60000)throw new HttpError(400,'Device clock is ahead. Correct its time before syncing editor events.');if(!problemIdentity(e.problemUrl).startsWith(e.provider+':'))throw new HttpError(400,'The editor event does not identify a supported problem.');}
 for(const e of events){
  const at=Date.parse(e.occurredAt);if(at>received+5*60000)throw new HttpError(400,'Device clock is ahead. Correct its time before syncing editor events.');
  if(at<received-90*86400_000){acknowledged.push(e.eventId);continue;}
  if(!problemIdentity(e.problemUrl).startsWith(e.provider+':'))throw new HttpError(400,'The editor event does not identify a supported problem.');
  const expires=new Date(Math.min(received,at)+90*86400_000).toISOString();
  const hash=await digest(e),old=await db.prepare('SELECT content_hash FROM editor_events WHERE owner=? AND id=?').bind(user,e.eventId).first<{content_hash:string}>();
  if(old){if(old.content_hash!==hash)throw new HttpError(409,'An editor event ID was reused with different content.');acknowledged.push(e.eventId);continue;}
  const key=`${user}/replay/${e.episodeId}/${e.eventId}-${hash}.json`;
  await bucket.put(key,JSON.stringify(e),{httpMetadata:{contentType:'application/json'}});
  try{
   await db.prepare('INSERT INTO editor_events(owner,id,device_id,episode_id,sequence,problem_identity,problem_url,provider,occurred_at,active_ms,engaged_ms,kind,object_key,content_hash,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(owner,id) DO NOTHING').bind(user,e.eventId,e.deviceId,e.episodeId,e.sequence,problemIdentity(e.problemUrl),e.problemUrl,e.provider,e.occurredAt,e.activeMs,e.engagedMs??null,e.kind,key,hash,expires).run();
   const written=await db.prepare('SELECT content_hash FROM editor_events WHERE owner=? AND id=?').bind(user,e.eventId).first<{content_hash:string}>();
   if(written?.content_hash!==hash)throw new HttpError(409,'An editor event ID conflicts with a saved event.');
  }catch(error){await bucket.delete(key);throw error;}
  acknowledged.push(e.eventId);
 }
 await settleEditingActivity(user,events.filter(e=>Date.parse(e.occurredAt)>=received-90*86400_000));
 return {acknowledged,retentionDays:90};
}
function activityDays(events:{occurredAt:string;activeMs:number}[]){const days=new Map<string,[number,number][]>();for(const e of events){if(!e.activeMs)continue;const end=Date.parse(e.occurredAt),start=end-Math.min(5000,e.activeMs);for(const at of new Set([start,end-1])){const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(at)),midnight=Date.parse(day+'T00:00:00+05:30');days.set(day,[...(days.get(day)||[]),[Math.max(start,midnight),Math.min(end,midnight+86400_000)]]);}}return days;}
export async function settleEditingActivity(user:string,events:{occurredAt:string;activeMs:number}[]){const db=environment().DB!;for(const [day,added] of activityDays(events)){await db.prepare('INSERT INTO editing_activity(owner,day) VALUES(?,?) ON CONFLICT DO NOTHING').bind(user,day).run();let saved=false;for(let retry=0;retry<5;retry++){const old=await db.prepare('SELECT version,intervals FROM editing_activity WHERE owner=? AND day=?').bind(user,day).first<{version:number;intervals:string}>();if(!old)continue;const intervals=mergeIntervals([...JSON.parse(old.intervals),...added]) as [number,number][],seconds=Math.round(intervals.reduce((n,[a,b])=>n+b-a,0)/1000);const result=await db.prepare('UPDATE editing_activity SET intervals=?,seconds=?,version=version+1 WHERE owner=? AND day=? AND version=?').bind(JSON.stringify(intervals),seconds,user,day,old.version).run();if(result.meta.changes){saved=true;break;}}if(!saved)throw new HttpError(409,'Editing time is safe in the captured events; its summary will retry.');}}
export async function editorActivity(user:string,day:string){const row=await environment().DB!.prepare('SELECT seconds FROM editing_activity WHERE owner=? AND day=?').bind(user,day).first<{seconds:number}>();return {day,seconds:row?.seconds||0,source:'foreground editor activity'};}
// Explicit correction of a recent captured period can rebuild its days from remaining owned events.
export async function rebuildEditingActivity(user:string,events:{occurredAt:string;activeMs:number}[]){const db=environment().DB!;for(const day of activityDays(events).keys()){const start=Date.parse(day+'T00:00:00+05:30'),end=start+86400_000;for(let retry=0;retry<5;retry++){const old=await db.prepare('SELECT version FROM editing_activity WHERE owner=? AND day=?').bind(user,day).first<{version:number}>();if(!old)break;const rows=await db.prepare('SELECT occurred_at AS occurredAt,active_ms AS activeMs FROM editor_events WHERE owner=? AND occurred_at>=? AND occurred_at<?').bind(user,new Date(start).toISOString(),new Date(end+5000).toISOString()).all<{occurredAt:string;activeMs:number}>();const intervals=mergeIntervals(activityDays(rows.results).get(day)||[]),seconds=Math.round(activeMilliseconds(rows.results,start,end)/1000);const updated=await db.prepare('UPDATE editing_activity SET intervals=?,seconds=?,version=version+1 WHERE owner=? AND day=? AND version=?').bind(JSON.stringify(intervals),seconds,user,day,old.version).run();if(updated.meta.changes)break;}}}
export async function editorReplay(user:string,problemUrl:string,episodeId?:string,before?:number,through?:string){
 const db=environment().DB!,identity=problemIdentity(problemUrl);
 const summary='SELECT episode_id AS id,device_id AS deviceId,MIN(occurred_at) AS startedAt,MAX(occurred_at) AS lastAt,COUNT(*) AS events,SUM(CASE WHEN kind IN (\'checkpoint\',\'edit\') THEN 1 ELSE 0 END) AS sourceEvents FROM editor_events';
 const periods=await db.prepare(summary+' WHERE owner=? AND problem_identity=? AND expires_at>? GROUP BY episode_id,device_id ORDER BY lastAt DESC LIMIT 30').bind(user,identity,new Date().toISOString()).all();
 if(episodeId&&!periods.results.some(p=>p.id===episodeId)){const selected=await db.prepare(summary+' WHERE owner=? AND problem_identity=? AND episode_id=? AND expires_at>? GROUP BY episode_id,device_id').bind(user,identity,episodeId,new Date().toISOString()).all();periods.results.push(...selected.results);}
 const episode=episodeId||String(periods.results[0]?.id||'');if(!episode)return {periods:[],events:[],next:null};
 // Episodes are generated per tab; order uses sequence, not network arrival time.
 const args:unknown[]=[user,identity,episode,new Date().toISOString(),before||0];if(through)args.push(through);
 const rows=await db.prepare('SELECT object_key,sequence FROM editor_events WHERE owner=? AND problem_identity=? AND episode_id=? AND expires_at>? AND sequence>=?'+(through?' AND occurred_at<=?':'')+' ORDER BY sequence LIMIT 501').bind(...args).all<{object_key:string;sequence:number}>();
 const events:EditorEvent[]=[];for(let i=0;i<Math.min(500,rows.results.length);i+=25){const batch=rows.results.slice(i,Math.min(500,i+25));const values=await Promise.all(batch.map(async row=>{if(!row.object_key.startsWith(user+'/'))throw new HttpError(403,'Replay access denied.');const object=await environment().BUCKET!.get(row.object_key);return object?JSON.parse(await object.text()) as EditorEvent:null;}));events.push(...values.filter((value):value is EditorEvent=>value!==null));}
 return {periods:periods.results,episodeId:episode,events,next:rows.results.length>500?rows.results[500].sequence:null};
}
export async function expireReplay(user:string){
 const {DB:db,BUCKET:bucket}=environment();if(!db||!bucket)return;
 const cutoff=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()-90*86400_000));await db.prepare("UPDATE editing_activity SET intervals='[]' WHERE owner=? AND day<? AND intervals!='[]'").bind(user,cutoff).run();
 const rows=await db.prepare('SELECT id,object_key FROM editor_events WHERE owner=? AND expires_at<=? LIMIT 1000').bind(user,new Date().toISOString()).all<{id:string;object_key:string}>();
 for(let i=0;i<rows.results.length;i+=100){const batch=rows.results.slice(i,i+100);if(batch.some(r=>!r.object_key.startsWith(user+'/replay/')))throw new Error('Unexpected replay object owner.');await bucket.delete(batch.map(r=>r.object_key));await db.batch(batch.map(r=>db.prepare('DELETE FROM editor_events WHERE owner=? AND id=?').bind(user,r.id)));}
 return rows.results.length;
}

// Compact per-attempt totals survive replay expiration. Raw intervals remain separate
// from session timers and are never inferred from gaps between submissions.
export async function settleAttemptTiming(s:import('../domain/types').Workspace,user:string){
 const {solveTiming}=await import('../domain/solve-timing');
 const rows=await environment().DB!.prepare('SELECT problem_identity AS problemIdentity,episode_id AS episodeId,occurred_at AS occurredAt,active_ms AS activeMs,engaged_ms AS engagedMs FROM editor_events WHERE owner=? AND expires_at>? ORDER BY occurred_at').bind(user,new Date().toISOString()).all<{problemIdentity:string;episodeId:string;occurredAt:string;activeMs:number;engagedMs:number|null}>();
 const grouped=new Map<string,typeof rows.results>();for(const e of rows.results)grouped.set(e.problemIdentity,[...(grouped.get(e.problemIdentity)||[]),e]);
 for(const a of s.attempts){if(!a.editorEpisodeId||Date.parse(a.timestamp)<Date.now()-89*86400_000)continue;const events=grouped.get(problemIdentity(a.problemUrl));if(!events?.length)continue;const timing=solveTiming(a,s.attempts.filter(b=>problemIdentity(b.problemUrl)===problemIdentity(a.problemUrl)),events);if(timing)a.timing=timing;}
}
