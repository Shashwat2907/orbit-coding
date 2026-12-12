import * as submissionHead from '../lib/server/provider-submission-head.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moduleAt} from './fixtures/module-at.ts';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import * as profile from '../lib/domain/profile.ts';
import * as participation from '../lib/domain/codeforces-participation.ts';
import * as history from '../lib/domain/problem-history.ts';
import * as evidence from '../lib/domain/learning-evidence.ts';
import * as planning from '../lib/domain/planning.ts';
import * as targets from '../lib/domain/attempt-target.ts';
import {diffLines} from '../lib/domain/diff.ts';
function submission(id:number,extra={}){return {id,creationTimeSeconds:1700000000+id,problem:{contestId:100,index:'A'+id,name:'Problem '+id,tags:['math'],rating:800},programmingLanguage:'GNU C++20',verdict:'OK',timeConsumedMillis:0,memoryConsumedBytes:0,...extra};}
function fixture(count=250){
 let submissions=Array.from({length:count},(_,i)=>submission(count-i));const requests:URL[]=[],codes=new Map<string,string>();let fail='',malformed=false;
 const capture=moduleAt<typeof import('../lib/server/capture.ts')>('lib/server/capture.ts',{'../domain/learning-evidence':evidence,'../domain/attempt-target':targets,'../domain/diff':{diffLines},'../domain/planning':planning,'../domain/problem-history':history,'./store':{snapshot:async(owner:string,id:string,code:string)=>{if(code==='unavailable')throw new Error('Fixture source storage unavailable');codes.set(owner+'/'+id,code);return owner+'/'+id;},readCode:async(_owner:string,key:string)=>codes.get(key)||''}});
 const sync=moduleAt<typeof import('../lib/server/codeforces-sync.ts')>('lib/server/codeforces-sync.ts',{'./provider-submission-head':submissionHead,'../domain/codeforces-participation':participation,'../domain/profile':profile,'../domain/problem-history':history,'../domain/learning-evidence':evidence,'./capture':capture},{URLSearchParams});
 const s=initialWorkspace();s.identity!.handles.codeforces='Fixture';s.tasks=[];s.attempts=[];s.problems=[];s.jobs=[];s.sessions=[];const connection=s.connections.find(c=>c.id==='codeforces')!;
 const request=async(input:string)=>{const u=new URL(input);requests.push(u);const method=u.pathname.split('/').at(-1)!;
  if(fail===method||fail==='older'&&Number(u.searchParams.get('from'))>1)return Response.json({status:'FAILED',comment:'private provider diagnostic'});
  const result=method==='user.info'?[{rating:0,maxRating:1200,rank:'newbie'}]:method==='user.rating'?[{contestId:100,contestName:'Round 100',ratingUpdateTimeSeconds:100,oldRating:0,newRating:0,rank:12}]:malformed?[{id:1}]:submissions.slice(Number(u.searchParams.get('from'))-1,Number(u.searchParams.get('from'))-1+Number(u.searchParams.get('count')));
  return Response.json({status:'OK',result},{status:fail==='head HTTP'&&method==='user.status'?503:200});
 };
 return {s,connection,sync,requests,codes,run:()=>sync.refreshCodeforces(s,'owner',connection,'Fixture',{},request),set submissions(value:typeof submissions){submissions=value;},get submissions(){return submissions;},fail(value:string){fail=value;},malformed(){malformed=true;}};
}
test('bounded backfill survives restart, head inserts, duplicates, and revisits old rejudges',async()=>{
 const f=fixture();await f.run();assert.equal(f.s.attempts.length,200);assert.equal(f.connection.stats!.solved,200);assert.equal(profile.providerProfile(f.connection).solvesComplete,false);
 f.submissions=[submission(252),submission(251),...f.submissions];await f.run();assert.equal(f.s.attempts.length,252);assert.equal(f.connection.stats!.solved,252);assert.equal(profile.providerProfile(f.connection).solvesComplete,true);
 assert.deepEqual(f.requests.filter(u=>u.pathname.endsWith('user.status')).map(u=>Number(u.searchParams.get('from'))),[1,100,1,202]);
 assert.equal(f.connection.submissionCheck?.history,'traversed');
 // Simulate persisted cursor restored in a later process, then a historical rejudge.
 f.connection.data=JSON.parse(JSON.stringify(f.connection.data));f.submissions=f.submissions.map(a=>a.id===125?{...a,verdict:'WRONG_ANSWER'}:a);await f.run();assert.equal(f.s.attempts.length,252);assert.equal(f.connection.stats!.solved,251);assert.equal(f.s.attempts.find(a=>a.providerId==='125')?.verdictHistory?.at(-1)?.verdict,'WRONG_ANSWER');
 assert.equal(f.connection.submissionCheck?.history,'traversed');
 assert(f.requests.filter(u=>u.pathname.endsWith('user.status')).every(u=>Number(u.searchParams.get('count'))<=101));
});
test('optional rating failure retains contests without blocking submissions, sources or tags',async()=>{
 const f=fixture(1);await f.run();f.fail('user.rating');f.submissions=[submission(2,{source:{code:'int main(){return 0;}'}}),...f.submissions];await f.run();
 assert.equal(f.s.attempts.length,2);assert.equal(profile.providerProfile(f.connection).contests?.length,1);assert.match(profile.providerProfile(f.connection).contestError!,/retained/);assert.equal(f.connection.status,'partial');assert.equal(f.codes.size,1);assert.equal(f.s.problems.find(p=>p.title==='Problem 2')?.platformTags?.[0],'math');assert.equal(f.connection.stats!.rating,0);
});
test('older page failure resumes from its boundary and never loses the latest captures',async()=>{
 const f=fixture(450);await f.run();assert.equal(f.connection.submissionCheck?.history,'walking');const before=profile.providerProfile(f.connection).codeforcesHistory!;f.fail('older');f.submissions=[submission(451),...f.submissions];await f.run();assert.equal(f.s.attempts.length,201);assert.equal(profile.providerProfile(f.connection).codeforcesHistory?.boundaryId,before.boundaryId);assert.match(f.connection.message!,/backfill will retry/);assert.equal(f.connection.submissionCheck?.outcome,'partial');assert.equal(f.connection.submissionCheck?.history,'interrupted');assert.equal(f.connection.submissionCheck?.lastHeadSuccessAt,f.connection.submissionCheck?.checkedAt);f.fail('');await f.run();assert.equal(f.connection.submissionCheck?.history,'walking');assert.equal(f.s.attempts.length,301);assert.equal(profile.providerProfile(f.connection).solvesComplete,false);
});
test('missing boundary or head restarts safely instead of declaring complete coverage',async()=>{
 const f=fixture();await f.run();f.submissions=f.submissions.filter(a=>a.id!==51);await f.run();assert.equal(profile.providerProfile(f.connection).solvesComplete,false);assert.match(f.connection.message!,/restart/);assert.equal(f.connection.submissionCheck?.history,'interrupted');await f.run();await f.run();assert.equal(profile.providerProfile(f.connection).solvesComplete,true);
 f.submissions=Array.from({length:110},(_,i)=>submission(1000-i)).concat(f.submissions);await f.run();assert.equal(profile.providerProfile(f.connection).solvesComplete,false);
});
test('unsupported identities and failed head retain existing history, never fabricate undefined URLs',async()=>{
 const f=fixture(1);await f.run();f.malformed();await f.run();assert.equal(f.s.attempts.length,1);assert.equal(f.connection.stats!.solved,1);assert.equal(f.connection.status,'error');assert.match(profile.providerProfile(f.connection).submissionError!,/retained/);
});
test('valid zero and HTTP failure are distinct even if ratings still refresh',async()=>{
 const f=fixture(0);await f.run();const empty=f.connection.submissionCheck!;
 assert.equal(empty.outcome,'complete');assert.equal(empty.returned,0);assert.equal(empty.history,'traversed');
 assert.equal(empty.lastHeadSuccessAt,empty.checkedAt);assert.equal(empty.latestSavedSubmissionAt,undefined);
 f.fail('head HTTP');f.submissions=[submission(1)];await f.run();
 assert.equal(f.connection.submissionCheck?.outcome,'failed');assert.equal(f.connection.submissionCheck?.returned,undefined);
 assert.equal(f.connection.submissionCheck?.lastHeadSuccessAt,empty.lastHeadSuccessAt);assert.equal(f.connection.submissionCheck?.history,'traversed');
 assert(f.connection.profileUpdatedAt);assert.equal(f.s.attempts.length,0);assert.equal(f.requests.length,6);
});

