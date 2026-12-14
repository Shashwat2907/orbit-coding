import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {addTrackedProblem} from '../lib/domain/problem-metadata.ts';
import {codeforcesParticipationHistory} from '../lib/domain/codeforces-participation.ts';
import {buildContestReview,contestReviewId,contestReviewsSchema,contestSelection,saveContestReview} from '../lib/domain/contest-review.ts';
import {providerProfile} from '../lib/domain/profile.ts';
import type {Attempt,Workspace} from '../lib/domain/types.ts';

const now=Date.parse('2026-12-06T09:00:00Z');
const start=Date.parse('2026-12-06T05:00:00Z')/1000;
const url=(index:string)=>'https://codeforces.com/problemset/problem/42/'+index;
function attempt(id:string,index:string,type:NonNullable<Attempt['codeforcesParticipation']>['type'],verdict:string,seconds:number,session?:number):Attempt{
 return {id,providerId:id,title:index,provider:'codeforces',problemUrl:url(index),verdict,timestamp:new Date(seconds*1000).toISOString(),assistance:'Unknown',language:'cpp',
  codeforcesParticipation:{type,contestId:42,source:'codeforces-api',startTimeSeconds:session}};
}
function fixture(){
 const s=initialWorkspace();
 for(const index of ['A','B','C','D','E'])addTrackedProblem(s,{url:url(index),title:'Problem '+index},null);
 s.attempts=[
  attempt('round-a','A','CONTESTANT','WRONG_ANSWER',start+600),
  attempt('round-b','B','CONTESTANT','WRONG_ANSWER',start+900),
  attempt('round-e','E','CONTESTANT','WRONG_ANSWER',start+900),
  attempt('practice-a','A','PRACTICE','OK',start+4000),
  attempt('practice-d','D','PRACTICE','OK',start+7000),
  attempt('virtual-c','C','VIRTUAL','TIME_LIMIT_EXCEEDED',start+7200,start+6600),
  attempt('virtual-other','E','VIRTUAL','WRONG_ANSWER',start+9000,start+8400),
 ];
 setHistory(s);return s;
}
function setHistory(s:Workspace){
 s.connections=[
  {id:'codeforces',label:'Codeforces',status:'partial',message:'Partial',data:{codeforcesParticipation:codeforcesParticipationHistory(s.attempts,new Date(now).toISOString())}},
  {id:'leetcode',label:'LeetCode',status:'partial',message:'Partial',data:{contests:[{id:'leetcode:42',provider:'leetcode',title:'Weekly',timestamp:'2026-12-05T04:00:00Z',rank:50,rating:1700,solved:3,total:4}]}},
 ];
}
test('uncertain, solved, practice-only and skipped problems cannot become the upsolve',()=>{
 const s=fixture(),selection=contestSelection(s,'codeforces:42')!;
 assert.equal(buildContestReview(s,selection,undefined,now).candidate,undefined);
 const result=buildContestReview(s,selection,{finished:true,durationSeconds:3600},now);
 assert.equal(result.observedAttempts,3);assert.equal(result.observedSolved,0);assert.equal(result.observedPracticeSolves,2);
 assert.equal(result.candidate?.attemptId,'round-b');
 s.attempts.push(attempt('judging-b','B','PRACTICE','TESTING',start+8000));
 assert.equal(buildContestReview(s,selection,{finished:true},now).candidate?.attemptId,'round-e');
});
test('virtual reviews wait for elapsed duration and exclude other virtual starts',()=>{
 const s=fixture(),id='codeforces:42:VIRTUAL:'+(start+6600),selection=contestSelection(s,id)!;
 assert.equal(buildContestReview(s,selection,{finished:true,durationSeconds:3600},(start+8000)*1000).candidate,undefined);
 const result=buildContestReview(s,selection,{finished:true,durationSeconds:3600},now);
 assert.equal(result.observedAttempts,1);assert.equal(result.observedPracticeSolves,0);
 assert.equal(result.candidate?.attemptId,'virtual-c');
 assert.equal(contestSelection(s,'codeforces:42:VIRTUAL:'+(start+2)),undefined);
});
test('own goals and reflections are private versioned records, including for LeetCode results',()=>{
 const s=fixture(),selection=contestSelection(s,'leetcode:42')!;
 assert.equal(buildContestReview(s,selection,undefined,now).candidate,undefined);
 assert.equal(saveContestReview(s,selection,{goal:'Try all four statements',reflection:'',expectedVersion:0},new Date(now)),'saved');
 assert.equal(saveContestReview(s,selection,{goal:'Stale',reflection:'',expectedVersion:0}),'conflict');
 assert.equal(saveContestReview(s,selection,{goal:'Try all four statements',reflection:'Read constraints first.',expectedVersion:1},new Date(now)),'saved');
 assert.equal(contestReviewsSchema.parse(s.contestReviews)['leetcode:42'].version,2);
 assert.equal(contestReviewId.safeParse('__proto__').success,false);
});

