import {accepted,matchingProblemTitle,observedProblem,problemIdentity,provisionalVerdict} from '../domain/problem-history.ts';
import {newestSubmissionTime,recordSubmissionCheck,type CodingPlatform} from '../domain/profile.ts';
import type {Attempt,Connection,Problem,SubmissionCheck} from '../domain/types.ts';
import {lockSyncFence} from './postgres-sync-fence.ts';
import {ownedTransaction,type SqlTransaction,type TransactionalSql} from './postgres-repository.ts';
import {SyncLeaseLost} from './sync-fence.ts';
import type {SyncGuard} from './sync-runner.ts';
import type {SubmissionObservation} from './provider-submission-head.ts';
import {scheduledProviderReceipt} from './scheduled-import-receipt.ts';

type Root={revision:number;matches:boolean;previous:SubmissionCheck};
export type HostedSubmissionSource={provider:CodingPlatform;handle:string;stamp:string|null};
type SavedAttempt={id:string|null;providerId:string;key:string|null;title:string|null;verdict:string};
type SavedProblem={id:string|null;key:string;title:string|null;lastSolved:string;observed:boolean};
type RecordPatch={kind:'attempts'|'problems'|'connections';id:string;data:Partial<Attempt|Problem|Connection>;titleChanged?:boolean;verdictChanged?:boolean};

const submissionStamp="encode(sha256(convert_to((c.data->'submissionCheck')::text,'UTF8')),'hex')";
export async function hostedSubmissionSources(db:TransactionalSql,owner:string,guard:SyncGuard){
 return ownedTransaction(db,owner,async tx=>{
  await lockSyncFence(tx,owner,guard.token);guard.check();
  return (await tx.query<HostedSubmissionSource>(`SELECT c.id AS provider,
   left(w.metadata#>>ARRAY['identity','handles',c.id],101) AS handle,${submissionStamp} AS stamp
   FROM orbit_runtime.workspaces w JOIN orbit_runtime.records c
   ON c.owner=w.owner AND c.kind='connections' AND c.id IN ('leetcode','codeforces')
   WHERE w.owner=$1 ORDER BY c.id`,[owner])).rows;
 });
}

// Mirror platform problem identity for URLs already saved in Postgres, including
// LeetCode subpages and Codeforces contest, Gym and problemset URL forms.
function problemKey(provider:CodingPlatform,url:string){
 if(provider==='leetcode')return `'leetcode:'||lower((regexp_match(${url},'^https?://(?:www[.])?leetcode[.]com(?::[0-9]+)?/problems/([a-z0-9-]+)(?:[/?#]|$)','i'))[1])`;
 const match=`regexp_match(${url},'^https?://(?:www[.])?codeforces[.]com(?::[0-9]+)?/(?:(?:contest|gym)/([0-9]+)/problem|problemset/problem/([0-9]+))/([a-z0-9]+)','i')`;
 return `'codeforces:'||coalesce((${match})[1],(${match})[2])||':'||upper((${match})[3])`;
}