test('a recent capture failure records only the acknowledged prefix and leaves history progress intact',async()=>{
 const f=fixture(1);await f.run();const previous=f.connection.submissionCheck!,cursor=profile.providerProfile(f.connection).codeforcesHistory;
 f.submissions=[submission(2),submission(1,{source:{code:'unavailable'}})];await f.run();
 const partial=f.connection.submissionCheck!;
 assert.equal(partial.outcome,'partial');assert.equal(partial.headIncomplete,true);assert.equal(partial.returned,2);
 assert.equal(partial.lastHeadSuccessAt,previous.lastHeadSuccessAt);assert.equal(partial.latestSavedSubmissionAt,'2023-11-14T22:13:22.000Z');
 assert.equal(profile.providerProfile(f.connection).codeforcesHistory,cursor);assert.equal(f.s.attempts.length,2);
});

test('Gym identity and pending to final verdict use the same journal without inventing timing',async()=>{
 const f=fixture(1);f.submissions=[submission(1,{verdict:'TESTING',problem:{contestId:100001,index:'A',name:'Gym A'}})];await f.run();assert.equal(f.s.attempts[0].problemUrl,'https://codeforces.com/gym/100001/problem/A');assert.equal(f.connection.stats!.solved,0);
 f.submissions=[{...f.submissions[0],verdict:'OK',timeConsumedMillis:150,memoryConsumedBytes:2048}];await f.run();assert.equal(f.s.attempts.length,1);assert.equal(f.connection.stats!.solved,1);assert.equal(f.s.attempts[0].timing,undefined);assert.equal(f.s.attempts[0].runtime,'150 ms');assert.equal(f.s.attempts[0].memory,'2 KB');f.submissions=[{...f.submissions[0],verdict:'SUBMITTED'}];await f.run();assert.equal(f.s.attempts[0].verdict,'OK');
});
test('own-source pagination signature covers paging params and never sends secrets themselves',async()=>{
 const f=fixture(0);const url=new URL(await f.sync.codeforcesStatusUrl({CODEFORCES_API_KEY:'example-key',CODEFORCES_API_SECRET:'example-secret'},'Fixture',200,101));assert.equal(url.searchParams.get('from'),'200');assert.equal(url.searchParams.get('includeSources'),'true');assert(!url.toString().includes('example-secret'));
 const signature=url.searchParams.get('apiSig')!;url.searchParams.delete('apiSig');const bytes=await crypto.subtle.digest('SHA-512',new TextEncoder().encode(signature.slice(0,6)+'/user.status?'+url.searchParams+'#example-secret'));assert.equal(signature.slice(6),Buffer.from(bytes).toString('hex'));
});

