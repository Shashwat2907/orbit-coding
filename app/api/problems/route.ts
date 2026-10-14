import {endpoint,owner,json,HttpError} from '@/lib/server/http';
import {environment,readCode} from '@/lib/server/store';
import {problemIdentity,problemFindings,workPeriods} from '@/lib/domain/problem-history';
import {attemptTarget} from '@/lib/domain/attempt-target';
import {practiceKind} from '@/lib/domain/learning-queue';
import {learningAttempt,learningMessages} from '@/lib/domain/learning-evidence';
import {enrichCompanies,companyTags} from '@/lib/domain/company-tags';
import {solveTiming} from '@/lib/domain/solve-timing';
import type {Attempt,Problem,Insight,Message} from '@/lib/domain/types';

// Problem history has its own paginated read; it does not depend on the dashboard's recent-record limit.
export async function GET(request:Request){return endpoint(async()=>{
  const user=await owner(request),q=new URL(request.url).searchParams,id=q.get('id');
  if(!id)throw new HttpError(400,'Choose a problem.');
  const db=environment().DB!;
  const row=await db.prepare('SELECT data FROM problems WHERE owner=? AND id=?').bind(user,id).first<{data:string}>();
  if(!row)throw new HttpError(404,'Problem not found.');
  const problem=JSON.parse(row.data) as Problem;enrichCompanies([problem]);const identity=problemIdentity(problem.url);
  // Legacy records predate problemKey. Select their URL metadata only, then fetch this problem's records.
  const refs=await db.prepare("SELECT id,json_extract(data,'$.problemUrl') AS problemUrl,json_extract(data,'$.provider') AS provider,json_extract(data,'$.providerId') AS providerId,json_extract(data,'$.title') AS title,json_extract(data,'$.timestamp') AS timestamp,json_extract(data,'$.verdict') AS verdict FROM attempts WHERE owner=?").bind(user).all<Pick<Attempt,'id'|'problemUrl'|'provider'|'providerId'|'title'|'timestamp'|'verdict'>>();
  const associated=refs.results.filter(r=>problemIdentity(r.problemUrl)===identity);
  const conflicts=new Set(associated.filter(r=>attemptTarget(r,refs.results).associationWarning).map(r=>r.id));
  const ids=associated.filter(r=>!conflicts.has(r.id)).map(r=>r.id);
  const offset=Number(q.get('offset')||0),limit=Number(q.get('limit')||100);if(!Number.isSafeInteger(offset)||offset<0)throw new HttpError(400,'Invalid history offset.');if(!Number.isSafeInteger(limit)||limit<1||limit>500)throw new HttpError(400,'Choose a history page of at most 500 attempts.');
  const rows:Attempt[]=[];
  // D1 parameter limit is 100. A Postgres indexed problem_id query replaces this compatibility read on migration.
  for(let i=0;i<ids.length;i+=80){const batch=ids.slice(i,i+80);const result=await db.prepare(`SELECT data FROM attempts WHERE owner=? AND id IN (${batch.map(()=>'?').join(',')})`).bind(user,...batch).all<{data:string}>();rows.push(...result.results.map(r=>JSON.parse(r.data) as Attempt));}
  const learning=rows.filter(learningAttempt);rows.splice(0,rows.length,...learning);
  const tasks=await db.prepare('SELECT data FROM tasks WHERE owner=?').bind(user).all<{data:string}>();
  for(const a of rows)a.practice=practiceKind(a,rows,tasks.results.map(t=>JSON.parse(t.data)));
  rows.sort((a,b)=>b.timestamp.localeCompare(a.timestamp)||b.id.localeCompare(a.id));
  const timingRows=await db.prepare('SELECT episode_id AS episodeId,occurred_at AS occurredAt,active_ms AS activeMs,engaged_ms AS engagedMs FROM editor_events WHERE owner=? AND problem_identity=? AND expires_at>? ORDER BY occurred_at').bind(user,identity,new Date().toISOString()).all<{episodeId:string;occurredAt:string;activeMs:number;engagedMs:number|null}>();
  for(const a of rows){if(Date.parse(a.timestamp)<Date.now()-89*86400_000)continue;const timing=solveTiming(a,rows,timingRows.results);if(timing)a.timing=timing;}
  const tags=companyTags(problem.url);if(tags.length)problem.companies=tags;
  const selected=q.get('attempt'),current=selected?rows.find(a=>a.id===selected):undefined;
  if(selected&&!current)throw new HttpError(404,'Attempt does not belong to this problem.');
  let comparison=null;
  if(current){const previous=rows.slice(rows.indexOf(current)+1).find(a=>a.codeKey);comparison={attempt:current,code:await readCode(user,current.codeKey),previous:previous||null,previousCode:previous?await readCode(user,previous.codeKey):null};}
  const stored=await db.prepare('SELECT data FROM insights WHERE owner=?').bind(user).all<{data:string}>();
  const relevant=new Set([id,...rows.map(a=>a.id)]);
  const editor=await db.prepare('SELECT COUNT(DISTINCT episode_id) AS total FROM editor_events WHERE owner=? AND problem_identity=? AND expires_at>?').bind(user,identity,new Date().toISOString()).first<{total:number}>();
  const insights=stored.results.map(r=>JSON.parse(r.data) as Insight).filter(i=>i.evidenceIds.some(e=>relevant.has(e))&&(!i.id.startsWith('analysis-')||rows.some(a=>i.id==='analysis-'+a.id)));
  const conversations=await db.prepare("SELECT data FROM coaching_messages WHERE owner=? AND json_extract(data,'$.conversationId')=? ORDER BY json_extract(data,'$.timestamp') DESC LIMIT 40").bind(user,'problem:'+identity).all<{data:string}>();const messages=learningMessages(conversations.results.map(r=>JSON.parse(r.data) as Message).reverse());
  const jobs=await db.prepare("SELECT data FROM sync_jobs WHERE owner=? AND json_extract(data,'$.kind')='analysis'").bind(user).all<{data:string}>();
  const analysis=jobs.results.map(r=>JSON.parse(r.data)).filter(j=>ids.includes(j.payload?.attemptId));
  return json({associationConflicts:conflicts.size,analysis,problem,messages,editingPeriods:editor?.total||0,attempts:rows.slice(offset,offset+limit),total:rows.length,next:offset+limit<rows.length?offset+limit:null,periods:workPeriods(rows).map(p=>({...p,attempts:p.attempts.map(a=>a.id)})),findings:problemFindings(rows),insights,comparison,replay:{status:editor?.total?'captured':'not_captured',retentionDays:90},coverage:{code:rows.filter(a=>a.codeKey).length,accepted:rows.filter(a=>/^(accepted|ok)$/i.test(a.verdict)).length}});
});}
