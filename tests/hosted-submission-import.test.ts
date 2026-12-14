import assert from 'node:assert/strict';
import {test} from 'node:test';
import {observedProblem} from '../lib/domain/problem-history.ts';
import type {Attempt} from '../lib/domain/types.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {runHostedSubmissionImport} from '../lib/server/hosted-submission-import.ts';
import {type ProviderRequest} from '../lib/server/provider-submission-head.ts';
import {PostgresSyncLeases} from '../lib/server/postgres-sync-leases.ts';
import {PostgresRuntimeValues} from '../lib/server/postgres-runtime-values.ts';
import type {TransactionalSql} from '../lib/server/postgres-repository.ts';
import {SyncLeaseLost} from '../lib/server/sync-fence.ts';
import {alice,bob,learningStorage} from './fixtures/learning-storage.ts';

const epoch=1786636800,at=new Date(epoch*1000).toISOString();
const codeforcesUrl=(index:string)=>'https://codeforces.com/problemset/problem/4/'+index;
const leetcodeUrl=(slug:string)=>'https://leetcode.com/problems/'+slug+'/';
const cfRow=(id:number,verdict='OK')=>({
 id,creationTimeSeconds:epoch,problem:{contestId:4,index:'X'+id,name:'Problem '+id},
 author:{contestId:4,participantType:'PRACTICE'},programmingLanguage:'C++',verdict,
 timeConsumedMillis:123,memoryConsumedBytes:10240,sourceCode:'Private source that must never be written',
});
const lcRow=(id:string,titleSlug='two-sum')=>({id,title:'Two Sum',titleSlug,timestamp:String(epoch)});
const cfResponse=(rows:unknown[])=>Response.json({status:'OK',result:rows});
const lcResponse=(rows:unknown[])=>Response.json({data:{recentAcSubmissionList:rows}});

async function storage() {
 const state=initialWorkspace(),other=initialWorkspace();
 state.identity!.handles={leetcode:'public-leetcode',codeforces:'public-codeforces'};
 state._credentials={CODEFORCES_API_KEY:'sealed-ignored',GEMINI_API_KEY:'sealed-ignored'};
 state.messages=Array.from({length:40},(_,i)=>({id:'thread-'+i,role:'assistant',text:'private-large-message '.repeat(5000),timestamp:at,conversationId:'general',intent:'hint',evidenceIds:[]}));
 const rich='rich-optional-data '.repeat(10000);
 for(let id=1;id<=100;id++){
  const attempt:Attempt={provider:'codeforces',providerId:String(id),id:'existing-'+id,
   title:'Problem '+id,verdict:id===100?'OK':'PENDING',timestamp:at,language:'Original C++',
   problemUrl:'https://www.codeforces.com/contest/4/problem/X'+id,assistance:'Unknown',codeKey:'private-code-'+id,
   taskId:'task-'+id,editorEpisodeId:'episode-'+id};
  state.attempts.push(attempt);
  state.problems.push({...observedProblem(attempt),notes:id===100?rich:'my notes',statement:id===100?rich:'a statement'});
 }
 state.problems.push({...observedProblem({provider:'leetcode',title:'Different Problem',problemUrl:leetcodeUrl('different-problem')}),
  importedUrl:leetcodeUrl('two-sum'),notes:'Historical problem with a stale imported link'});
 const cf=state.connections.find(item=>item.id==='codeforces')!;
 cf.lastSync='2026-10-01T02:00:00.000Z';
 cf.data={codeforcesHistory:{handle:'public-codeforces',boundaryId:12,headId:100,boundaryOffset:100,completedAt:at},contests:[{title:rich}]};
 cf.submissionCheck={handle:'public-codeforces',checkedAt:at,outcome:'complete',history:'traversed',lastHeadSuccessAt:at,latestSavedSubmissionAt:at};
 other.attempts=[{...state.attempts[0],id:'other-owner'}];
 const f=await learningStorage('postgres',state,other);
 const token=(await new PostgresSyncLeases(f.sql!).acquire(alice))!,controller=new AbortController();
 const guard={token,signal:controller.signal,check(){controller.signal.throwIfAborted();}};
 return {...f,guard,controller,state,rich};
}