async function matchingRows(tx:SqlTransaction,owner:string,provider:CodingPlatform,rows:SubmissionObservation[]){
 // Each projection returns at most one bounded row per incoming identity.
 // Large source, history, notes and search documents stay inside Postgres.
 const attempts=(await tx.query<SavedAttempt>(`SELECT
   CASE WHEN octet_length(to_json(a.id)::text)<=512 THEN a.id END AS id,a.data->>'providerId' AS "providerId",
   ${problemKey(provider,"left(a.data->>'problemUrl',512)")} AS key,
   CASE WHEN length(a.data->>'title')<=300 THEN a.data->>'title' END AS title,
   left(a.data->>'verdict',100) AS verdict
  FROM orbit_runtime.records a WHERE a.owner=$1 AND a.kind='attempts'
  AND a.data->>'provider'=$2 AND a.data->>'providerId'=ANY($3::text[])`,[owner,provider,rows.map(row=>row.providerId)])).rows;
 const keys=[...new Set(rows.map(row=>problemIdentity(row.problemUrl)))];
 const problems=(await tx.query<SavedProblem>(`SELECT DISTINCT ON (identity.key) identity.key,
   CASE WHEN octet_length(to_json(p.id)::text)<=512 THEN p.id END AS id,
   CASE WHEN length(p.data->>'title')<=300 THEN p.data->>'title' END AS title,
   left(p.data->>'lastSolved',40) AS "lastSolved",p.data->>'source' LIKE 'Observed %' AS observed
  FROM orbit_runtime.records p
  CROSS JOIN LATERAL (VALUES (${problemKey(provider,"left(p.data->>'url',512)")})) AS identity(key)
  WHERE p.owner=$1 AND p.kind='problems' AND identity.key=ANY($2::text[])
  ORDER BY identity.key,p.position,p.id`,[owner,keys])).rows;
 return {attempts:new Map(attempts.map(row=>[row.providerId,row])),problems:new Map(problems.map(row=>[row.key,row]))};
}

function attemptRecord(provider:CodingPlatform,input:SubmissionObservation,saved?:SavedAttempt):RecordPatch{
 if(!saved)return {kind:'attempts',id:crypto.randomUUID(),data:{...input,provider,assistance:'Unknown'}};
 const pending=provisionalVerdict(input.verdict),verdictChanged=saved.verdict!==input.verdict&&!(accepted(saved)&&pending);
 const titleChanged=provider==='leetcode'&&saved.title!==null&&saved.title!==input.title&&matchingProblemTitle(input.problemUrl,input.title);
 return {kind:'attempts',id:saved.id!,titleChanged,verdictChanged,data:{
  ...(verdictChanged?{verdict:input.verdict}:{}),...(titleChanged?{title:input.title}:{}),
  ...(!pending?{runtime:input.runtime,memory:input.memory}:{}),
  ...(input.codeforcesParticipation?{codeforcesParticipation:input.codeforcesParticipation}:{}),
 }};
}

async function patchRecords(tx:SqlTransaction,owner:string,patches:RecordPatch[],at:string){
 await tx.query(`WITH incoming AS (
  SELECT kind,id,data,coalesce("titleChanged",false) AS title_change,
   coalesce("verdictChanged",false) AS verdict_change
  FROM jsonb_to_recordset($2::jsonb) AS rows(kind text,id text,data jsonb,"titleChanged" boolean,"verdictChanged" boolean)
 ), merged AS (
  SELECT old.kind,old.id,old.data||incoming.data
   ||CASE WHEN incoming.title_change THEN jsonb_build_object('titleHistory',
    coalesce(old.data->'titleHistory','[]'::jsonb)||jsonb_build_array(jsonb_build_object('title',old.data->'title','at',$3::text))) ELSE '{}'::jsonb END
   ||CASE WHEN incoming.verdict_change THEN jsonb_build_object('verdictHistory',
    coalesce(old.data->'verdictHistory',jsonb_build_array(jsonb_build_object('verdict',old.data->'verdict','observedAt',old.data->'timestamp')))
    ||jsonb_build_array(jsonb_build_object('verdict',incoming.data->'verdict','observedAt',$3::text))) ELSE '{}'::jsonb END AS data
  FROM orbit_runtime.records old JOIN incoming USING(kind,id) WHERE old.owner=$1
 ), updated AS (
  UPDATE orbit_runtime.records saved SET data=merged.data,version=saved.version+1,updated_at=now()
  FROM merged WHERE saved.owner=$1 AND saved.kind=merged.kind AND saved.id=merged.id AND saved.data IS DISTINCT FROM merged.data
 ), ends AS (
  SELECT kinds.kind,coalesce((SELECT max(position) FROM orbit_runtime.records WHERE owner=$1 AND kind=kinds.kind),-1) AS position
  FROM (SELECT DISTINCT kind FROM incoming) kinds
 )
 INSERT INTO orbit_runtime.records(owner,kind,id,position,data,occurred_at)
 SELECT $1,incoming.kind,id,(ends.position+row_number() OVER (PARTITION BY incoming.kind ORDER BY incoming.id))::int,
  incoming.data||jsonb_build_object('id',id),
  CASE WHEN incoming.kind='attempts' THEN (incoming.data->>'timestamp')::timestamptz END
 FROM incoming JOIN ends USING(kind)
 WHERE NOT EXISTS (SELECT 1 FROM merged WHERE merged.kind=incoming.kind AND merged.id=incoming.id)`,[owner,JSON.stringify(patches),at]);
}

