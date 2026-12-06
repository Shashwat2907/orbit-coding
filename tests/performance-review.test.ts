import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {addTrackedProblem} from '../lib/domain/problem-metadata.ts';
import {recentContestPerformance,skillObservations} from '../lib/domain/performance-review.ts';
import type {Attempt,Problem,Workspace} from '../lib/domain/types.ts';

const base='2026-12-01T05:00:00Z',now=Date.parse('2026-12-06T06:00:00Z');
function problem(s:Workspace,slug:string,tag='Arrays',platform='leetcode'){
 return addTrackedProblem(s,{url:platform==='leetcode'?'https://leetcode.com/problems/'+slug+'/':'https://codeforces.com/problemset/problem/'+slug},{title:slug,tags:[tag]}).problem;
}
function attempt(problem:Problem,id:string,verdict:string,at=base,assistance='Unknown'):Attempt{
 return {id,providerId:id,provider:problem.url.includes('codeforces')?'codeforces':'leetcode',problemUrl:problem.url,title:problem.title,verdict,timestamp:at,language:'cpp',assistance};
}
test('contest snapshot links repeated official attempts and updates after a later acceptance',()=>{
 const s=initialWorkspace(),p=problem(s,'42/A','Math','codeforces'),q=problem(s,'42/B','Math','codeforces');
 s.connections.find(c=>c.id==='codeforces')!.data={contests:[
  {id:'codeforces:42',provider:'codeforces',title:'Round 42',rank:20,rating:1520,previousRating:1500,timestamp:'2026-12-03T00:00:00Z'},
  {id:'codeforces:40',provider:'codeforces',title:'Round 40',rank:40,rating:1500,timestamp:'2026-11-23T00:00:00Z'},
 ]};
 const official={source:'codeforces-api',type:'CONTESTANT',contestId:42} as const;
 s.attempts=[
  {...attempt(p,'p1','WRONG_ANSWER'),codeforcesParticipation:official},
  {...attempt(p,'p2','TIME_LIMIT_EXCEEDED','2026-12-01T05:50:00Z'),codeforcesParticipation:official},
  {...attempt(q,'q1','OK'),codeforcesParticipation:{...official,type:'VIRTUAL'}},
 ];
 const summary=recentContestPerformance(s,now)!;
 assert.equal(summary.ratingChange,20);assert.equal(summary.observedProblems,1);assert.equal(summary.observedAccepted,0);
 assert.equal(summary.point?.evidence?.id,'p2');assert.match(summary.comparison!,/#40/);
 s.attempts.push(attempt(p,'p3','OK','2026-12-04T07:00:00Z'));
 assert.equal(recentContestPerformance(s,now)?.point,undefined);
});
test('LeetCode aggregates retain their coverage boundary and offer a reflection prompt',()=>{
 const s=initialWorkspace();
 s.connections[0].data={contests:[{id:'leetcode:52',provider:'leetcode',title:'Weekly',rank:null,rating:1500,timestamp:base,solved:2,total:4}]};
 const summary=recentContestPerformance(s,now)!;
 assert.equal(summary.solved,2);assert.equal(summary.observedProblems,undefined);assert.equal(summary.ratingChange,undefined);
 assert.equal(summary.total,4);assert.match(summary.point!.text,/Problem-level attempts are unavailable/);assert.equal('evidence' in summary.point!,false);
});
test('skill observations require distinct problems, distinct days and delayed recall for a strength',()=>{
 const s=initialWorkspace(),a=problem(s,'a'),b=problem(s,'b'),c=problem(s,'c','Trees'),d=problem(s,'d','Trees');
 s.attempts=[attempt(a,'a','Accepted',base,'Independent'),attempt(b,'b','Accepted','2026-12-02T05:00:00Z','Independent'),
  attempt(c,'c1','Wrong Answer'),attempt(c,'c2','Wrong Answer','2026-12-03T05:00:00Z')];
 assert.deepEqual(skillObservations(s,'2026-12-06'),[]);
 s.attempts.push(attempt(d,'d','Wrong Answer','2026-12-04T05:00:00Z'));
 s.practiceReviews={'leetcode:a':{intervalDays:3,due:'2026-12-08',enrolledAt:base,version:2,lastRecall:{at:'2026-12-05T04:00:00Z',outcome:'difficult'}}};
 const observed=skillObservations(s,'2026-12-06');
 assert.deepEqual(observed.map(x=>x.kind),['Strength','Weakness to check']);
 assert(observed[0].evidence.some(item=>item.kind==='problem'&&item.id===a.id));
 s.practiceReviews['leetcode:a'].lastRecall!.outcome='assisted';d.lastSolved='2026-12-05T04:00:00Z';
 assert.deepEqual(skillObservations(s,'2026-12-06'),[]);
});