test('a full public head refresh uses compact SQL and preserves private metadata',async t=>{
 const f=await storage();
 try{
  let bytes=0,largestRead=0;
  const sql:TransactionalSql={transaction:run=>f.sql!.transaction(tx=>run({query:async<R>(query:string,params?:unknown[])=>{
   const result=await tx.query<R>(query,params),size=Buffer.byteLength(JSON.stringify(result.rows));
   bytes+=size;largestRead=Math.max(largestRead,size);return result;
  }}))};
  const urls:string[]=[];
  const request:ProviderRequest=async(url,options)=>{
   urls.push(url);assert.equal(options?.signal,f.guard.signal);assert.equal(options?.redirect,'error');
   if(url.startsWith('https://leetcode.com/')){
    const {query,variables}=JSON.parse(String(options?.body));
    assert.deepEqual(variables,{username:'public-leetcode'});
    assert.match(query,/recentAcSubmissionList\(username:\$username,limit:20\)/);
    assert.doesNotMatch(query,/matchedUser|userCalendar|userContest/);
    return lcResponse(Array.from({length:20},(_,i)=>lcRow(String(i+1),i===0?'two-sum':'problem-'+i)));
   }
   assert.deepEqual(Object.fromEntries(new URL(url).searchParams),{handle:'public-codeforces',from:'1',count:'100'});
   return cfResponse(Array.from({length:100},(_,i)=>cfRow(100-i,i===0?'WRONG_ANSWER':'OK')));
  };
  await runHostedSubmissionImport(sql,alice,f.guard,request);
  assert.equal(urls.length,2);
  assert(bytes<100_000,'A full pair of matched heads must fit well inside the daily allowance.');
  t.diagnostic(JSON.stringify({submissions:120,returnedJsonBytes:bytes,largestRead}));
  let current=(await f.repository.load(alice))!;
  assert.equal(current.attempts.length,120);
  assert.equal(current.problems.length,121);
  const rejudged=current.attempts.find(a=>a.providerId==='100')!;
  assert.equal(rejudged.id,'existing-100');
  assert.equal(rejudged.problemUrl,'https://www.codeforces.com/contest/4/problem/X100');
  assert.equal(rejudged.verdict,'WRONG_ANSWER');
  assert.deepEqual(rejudged.verdictHistory?.map(v=>v.verdict),['OK','WRONG_ANSWER']);
  assert.equal(rejudged.runtime,'123 ms');
  assert.equal(rejudged.memory,'10 KB');
  assert.equal(rejudged.codeforcesParticipation?.type,'PRACTICE');
  assert.equal(rejudged.codeKey,'private-code-100');
  assert.equal(rejudged.editorEpisodeId,'episode-100');
  assert.equal(rejudged.language,'Original C++');
  assert.equal(rejudged.taskId,'task-100');
  assert.equal(current.problems[99].notes,f.rich);
  assert.equal(current.problems.find(p=>p.title==='Problem 99')?.lastSolved,at);
  assert.equal(current.problems.find(p=>p.url===leetcodeUrl('two-sum'))?.lastSolved,at);
  assert.deepEqual(current.problems.find(p=>p.url===leetcodeUrl('different-problem')),f.state.problems[100]);
  assert.match(current.searchIndex.find(doc=>doc.id==='existing-100')?.text??'',/WRONG_ANSWER/);
  assert.equal(current.searchIndex.some(doc=>doc.kind==='attempt-view'&&doc.text.includes('leetcode 1 Accepted')),true);
  const cf=current.connections.find(item=>item.id==='codeforces')!,original=f.state.connections.find(item=>item.id==='codeforces')!;
  assert.deepEqual(cf.data,original.data);
  assert.equal(cf.lastSync,original.lastSync);
  assert.equal(cf.submissionCheck?.history,'traversed');
  assert.equal(cf.submissionCheck?.returned,100);
  assert.deepEqual(current._credentials,{CODEFORCES_API_KEY:f.state._credentials!.CODEFORCES_API_KEY});
  assert.deepEqual(current.messages,f.state.messages);
  assert.deepEqual(current.jobs,f.state.jobs);
  assert.deepEqual((await f.repository.load(bob))!.attempts.map(a=>a.id),['other-owner']);
  await runHostedSubmissionImport(sql,alice,f.guard,request);
  current=(await f.repository.load(alice))!;
  assert.equal(current.attempts.length,120);
  assert.equal(current.problems.length,121);
  assert.equal(current.attempts.find(a=>a.id==='existing-100')?.verdictHistory?.length,2);
  assert.equal(current.attempts.some(a=>Object.hasOwn(a,'sourceCode')),false);
 }finally{await f.close();}
});