async function patchSearch(tx:SqlTransaction,owner:string,patches:RecordPatch[]){
 const targets=patches.filter(row=>row.kind!=='connections').map(({kind,id})=>({kind,id}));
 if(!targets.length)return;
 await tx.query(`WITH target AS (
  SELECT record.data,record.id,CASE record.kind WHEN 'attempts' THEN 'attempt-view' ELSE 'problem' END AS kind
  FROM orbit_runtime.records record JOIN jsonb_to_recordset($2::jsonb) AS item(kind text,id text) USING(kind,id)
  WHERE record.owner=$1
 ), docs AS (
  SELECT target.kind||':'||target.id AS id,jsonb_build_object('id',target.id,'kind',target.kind,'title',target.data->>'title','text',
   CASE WHEN target.kind='attempt-view' THEN concat_ws(' ',target.data->>'provider',target.data->>'providerId',target.data->>'verdict',target.data->>'problemUrl',target.data->>'language')
   WHEN old.data->>'text' IS NOT NULL THEN old.data->>'text'
   ELSE concat_ws(' ',target.id,target.data->>'topic',target.data->>'pattern',target.data->>'notes',target.data->>'url',coalesce(target.data->>'personalDifficulty',target.data->>'difficulty'),CASE WHEN target.data->>'revision'='Yes' THEN 'revision' ELSE '' END) END) AS data
  FROM target LEFT JOIN orbit_runtime.records old ON old.owner=$1 AND old.kind='searchIndex' AND old.id=target.kind||':'||target.id
 ), tail AS (
  SELECT coalesce(max(position),-1) AS position FROM orbit_runtime.records WHERE owner=$1 AND kind='searchIndex'
 )
 INSERT INTO orbit_runtime.records AS saved(owner,kind,id,position,data)
 SELECT $1,'searchIndex',docs.id,(tail.position+row_number() OVER (ORDER BY docs.id))::int,docs.data FROM docs CROSS JOIN tail
 ON CONFLICT (owner,kind,id) DO UPDATE SET data=excluded.data,version=saved.version+1,updated_at=now()
 WHERE saved.data IS DISTINCT FROM excluded.data`,[owner,JSON.stringify(targets)]);
}