test('backfill cursor and observed solves survive the owned Postgres save/reopen boundary',async()=>{
 const f=fixture();await f.run();const storage=await learningStorage('postgres',f.s,initialWorkspace());
 try{
  const restored=(await storage.repository.load(alice))!;assert.deepEqual(profile.providerProfile(restored.connections.find(c=>c.id==='codeforces')).codeforcesHistory,JSON.parse(JSON.stringify(profile.providerProfile(f.connection).codeforcesHistory)));assert.equal(restored.attempts.length,200);
  assert.deepEqual(restored.connections.find(c=>c.id==='codeforces')?.submissionCheck,JSON.parse(JSON.stringify(f.connection.submissionCheck)));
  assert.equal((await storage.repository.load(bob))!.connections.find(c=>c.id==='codeforces')?.submissionCheck,undefined);
  assert.equal(profile.providerProfile((await storage.repository.load(bob))!.connections.find(c=>c.id==='codeforces')).codeforcesHistory,undefined);
  f.connection.data=restored.connections.find(c=>c.id==='codeforces')!.data;await f.run();f.s.revision=restored.revision+1;await storage.repository.commit(alice,f.s,restored.revision);assert.equal((await storage.repository.load(alice))!.attempts.length,250);
 }finally{await storage.close();}
});

test('participant metadata enriches existing captures, survives missing author data and updates without new analysis jobs',async()=>{
 const f=fixture(2);await f.run();const ids=f.s.attempts.map(a=>a.id),jobs=f.s.jobs.length;
 f.submissions=f.submissions.map(a=>({...a,author:{contestId:100,participantType:a.id===1?'VIRTUAL':'CONTESTANT',startTimeSeconds:1700000000}}));await f.run();
 assert.deepEqual(f.s.attempts.map(a=>a.id),ids);assert.equal(f.s.jobs.length,jobs);assert.equal(profile.providerProfile(f.connection).codeforcesParticipation?.classifiedSubmissions,2);assert.equal(f.s.attempts.find(a=>a.providerId==='1')?.codeforcesParticipation?.type,'VIRTUAL');
 f.submissions=f.submissions.map(a=>({...a,author:undefined}));await f.run();assert.equal(f.s.attempts.find(a=>a.providerId==='1')?.codeforcesParticipation?.type,'VIRTUAL');
 f.fail('user.status');await f.run();assert.equal(profile.providerProfile(f.connection).codeforcesParticipation?.classifiedSubmissions,2);assert.match(profile.providerProfile(f.connection).submissionError!,/retained/);
});

test('participation is derived from full backfill and retained through owner-isolated storage',async()=>{
 const f=fixture(250);f.submissions=f.submissions.map(a=>({...a,author:{participantType:a.id<30?'VIRTUAL':'PRACTICE',startTimeSeconds:1700000000}}));await f.run();await f.run();
 const before=profile.providerProfile(f.connection).codeforcesParticipation!;assert.equal(before.classifiedSubmissions,250);assert.equal(before.groups.find(g=>g.type==='VIRTUAL')?.submissions,29);
 const storage=await learningStorage('postgres',f.s,initialWorkspace());try{const restored=(await storage.repository.load(alice))!,connection=restored.connections.find(c=>c.id==='codeforces');assert.deepEqual(profile.providerProfile(connection).codeforcesParticipation,JSON.parse(JSON.stringify(before)));assert.equal(restored.attempts.find(a=>a.providerId==='1')?.codeforcesParticipation?.type,'VIRTUAL');assert.equal(profile.providerProfile((await storage.repository.load(bob))!.connections.find(c=>c.id==='codeforces')).codeforcesParticipation,undefined);}finally{await storage.close();}
});