test('one malformed head preserves its last receipt and the other provider still saves',async()=>{
 const f=await storage();
 try{
  await runHostedSubmissionImport(f.sql!,alice,f.guard,async url=>url.startsWith('https://leetcode.com/')
   ?lcResponse([lcRow('1'),lcRow('1','different-problem')]):cfResponse([cfRow(101)]));
  let current=(await f.repository.load(alice))!;
  assert.equal(current.connections.find(c=>c.id==='leetcode')?.submissionCheck?.outcome,'failed');
  assert.equal(current.connections.find(c=>c.id==='codeforces')?.submissionCheck?.outcome,'complete');
  assert.equal(current.attempts.some(a=>a.problemUrl===codeforcesUrl('X101')),true);
  const previous=current.connections.find(c=>c.id==='codeforces')?.submissionCheck;
  await runHostedSubmissionImport(f.sql!,alice,f.guard,async url=>url.startsWith('https://leetcode.com/')
   ?lcResponse([lcRow('0')]):new Response('Unavailable',{status:429}));
  current=(await f.repository.load(alice))!;
  assert.equal(current.connections.find(c=>c.id==='leetcode')?.submissionCheck?.outcome,'failed');
  const cf=current.connections.find(c=>c.id==='codeforces')?.submissionCheck;
  assert.equal(cf?.outcome,'failed');
  assert.equal(cf?.lastHeadSuccessAt,previous?.lastHeadSuccessAt);
  assert.equal(cf?.latestSavedSubmissionAt,previous?.latestSavedSubmissionAt);
  assert.equal(cf?.history,'traversed');
  assert.equal(current.attempts.some(a=>a.provider==='leetcode'),false);
  await runHostedSubmissionImport(f.sql!,alice,f.guard,async url=>url.startsWith('https://leetcode.com/')
   ?new Response(' '.repeat(1_000_001)+JSON.stringify({data:{recentAcSubmissionList:[lcRow('1')]}})):cfResponse([]));
  current=(await f.repository.load(alice))!;
  assert.equal(current.connections.find(c=>c.id==='leetcode')?.submissionCheck?.outcome,'failed');
  assert.equal(current.connections.find(c=>c.id==='codeforces')?.submissionCheck?.returned,0);
  assert.equal(current.attempts.some(a=>a.provider==='leetcode'),false);
 }finally{await f.close();}
});

test('a successful source commits while the other provider is still fetching',async()=>{
 const f=await storage();
 try{
  const committed=Promise.withResolvers<void>();
  const sql:TransactionalSql={transaction:async run=>{
   let wroteLeetcode=false;
   const result=await f.sql!.transaction(tx=>run({query:async<R>(query:string,params?:unknown[])=>{
    if(query.startsWith('WITH incoming AS (')&&String(params?.[1]).includes('"kind":"connections","id":"leetcode"'))wroteLeetcode=true;
    return tx.query<R>(query,params);
   }}));
   if(wroteLeetcode)committed.resolve();
   return result;
  }};
  let savedBeforeFailure=false;
  await runHostedSubmissionImport(sql,alice,f.guard,async url=>{
   if(url.startsWith('https://leetcode.com/'))return lcResponse([lcRow('1')]);
   const timer=AbortSignal.timeout(2500);
   savedBeforeFailure=await Promise.race([committed.promise.then(()=>true),new Promise<boolean>(resolve=>{
    timer.addEventListener('abort',()=>resolve(false),{once:true});
   })]);
   return new Response('Unavailable',{status:503});
  });
  assert.equal(savedBeforeFailure,true);
  const current=(await f.repository.load(alice))!;
  assert.equal(current.attempts.some(a=>a.problemUrl===leetcodeUrl('two-sum')),true);
  assert.equal(current.connections.find(c=>c.id==='codeforces')?.submissionCheck?.outcome,'failed');
 }finally{await f.close();}
});

