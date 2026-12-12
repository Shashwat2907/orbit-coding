import * as submissionHead from '../lib/server/provider-submission-head.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {moduleAt} from './fixtures/module-at.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import * as profile from '../lib/domain/profile.ts';
import * as lc from '../lib/domain/leetcode-profile.ts';
import type {Workspace} from '../lib/domain/types';
const solves=['All','Easy','Medium','Hard'].map(difficulty=>({difficulty,count:difficulty==='All'?10:0}));
const entry={attended:true,rating:1500,ranking:0,problemsSolved:0,totalProblems:4,finishTimeInSeconds:0,contest:{title:'Weekly 1',titleSlug:'weekly-contest-1',startTime:1000}};
const unranked={history:[entry],ranking:null};
const submitted={id:'123',title:'Two Sum',titleSlug:'two-sum',timestamp:'1700000000'};
const first={source:'browser' as const,at:'2026-10-18T00:00:00.000Z'},later={source:'public' as const,at:'2026-10-19T00:00:00.000Z'};
function fixture(){
 const s=initialWorkspace(),c=s.connections.find(c=>c.id==='leetcode')!;s.identity!.handles.leetcode='Fixture';
 const captures:{owner:string;providerId:string}[]=[],requests:{handle:string;query:string}[]=[];
 let list=[submitted],errorPath:string[]|undefined,failedCapture='';
 const sync=moduleAt<typeof import('../lib/server/leetcode-sync.ts')>('lib/server/leetcode-sync.ts',{'./provider-submission-head':submissionHead,'zod':{z},'../domain/profile':profile,'../domain/leetcode-profile':lc,'./capture':{capture:async(_s:Workspace,owner:string,a:{providerId:string})=>{if(a.providerId===failedCapture)throw new Error('private storage diagnostic');captures.push({owner,providerId:a.providerId});}}});
 let fail='',malformedCalendar=false,ranking:unknown=null;
 const run=()=>sync.refreshLeetcode(s,'owner-A',c,'Fixture',async(_url,options)=>{
  const body=JSON.parse(String(options?.body));requests.push({handle:body.variables.username,query:body.query});
  const kind=body.query.includes('recentAcSubmissionList')?'solves':body.query.includes('userContestRanking')?'contests':'calendar';
  if(fail===kind||fail==='all')throw Error('private provider details');
  return Response.json({...(kind==='solves'&&errorPath?{errors:[{path:errorPath,message:'private diagnostic'}]}:{}),data:kind==='solves'?{matchedUser:{submitStatsGlobal:{acSubmissionNum:solves}},recentAcSubmissionList:list}:kind==='contests'?{userContestRankingHistory:[entry],userContestRanking:ranking}:{matchedUser:{userCalendar:{submissionCalendar:malformedCalendar?'[]':'{"1700000000":3}'}}}});
 });
 return {s,c,captures,requests,run,list:(value:typeof list)=>{list=value;},errorAt:(value:string[]|undefined)=>{errorPath=value;},failCapture:(value:string)=>{failedCapture=value;},fail:(value:string)=>{fail=value;},malformedCalendar:()=>{malformedCalendar=true;},ranking:(value:unknown)=>{ranking=value;}};
}
test('public profile refresh resumes after a signed-in import and clears stale overall ranking',async()=>{
 const f=fixture();f.c.data={browserObservedAt:first.at};f.c.stats={contestRating:1600,globalRanking:20,custom:2};
 await f.run();const d=profile.providerProfile(f.c);
 assert.equal(f.c.stats.All,10);assert.equal(f.c.stats.contestRating,undefined);assert.equal(f.c.stats.globalRanking,undefined);assert.equal(f.c.stats.custom,2);
 assert.equal(d.leetcodeRankingStatus,'unranked');assert.equal(d.contests?.[0].rank,null);assert.equal(d.contests?.[0].solved,0);assert.equal(d.contests?.[0].rating,1500);assert.equal(profile.rankedRating(d.contests![0]),null);
 assert.equal(d.leetcodeObserved?.contests?.source,'public');assert.equal(Object.values(d.calendar!)[0],3);
 assert.equal(f.requests.length,3);assert(f.requests.every(r=>r.handle==='Fixture'));assert.deepEqual(f.captures,[{owner:'owner-A',providerId:'123'}]);
});
test('contest failure retains old history while calendar and recent submissions advance',async()=>{
 const f=fixture();lc.applyLeetcodeProfile(f.c,unranked,first);const old=JSON.stringify(profile.providerProfile(f.c).contests);f.fail('contests');await f.run();
 assert.equal(JSON.stringify(profile.providerProfile(f.c).contests),old);assert.equal(f.c.stats?.All,10);assert.equal(f.captures.length,1);assert.equal(Object.values(profile.providerProfile(f.c).calendar!)[0],3);assert.match(profile.providerProfile(f.c).contestError!,/retained/);assert.equal(f.c.status,'partial');assert(!f.c.message?.includes('private'));
});
test('invalid calendar cannot block contest or solved count updates or erase saved daily activity',async()=>{
 const f=fixture();lc.applyLeetcodeProfile(f.c,{calendar:'{"1000":2}'},first);const previous=JSON.stringify(profile.providerProfile(f.c).calendar);f.malformedCalendar();await f.run();
 assert.equal(JSON.stringify(profile.providerProfile(f.c).calendar),previous);assert.equal(profile.providerProfile(f.c).contests?.length,1);assert.equal(f.c.stats?.All,10);assert.match(profile.providerProfile(f.c).calendarError!,/retained/);
});
test('all provider failures retain saved evidence and return sanitized error status',async()=>{
 const f=fixture();lc.applyLeetcodeProfile(f.c,{...unranked,solves,calendar:'{}'},first);f.fail('all');await f.run();assert.equal(f.c.status,'error');assert.equal(profile.providerProfile(f.c).contests?.length,1);assert.equal(f.c.stats?.All,10);assert.equal(f.captures.length,0);assert(!f.c.message?.includes('private'));
});
test('submission checks distinguish empty, field errors and metadata-only progress',async()=>{
 const f=fixture();f.list([]);await f.run();
 const empty=f.c.submissionCheck!;
 assert.equal(empty.handle,'fixture');assert.equal(empty.outcome,'complete');assert.equal(empty.returned,0);
 assert.equal(empty.lastHeadSuccessAt,empty.checkedAt);assert.equal(empty.latestSavedSubmissionAt,undefined);
 f.errorAt(['recentAcSubmissionList']);await f.run();
 assert.equal(f.c.stats?.All,10);assert.equal(f.c.submissionCheck?.outcome,'failed');assert.equal(f.c.submissionCheck?.returned,undefined);
 assert.equal(f.c.submissionCheck?.lastHeadSuccessAt,empty.lastHeadSuccessAt);assert.equal(f.captures.length,0);
 f.errorAt(['matchedUser','submitStatsGlobal']);f.list([submitted]);await f.run();
 assert.equal(f.c.submissionCheck?.outcome,'complete');assert.equal(f.c.submissionCheck?.latestSavedSubmissionAt,'2023-11-14T22:13:20.000Z');
 assert.equal(f.captures.length,1);assert.equal(f.requests.length,9);assert(!f.c.message.includes('private'));
});

