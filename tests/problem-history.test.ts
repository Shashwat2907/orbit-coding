import {test} from 'node:test';
import assert from 'node:assert/strict';
import {problemIdentity,workPeriods,problemFindings,taskForSubmission,registerObservedProblem} from '../lib/domain/problem-history.ts';
import type {Attempt,Task,Session,Workspace} from '../lib/domain/types.ts';
const a=(id:string,verdict:string,timestamp:string,extra:Partial<Attempt>={}):Attempt=>({id,verdict,timestamp,provider:'leetcode',providerId:id,problemUrl:'https://leetcode.com/problems/two-sum/',title:'Two Sum',language:'C++',assistance:'Unknown',...extra});
test('identifies the same problem across platform routes without merging different contests',()=>{
 assert.equal(problemIdentity('https://leetcode.com/problems/two-sum/submissions/123/?envType=daily-question'),'leetcode:two-sum');
 assert.equal(problemIdentity('https://codeforces.com/contest/100/problem/A'),problemIdentity('https://codeforces.com/problemset/problem/100/A'));
 assert.notEqual(problemIdentity('https://codeforces.com/contest/101/problem/A'),problemIdentity('https://codeforces.com/contest/100/problem/A'));
});
test('new recorded session separates revision work from original attempts',()=>{
 const rows=[a('1','Wrong Answer','2026-10-09T08:00:00Z',{sessionId:'first'}),a('2','Accepted','2026-10-09T08:10:00Z',{sessionId:'first'}),a('3','Accepted','2026-10-09T08:20:00Z',{sessionId:'revision'})];
 assert.equal(workPeriods(rows).length,2);assert.equal(workPeriods(rows)[1].basis,'recorded session');
 assert.equal(problemFindings(rows).find(x=>x.category==='Debugging')?.title,'Accepted after 2 observed submissions');
});
test('missing sessions are labeled inference, and clock gaps do not claim revision intent',()=>{
 const groups=workPeriods([a('1','Accepted','2026-10-09T08:00:00Z'),a('2','Accepted','2026-10-10T08:00:00Z')]);
 assert.equal(groups.length,2);assert.ok(groups.every(g=>g.basis==='inferred gap'));assert.ok(groups.every(g=>!g.label.includes('revision')));
});
test('counts only terminal failure evidence and never calls changes a strategy pivot',()=>{
 const findings=problemFindings([a('1','Pending','2026-10-09T08:00:00Z'),a('2','Time Limit Exceeded','2026-10-09T08:01:00Z'),a('3','Time Limit Exceeded','2026-10-09T08:02:00Z')]);
 assert.equal(findings.find(f=>f.category==='Efficiency')?.evidenceIds.length,2);
 assert.equal(findings.find(f=>f.category==='Coverage')?.evidenceIds.length,3);
 assert.ok(!findings.some(f=>f.title.includes('strategy')));
});

test('old submissions cannot complete a later revision; current work links to its due learning task',()=>{
 const tasks=[{id:'first',track:'dsa',resource:'https://leetcode.com/problems/two-sum/',date:'2026-10-01',status:'not_started'},{id:'revision',track:'dsa',resource:'https://leetcode.com/problems/two-sum/',date:'2026-10-10',status:'not_started'}] as Task[];
 assert.equal(taskForSubmission(tasks,[],tasks[0].resource,'2026-10-09T08:00:00Z')?.id,'first');
 assert.equal(taskForSubmission(tasks,[],tasks[0].resource,'2026-10-10T08:00:00Z')?.id,'revision');
 tasks[0].status='done';assert.equal(taskForSubmission(tasks,[],tasks[0].resource,'2026-10-09T08:00:00Z'),undefined);
 const active=[{id:'session',taskId:'first',startedAt:'2026-10-11T08:00:00Z',endedAt:null}] as Session[];tasks[0].status='in_progress';assert.equal(taskForSubmission(tasks,active,tasks[0].resource,'2026-10-10T08:00:00Z')?.id,'revision');
});
test('observed problems register once, preserve personal notes and retain newest accepted date',()=>{
 const s={problems:[]} as unknown as Workspace;const input=a('1','Wrong Answer','2026-10-09T08:00:00Z');
 const p=registerObservedProblem(s,input);assert.equal(p.sourceRow,0);assert.equal(p.assistance,'Unknown');assert.equal(p.lastSolved,'');p.notes='Check overflow';
 registerObservedProblem(s,{...input,problemUrl:input.problemUrl+'submissions/123/',verdict:'Accepted',timestamp:'2026-10-10T08:00:00Z'});
 registerObservedProblem(s,{...input,verdict:'Accepted'});assert.equal(s.problems.length,1);assert.equal(p.notes,'Check overflow');assert.equal(p.lastSolved,'2026-10-10T08:00:00Z');
});
test('captured editing periods separate retry groups without assuming a revision',()=>{
 const periods=workPeriods([a('1','Wrong Answer','2026-10-09T08:00:00Z',{editorEpisodeId:'editor-1'}),a('2','Accepted','2026-10-09T08:03:00Z',{editorEpisodeId:'editor-2'})]);assert.equal(periods.length,2);assert.equal(periods[0].basis,'captured editor period');
});

test('matching platform metadata repairs observed titles and preserves imported labels and original capture',()=>{
 const s={problems:[]} as unknown as Workspace;const input={...a('1','Wrong Answer','2026-10-14T08:00:00Z'),title:'APPROACH'};
 const p=registerObservedProblem(s,input);p.notes='My invariant';registerObservedProblem(s,{...input,title:'Two Sum'});
 assert.equal(p.title,'Two Sum');assert.equal(p.titleHistory?.[0].title,'APPROACH');assert.equal(p.notes,'My invariant');
 p.source='Original sheet';p.title='My custom practice title';registerObservedProblem(s,{...input,title:'Two Sum'});assert.equal(p.title,'My custom practice title');
});

test('only an explicitly started matching session can select a future revision early',()=>{
 const url='https://leetcode.com/problems/two-sum/';
 const tasks=[{id:'overdue',track:'dsa',resource:url,date:'2026-10-01',status:'not_started'},{id:'early',track:'dsa',resource:url,date:'2026-10-18',status:'in_progress'}] as Task[];
 const session={id:'session',taskId:'early',startedAt:'2026-10-17T08:00:00Z',endedAt:null} as Session;
 assert.equal(taskForSubmission(tasks,[session],url,'2026-10-17T08:05:00Z')?.id,'early');
 assert.equal(taskForSubmission(tasks,[],url,'2026-10-17T08:05:00Z')?.id,'overdue');
 assert.equal(taskForSubmission(tasks,[session],url,'2026-10-17T07:59:00Z')?.id,'overdue');
 assert.equal(taskForSubmission(tasks,[{...session,endedAt:'2026-10-17T08:01:00Z'}],url,'2026-10-17T08:05:00Z')?.id,'overdue');
 assert.equal(taskForSubmission(tasks,[session],'https://leetcode.com/problems/three-sum/','2026-10-17T08:05:00Z'),undefined);
});