test('manual submission observations and lost leases fence in-flight imports',async()=>{
 const f=await storage();
 try{
  const saved=Promise.withResolvers<void>();
  await runHostedSubmissionImport(f.sql!,alice,f.guard,async url=>{
   if(url.startsWith('https://codeforces.com/')){await saved.promise;return cfResponse([]);}
   try{
    const latest=(await f.repository.load(alice))!;
    latest.connections.find(c=>c.id==='leetcode')!.submissionCheck={handle:'public-leetcode',outcome:'complete',checkedAt:at,returned:3};
    assert.equal(await f.repository.commit(alice,latest,latest.revision),true);
    return lcResponse([lcRow('1')]);
   }finally{saved.resolve();}
  });
  const current=(await f.repository.load(alice))!;
  assert.equal(current.attempts.some(a=>a.provider==='leetcode'),false);
  assert.equal(current.connections.find(c=>c.id==='leetcode')?.submissionCheck?.returned,3);
  await new PostgresSyncLeases(f.sql!).release(alice,f.guard.token);
  let requests=0;
  await assert.rejects(runHostedSubmissionImport(f.sql!,alice,f.guard,async()=>{
   requests++;return lcResponse([lcRow('1')]);
  }),SyncLeaseLost);
  assert.equal(requests,0);
  assert.deepEqual(await f.repository.load(alice),current);
 }finally{await f.close();}
});

test('recent provider proof survives interruption and a fenced status rewrite',async()=>{
 const f=await storage();
 try{
  const values=new PostgresRuntimeValues(f.sql!),startedAt='2026-11-02T02:00:00.000Z';
  const reservation={nextRun:'2026-11-03T02:00:00.000Z',status:'paused',failures:0,
   scheduledRun:{mode:'recent',startedAt,providers:{},transfer:null}};
  await values.write(alice,'worker-status',reservation,f.guard.token);
  await runHostedSubmissionImport(f.sql!,alice,f.guard,async url=>url.startsWith('https://leetcode.com/')
   ?lcResponse([lcRow('1')]):new Response('unavailable',{status:503}),startedAt);
  const saved=await values.read(alice,'worker-status'),run=saved?.scheduledRun as {providers:unknown;finishedAt?:string};
  const current=(await f.repository.load(alice))!;
  const lc=current.connections.find(c=>c.id==='leetcode')!.submissionCheck;
  const cf=current.connections.find(c=>c.id==='codeforces')!.submissionCheck;
  assert.equal(run.finishedAt,undefined);
  assert.deepEqual(run.providers,{
   leetcode:{outcome:'complete',returned:1,checkedAt:lc?.checkedAt},
   codeforces:{outcome:'failed',checkedAt:cf?.checkedAt},
  });
  assert(!JSON.stringify(run).includes('public-codeforces'));

  await values.write(alice,'worker-status',{...reservation,status:'retrying',
   scheduledRun:{...reservation.scheduledRun,finishedAt:startedAt}},f.guard.token);
  assert.deepEqual(await values.read(alice,'worker-status'),{...reservation,status:'retrying',
   scheduledRun:{...reservation.scheduledRun,finishedAt:startedAt,providers:run.providers}});

  await values.write(alice,'worker-status',{...reservation,
   scheduledRun:{...reservation.scheduledRun,startedAt:'2026-11-03T02:00:00.000Z'}},f.guard.token);
  assert.deepEqual((await values.read(alice,'worker-status'))?.scheduledRun,{
   ...reservation.scheduledRun,startedAt:'2026-11-03T02:00:00.000Z',
  });
 }finally{await f.close();}
});