export async function commitHostedSubmissionHead(db:TransactionalSql,owner:string,guard:SyncGuard,{provider,handle,stamp}:HostedSubmissionSource,submissions:SubmissionObservation[]|undefined,startedAt?:string){
 for(let retry=0;;retry++){
  guard.check();
  try{
   return await ownedTransaction(db,owner,async tx=>{
    await lockSyncFence(tx,owner,guard.token);guard.check();
    // Serialize against user edits without downloading root metadata. Re-read
    // the linked handle and latest receipt after HTTP, inside the atomic update.
    const root=(await tx.query<Root>(`SELECT w.revision,
     lower(w.metadata#>>ARRAY['identity','handles',$2])=lower($3) AND
      ${submissionStamp} IS NOT DISTINCT FROM $4::text AS matches,
     jsonb_strip_nulls(jsonb_build_object(
      'handle',left(c.data#>>'{submissionCheck,handle}',101),
      'lastHeadSuccessAt',left(c.data#>>'{submissionCheck,lastHeadSuccessAt}',40),
      'latestSavedSubmissionAt',left(c.data#>>'{submissionCheck,latestSavedSubmissionAt}',40),
      'history',CASE WHEN c.data#>>'{submissionCheck,history}' IN ('walking','traversed','interrupted') THEN c.data#>'{submissionCheck,history}' END
     )) AS previous
     FROM orbit_runtime.workspaces w JOIN orbit_runtime.records c ON c.owner=w.owner AND c.kind='connections' AND c.id=$2
     WHERE w.owner=$1 FOR UPDATE OF w`,[owner,provider,handle,stamp])).rows[0];
    if(!root?.matches)return;
    const patches:RecordPatch[]=[];
    let savedAt:string|undefined,incomplete=false;
    if(submissions?.length){
     const {attempts,problems}=await matchingRows(tx,owner,provider,submissions);
     const seenAttempts=new Set<string>(),problemPatches=new Map<string,RecordPatch>();
     const problemIds=new Map<string,string>();
     for(const input of submissions){
      if(seenAttempts.has(input.providerId))continue;
      seenAttempts.add(input.providerId);
      const key=problemIdentity(input.problemUrl),existing=attempts.get(input.providerId),problem=problems.get(key);
      if((existing&&(!existing.id||existing.key!==key))||(problem&&!problem.id)){incomplete=true;continue;}
      patches.push(attemptRecord(provider,input,existing));savedAt=newestSubmissionTime(savedAt,input.timestamp);
      const id=problem?.id??problemIds.get(key);
      let patch=id?problemPatches.get(id):undefined;
      if(!patch){
       const created=problem?undefined:observedProblem({...input,provider});
       patch={kind:'problems',id:problem?.id??created!.id,data:created??{}};
       problemPatches.set(patch.id,patch);problemIds.set(key,patch.id);
      }
      const data=patch.data as Partial<Problem>,title=data.title??problem?.title;
      if(problem?.observed&&title&&!matchingProblemTitle(input.problemUrl,title)&&matchingProblemTitle(input.problemUrl,input.title)){
       data.title=input.title;patch.titleChanged=true;
      }
      if(accepted(input)){
       const last=newestSubmissionTime(data.lastSolved??problem?.lastSolved,input.timestamp);
       if(last!==problem?.lastSolved)data.lastSolved=last;
      }
     }
     patches.push(...problemPatches.values());
    }
    const receipt:Pick<Connection,'submissionCheck'>={submissionCheck:root.previous};
    recordSubmissionCheck(receipt,handle,{
     outcome:!submissions?'failed':incomplete?'partial':'complete',returned:submissions?.length,
     headSucceeded:!!submissions&&!incomplete,savedAt,
    });
    patches.push({kind:'connections',id:provider,data:receipt});
    guard.check();
    await patchRecords(tx,owner,patches,receipt.submissionCheck!.checkedAt);
    guard.check();
    await patchSearch(tx,owner,patches);
    guard.check();
    await tx.query(`UPDATE orbit_runtime.workspaces SET revision=revision+1,
     metadata=metadata||jsonb_build_object('revision',revision+1),updated_at=now() WHERE owner=$1 AND revision=$2`,[owner,root.revision]);
    guard.check();
    if(startedAt){
     // This proof commits with the provider's workspace changes. A later
     // timeout or the other provider's failure cannot erase it.
     await tx.query(`UPDATE orbit_runtime.runtime_values SET data=jsonb_set(data,'{scheduledRun,providers}',
      coalesce(data#>'{scheduledRun,providers}','{}'::jsonb)||jsonb_build_object($2::text,$3::jsonb)),updated_at=now()
      WHERE owner=$1 AND name='worker-status' AND data#>>'{scheduledRun,mode}'='recent'
      AND data#>>'{scheduledRun,startedAt}'=$4`,
      [owner,provider,JSON.stringify(scheduledProviderReceipt(receipt.submissionCheck!)),startedAt]);
     guard.check();
    }
   });
  }catch(error){
   if(error instanceof SyncLeaseLost||retry>=2||!['40001','55P03'].includes((error as {code?:string}).code??''))throw error;
  }
 }
}