test('timestamp validation and capture failures preserve the prior successful check',async()=>{
 const f=fixture();await f.run();const confirmed=f.c.submissionCheck!;
 f.list([{...submitted,timestamp:'999999999999999999'}]);await f.run();
 assert.equal(f.c.submissionCheck?.outcome,'failed');assert.equal(f.c.submissionCheck?.lastHeadSuccessAt,confirmed.lastHeadSuccessAt);assert.equal(f.captures.length,1);
 f.list([{...submitted,id:'124',timestamp:'1700000002'},{...submitted,id:'125',timestamp:'1700000003'}]);f.failCapture('125');await f.run();
 const partial=f.c.submissionCheck!;
 assert.equal(partial.outcome,'partial');assert.equal(partial.headIncomplete,true);assert.equal(partial.returned,2);
 assert.equal(partial.lastHeadSuccessAt,confirmed.lastHeadSuccessAt);
 assert.equal(partial.latestSavedSubmissionAt,'2023-11-14T22:13:22.000Z');assert(!f.c.message.includes('private'));
 f.list([]);f.failCapture('');await f.run();assert.equal(f.c.submissionCheck?.latestSavedSubmissionAt,partial.latestSavedSubmissionAt);
});

test('section freshness survives persistence and an older browser observation cannot overwrite a later public refresh',()=>{
 const f=fixture();lc.applyLeetcodeProfile(f.c,{...unranked,solves,calendar:'{}'},later);f.c.data=JSON.parse(JSON.stringify(f.c.data));
 assert.equal(lc.applyLeetcodeProfile(f.c,{history:[],ranking:null,solves:solves.map(r=>({...r,count:1})),calendar:'{"1000":1}'},first),false);
 assert.equal(f.c.stats?.All,10);assert.equal(profile.providerProfile(f.c).contests?.length,1);assert.deepEqual(profile.providerProfile(f.c).calendar,{});
});
test('a valid empty contest history removes old results and overall rating',()=>{
 const f=fixture();lc.applyLeetcodeProfile(f.c,{history:[{...entry,ranking:10}],ranking:{rating:1700,globalRanking:10,attendedContestsCount:1}},first);
 assert.equal(f.c.stats?.contestRating,1700);lc.applyLeetcodeProfile(f.c,{history:[],ranking:null},later);assert.deepEqual(profile.providerProfile(f.c).contests,[]);assert.equal(f.c.stats?.contestRating,undefined);assert.equal(f.c.stats?.contests,0);
});
test('combined signed-in payload validates atomically instead of partly overwriting saved evidence',()=>{
 const f=fixture();lc.applyLeetcodeProfile(f.c,{...unranked,solves,calendar:'{}'},first);const previous=JSON.stringify(f.c);
 for(const invalid of [{solves:solves.slice(0,1)},{solves:[solves[0],solves[0],solves[0],solves[0]]},{...unranked,solves:solves.map(r=>({...r,count:3})),calendar:'{"bad":1}'},{...unranked,calendar:'{"1000":-1}'},{history:[{...entry,ranking:-1}],ranking:null}]){assert.throws(()=>lc.applyLeetcodeProfile(f.c,invalid,later));assert.equal(JSON.stringify(f.c),previous);}
});
function routeFixture(){
 let state=initialWorkspace(),saves=0;state.identity!.handles.leetcode='Fixture';
 class HttpError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status;}}
 const route=moduleAt<typeof import('../app/api/capture/profile/route.ts')>('app/api/capture/profile/route.ts',{'zod':{z},'@/lib/domain/profile':profile,'@/lib/domain/leetcode-profile':lc,
 '@/lib/server/http':{owner:async()=> 'owner-A',body:(r:Request)=>r.json(),json:(v:unknown)=>Response.json(v),HttpError,endpoint:async(run:()=>Promise<Response>)=>{try{return await run();}catch(error){return Response.json({error:error instanceof Error?error.message:String(error)},{status:error instanceof HttpError?error.status:422});}}},
 '@/lib/server/store':{load:async()=>structuredClone(state),save:async(owner:string,s:Workspace,revision:number)=>{assert.equal(owner,'owner-A');assert.equal(revision,state.revision);saves++;state=s;state.revision++;}},
 });
 const send=(input:unknown,owner='owner-A')=>route.POST(new Request('https://orbit.invalid/api/capture/profile',{method:'POST',headers:{'X-Orbit-Owner':owner},body:JSON.stringify(input)}));
 return {send,get saves(){return saves;},get state(){return state;}};
}
test('paired browser profile remains compatible with existing extension payload and account scope',async()=>{
 const f=routeFixture(),payload={handle:'Fixture',solves,...unranked,calendar:'{}'};
 assert.equal((await f.send(payload,'owner-B')).status,409);assert.equal((await f.send({...payload,handle:'Other'})).status,409);assert.equal(f.saves,0);
 assert.equal((await f.send(payload)).status,200);assert.equal(f.saves,1);assert.equal(profile.providerProfile(f.state.connections.find(c=>c.id==='leetcode')).leetcodeObserved?.contests?.source,'browser');
});
test('malformed paired calendar cannot save a partial profile',async()=>{
 const f=routeFixture();assert.equal((await f.send({handle:'Fixture',solves,...unranked,calendar:'[]'})).status,422);assert.equal(f.saves,0);
});
