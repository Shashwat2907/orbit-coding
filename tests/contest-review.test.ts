import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {addTrackedProblem} from '../lib/domain/problem-metadata.ts';
import {codeforcesParticipationHistory} from '../lib/domain/codeforces-participation.ts';
import {buildContestReview,contestReviewId,contestReviewsSchema,contestSelection,saveContestReview} from '../lib/domain/contest-review.ts';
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
