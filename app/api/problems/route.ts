import {endpoint,owner,json,HttpError} from '@/lib/server/http';
import {environment,readCode} from '@/lib/server/store';
import {problemIdentity,problemFindings,workPeriods} from '@/lib/domain/problem-history';
import type {Attempt,Problem,Insight,Message} from '@/lib/domain/types';

// Problem history has its own paginated read; it does not depend on the dashboard's recent-record limit.
export async function GET(request:Request){return endpoint(async()=>{
  const user=await owner(request),q=new URL(request.url).searchParams,id=q.get('id');
  if(!id)throw new HttpError(400,'Choose a problem.');
  const db=environment().DB!;
  const row=await db.prepare('SELECT data FROM problems WHERE owner=? AND id=?').bind(user,id).first<{data:string}>();
  if(!row)throw new HttpError(404,'Problem not found.');
  const problem=JSON.parse(row.data) as Problem,identity=problemIdentity(problem.url);
  // Legacy records predate problemKey. Select their URL metadata only, then fetch this problem's records.
  const refs=await db.prepare("SELECT id,json_extract(data,'$.problemUrl') AS url FROM attempts WHERE owner=?").bind(user).all<{id:string;url:string}>();
  const ids=refs.results.filter(r=>problemIdentity(r.url)===identity).map(r=>r.id);
  const offset=Number(q.get('offset')||0);if(!Number.isSafeInteger(offset)||offset<0)throw new HttpError(400,'Invalid history offset.');
  const rows:Attempt[]=[];
  // D1 parameter limit is 100. A Postgres indexed problem_id query replaces this compatibility read on migration.
  for(let i=0;i<ids.length;i+=80){const batch=ids.slice(i,i+80);const result=await db.prepare(`SELECT data FROM attempts WHERE owner=? AND id IN (${batch.map(()=>'?').join(',')})`).bind(user,...batch).all<{data:string}>();rows.push(...result.results.map(r=>JSON.parse(r.data) as Attempt));}
  rows.sort((a,b)=>b.timestamp.localeCompare(a.timestamp)||b.id.localeCompare(a.id));
  const selected=q.get('attempt'),current=selected?rows.find(a=>a.id===selected):undefined;
  if(selected&&!current)throw new HttpError(404,'Attempt does not belong to this problem.');
  let comparison=null;
  if(current){const previous=rows.filter(a=>a.timestamp<current.timestamp&&a.codeKey).sort((a,b)=>b.timestamp.localeCompare(a.timestamp))[0];comparison={attempt:current,code:await readCode(user,current.codeKey),previous:previous||null,previousCode:previous?await readCode(user,previous.codeKey):null};}
  const stored=await db.prepare('SELECT data FROM insights WHERE owner=?').bind(user).all<{data:string}>();
  const relevant=new Set([id,...ids]);
  const editor=await db.prepare('SELECT COUNT(DISTINCT episode_id) AS total FROM editor_events WHERE owner=? AND problem_identity=? AND expires_at>?').bind(user,identity,new Date().toISOString()).first<{total:number}>();
  const insights=stored.results.map(r=>JSON.parse(r.data) as Insight).filter(i=>i.evidenceIds.some(e=>relevant.has(e)));
  const conversations=await db.prepare("SELECT data FROM coaching_messages WHERE owner=? AND json_extract(data,'$.conversationId')=? ORDER BY json_extract(data,'$.timestamp') DESC LIMIT 40").bind(user,'problem:'+identity).all<{data:string}>();const messages=conversations.results.map(r=>JSON.parse(r.data) as Message).reverse();
  return json({problem,messages,editingPeriods:editor?.total||0,attempts:rows.slice(offset,offset+100),total:rows.length,next:offset+100<rows.length?offset+100:null,periods:workPeriods(rows).map(p=>({...p,attempts:p.attempts.map(a=>a.id)})),findings:problemFindings(rows),insights,comparison,replay:{status:editor?.total?'captured':'not_captured',retentionDays:90},coverage:{code:rows.filter(a=>a.codeKey).length,accepted:rows.filter(a=>/^(accepted|ok)$/i.test(a.verdict)).length}});
});}
