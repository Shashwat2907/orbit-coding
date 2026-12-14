import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {addTrackedProblem} from '../lib/domain/problem-metadata.ts';
import {recentContestPerformance} from '../lib/domain/performance-review.ts';
import {coachingProfileEvidence,learningProfile,requestedPracticeHistory} from '../lib/domain/learning-profile.ts';
import {recentWorkspaceAttempts,recentWorkspaceSessions} from '../lib/domain/learning-evidence.ts';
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
test('profile requires different problems and days, and independent solves need a delayed recall',()=>{
 const s=initialWorkspace(),a=problem(s,'a'),b=problem(s,'b'),c=problem(s,'c','Trees'),d=problem(s,'d','Trees');
 const profile=()=>learningProfile(s,new Date(now));
 s.attempts=[attempt(a,'a','Accepted',base,'Independent'),attempt(b,'b','Accepted','2026-12-02T05:00:00Z','Independent'),
  attempt(c,'c1','Wrong Answer'),attempt(c,'c2','Wrong Answer','2026-12-03T05:00:00Z')];
 assert.deepEqual(profile().observations,[]);
 s.attempts.push(attempt(d,'d','Wrong Answer','2026-12-04T05:00:00Z'));
 s.practiceReviews={'leetcode:a':{intervalDays:3,due:'2026-12-08',enrolledAt:base,version:2,lastRecall:{at:'2026-12-05T04:00:00Z',outcome:'difficult'}}};
 const observed=profile().observations;
 assert.deepEqual(observed.map(x=>x.kind),['repeated-verdict','delayed-recall']);
 assert.deepEqual(observed[0].evidence.map(item=>item.id),['d','c2']);
 assert.equal(observed[0].next.problemId,d.id);
 assert.match(observed[0].next.exercise,/edge case/);
 assert.deepEqual(observed[1].evidence.map(item=>item.id),['a','b',a.id]);
 s.practiceReviews['leetcode:a'].lastRecall!.outcome='assisted';d.lastSolved='2026-12-05T04:00:00Z';
 assert.deepEqual(profile().observations,[]);
});

test('profile abstains on cold starts, old evidence, unknown assistance and mixed verdicts',()=>{
 const s=initialWorkspace(),a=problem(s,'a'),b=problem(s,'b'),k=problem(s,'42/A','Arrays','codeforces');
 const profile=()=>learningProfile(s,new Date(now));
 assert.equal(profile().observations.length,0);
 s.attempts=[attempt(a,'a','Accepted',base),attempt(b,'b','Accepted','2026-12-02T05:00:00Z','Independent')];
 s.practiceReviews={'leetcode:b':{intervalDays:3,due:'2026-12-08',enrolledAt:base,version:2,lastRecall:{at:'2026-12-05T04:00:00Z',outcome:'confident'}}};
 assert.equal(profile().observations.length,0);
 s.attempts=[attempt(a,'old','Wrong Answer','2026-08-01T05:00:00Z'),attempt(a,'fixture','Wrong Answer',base),
  attempt(b,'b','Time Limit Exceeded','2026-12-02T05:00:00Z'),attempt(k,'k','TIME_LIMIT_EXCEEDED','2026-12-04T05:00:00Z')];
 s.attempts[1].providerId='local-test-review';
 assert.equal(profile().observations.length,0);
 s.attempts.push(attempt(a,'fresh','Time Limit Exceeded',base));
 assert.deepEqual(profile().observations[0].evidence.map(item=>item.id),['b','fresh']);
 assert.match(profile().observations[0].next.exercise,/largest valid input/);
 s.attempts.push(attempt(a,'resolved','Accepted','2026-12-03T05:00:00Z'));
 assert.equal(profile().observations.length,0);
});

test('suggested problem respects snoozes and profile evidence stays scoped to relevant practice',()=>{
 const s=initialWorkspace(),a=problem(s,'a'),b=problem(s,'b'),c=problem(s,'c','Trees');
 a.notes='private notebook';b.statement='private problem statement';
 s.settings.coachingStyle='question';
 s.attempts=[{...attempt(a,'first','Wrong Answer'),codeKey:'private source key'},attempt(b,'second','WRONG_ANSWER','2026-12-03T05:00:00Z')];
 s.practiceReviews={'leetcode:b':{intervalDays:3,due:'2026-12-04',enrolledAt:base,version:2,snoozedUntil:'2026-12-10'}};
 const profile=learningProfile(s,new Date(now));
 assert.equal(profile.coachingStyle,'question');
 assert.equal(profile.observations[0].next.problemId,a.id);
 const signal=coachingProfileEvidence(profile,a,'Can I have a hint?');
 assert.equal(signal?.evidence.length,2);
 assert.deepEqual(signal?.evidence.map(item=>item.kind==='submission'&&item.id),['second','first']);
 assert.doesNotMatch(JSON.stringify(signal),/private|notes|statement|codeKey/);
 assert.equal(coachingProfileEvidence(profile,c,'Can I have a hint?'),undefined);
 const general='What should I practice next, based on my saved attempts?';
 assert(requestedPracticeHistory(general));
 assert.deepEqual(coachingProfileEvidence(profile,undefined,general),signal);
 assert.equal(coachingProfileEvidence(profile,undefined,'What should I practice next, based on my saved attempts in Trees?'),undefined);
 assert.equal(requestedPracticeHistory('Can I have a hint?'),false);
});

test('the browser projection and full reply state choose the same practice evidence',()=>{
 const s=initialWorkspace(),a=problem(s,'a'),b=problem(s,'b'),c=problem(s,'c');
 const endedSession={taskId:'earlier-task',startedAt:base,endedAt:base,resumedAt:null,pausedAt:null,seconds:1};
 s.sessions=[{id:'old-session',...endedSession},...Array.from({length:180},(_,i)=>({id:'filler-'+i,...endedSession}))];
 s.attempts=[attempt(a,'first','Wrong Answer',base),attempt(b,'second','Wrong Answer','2026-12-03T05:00:00Z'),
  {...attempt(c,'excluded-session','Wrong Answer','2026-12-04T05:00:00Z'),sessionId:'old-session'},
  ...Array.from({length:198},(_,i)=>attempt(c,'filler-'+i,'Pending','2026-12-02T05:00:00Z'))];
 const projected={...s,attempts:recentWorkspaceAttempts(s.attempts),sessions:recentWorkspaceSessions(s.sessions)};
 const profile=learningProfile(s,new Date(now));
 assert.deepEqual(learningProfile(projected,new Date(now)),profile);
 assert.equal(profile.observations.length,0);
 s.attempts.splice(-2,2);
 assert.deepEqual(learningProfile(s,new Date(now)).observations[0].evidence.map(item=>item.id),['second','first']);
});