test('rated result and finished virtual session remain separate even when they use the same round',()=>{
 const s=fixture(),codeforces=s.connections[0];
 const data=codeforces.data as import('../lib/domain/profile.ts').ProviderProfile;
 data.contests=[{id:'codeforces:42',provider:'codeforces',title:'Rated round',timestamp:new Date((start+3600)*1000).toISOString(),rating:1500,rank:17}];
 const official=contestSelection(s,'codeforces:42')!;
 const virtual=contestSelection(s,'codeforces:42:VIRTUAL:'+(start+6600))!;
 assert.equal(official.record?.rank,17);
 assert.equal(virtual.record,undefined);
 assert.equal(buildContestReview(s,official,undefined,now).candidate?.attemptId,'round-b');
 assert.equal(buildContestReview(s,virtual,undefined,now).candidate,undefined);
 assert.equal(buildContestReview(s,official,{finished:false},now).candidate,undefined);
});

test('the official suggestion uses the round’s prior rating and saved platform ratings only',()=>{
 const s=fixture();
 const connection=s.connections.find(connection=>connection.id==='codeforces')!;
 const record={id:'codeforces:42',provider:'codeforces',title:'Round',timestamp:new Date(start*1000+3600000).toISOString(),
  rank:42,rating:1800,previousRating:1500};
 connection.data={...providerProfile(connection),contests:[record],rating:2000};
 const b=s.problems.find(problem=>problem.title==='Problem B')!,e=s.problems.find(problem=>problem.title==='Problem E')!;
 b.platformRating=1700;e.platformRating=1500;
 const suggestion=()=>buildContestReview(s,contestSelection(s,record.id)!,undefined,now).candidate;
 assert.equal(suggestion()?.attemptId,'round-e');
 assert.match(suggestion()!.check,/boundary case/i);
 e.platformRating=1300;
 assert.equal(suggestion()?.attemptId,'round-b','distance ties use natural contest index');
 e.platformRating=0;
 assert.equal(suggestion()?.attemptId,'round-b');
 e.platformRating=1500;record.previousRating=0;
 assert.equal(suggestion()?.attemptId,'round-b','current rating is not a ranking substitute');
});

test('only valid, unique and observed contest submissions count toward the suggestion',()=>{
 const s=fixture();
 for(const index of ['B2','B10'])addTrackedProblem(s,{url:url(index),title:index},null);
 s.attempts=[
  attempt('natural-2','B2','CONTESTANT','TIME_LIMIT_EXCEEDED',start+100),
  attempt('natural-10','B10','CONTESTANT','WRONG_ANSWER',start+100),
  {...attempt('clone','B2','CONTESTANT','TIME_LIMIT_EXCEEDED',start+100),providerId:'natural-2'},
  {...attempt('invalid','B2','PRACTICE','OK',start+200),timestamp:'2026-02-31T08:00:00Z'},
  attempt('future','B2','PRACTICE','OK',now/1000+60),
  attempt('unknown','A','CONTESTANT','UNRECOGNIZED',start+100),
  attempt('ambiguous','A','CONTESTANT','WRONG_ANSWER',start+100),
  {...attempt('ambiguous-alt','C','CONTESTANT','WRONG_ANSWER',start+100),providerId:'ambiguous'},
 ];
 setHistory(s);
 const result=buildContestReview(s,contestSelection(s,'codeforces:42')!,{finished:true,durationSeconds:3600,startTimeSeconds:start},now);
 assert.equal(result.observedAttempts,3);
 assert.equal(result.observedPracticeSolves,0);
 assert.equal(result.practiceWindow,'after-session');
 assert.equal(result.candidate?.attemptId,'natural-2');
 assert.match(result.candidate!.check,/worst-case/);
});
