import {test} from 'node:test';
import assert from 'node:assert/strict';
import {confirmTaskCompletion,completionEvidence} from '../lib/domain/task-completion.ts';
import {saveEditorial,editorialText} from '../lib/domain/editorial.ts';
import {attemptReview} from '../lib/domain/attempt-review.ts';
import {reconcile} from '../lib/domain/reconcile.ts';
import type {Workspace,Task,Problem,Attempt} from '../lib/domain/types.ts';
const task=()=>({id:'revision',date:'2026-10-11',track:'dsa',status:'solved',resource:'https://leetcode.com/problems/two-sum/',prerequisite:''}) as Task;
const state=(t:Task)=>({tasks:[t],development:[],attempts:[{id:'old',providerId:'1',timestamp:'2026-06-01T10:00:00Z',problemUrl:t.resource,verdict:'Accepted'},{id:'test',providerId:'local-test-1',timestamp:'2026-10-11T10:00:00Z',problemUrl:t.resource,verdict:'Accepted'},{id:'wrong',providerId:'2',timestamp:'2026-10-11T10:00:00Z',problemUrl:t.resource,verdict:'Wrong Answer'}]}) as unknown as Workspace;
test('fresh revision completion excludes old acceptance, failed verdicts, and validation fixtures',()=>{
 const t=task(),s=state(t);assert.deepEqual(completionEvidence(s,t).ids,[]);
 assert.throws(()=>confirmTaskCompletion(s,t,{confirmCriteria:true,assistance:'Independent',completionMode:'captured'}),/No current evidence/);assert.equal(t.status,'solved');
 s.attempts.push({...s.attempts[2],id:'fresh',providerId:'3',verdict:'Accepted'});
 confirmTaskCompletion(s,t,{confirmCriteria:true,assistance:'Assisted',completionMode:'captured'});
 assert.equal(t.status,'assisted');assert.deepEqual(t.completion?.evidenceIds,['fresh']);assert.equal(t.date,'2026-10-11');
});
test('completion requires learning confirmation and prerequisite; missing capture stays explicitly self-reported',()=>{
 const t=task(),s=state(t);assert.throws(()=>confirmTaskCompletion(s,t,{assistance:'Independent',completionMode:'self_reported'}),/criteria/);
 t.prerequisite='missing';assert.throws(()=>confirmTaskCompletion(s,t,{confirmCriteria:true,assistance:'Independent',completionMode:'self_reported'}),/prerequisite/);t.prerequisite='p';s.tasks.push({...task(),id:'p',status:'solved'});assert.throws(()=>confirmTaskCompletion(s,t,{confirmCriteria:true,assistance:'Independent',completionMode:'self_reported'}),/prerequisite/);
 s.tasks[1].status='independent';confirmTaskCompletion(s,t,{confirmCriteria:true,assistance:'Independent',completionMode:'self_reported'});assert.equal(t.completion?.source,'self_reported');assert.deepEqual(t.completion?.evidenceIds,[]);
});
const review=()=>({classification:'fix',summary:'You changed the boundary guard.',changes:[{category:'Correctness',observation:'Handle empty input',evidence:'Current: if (nums.empty()) return 0;',nextStep:'Trace an empty input.'}],editorial:['Brute','Better','Optimal'].map(level=>({level,approach:'Method',intuition:'Avoid processing a missing element.',explanation:'Guard before iteration.',cpp:'#include <vector>\nint solve(std::vector<int>& nums) { return nums.empty() ? 0 : 1; }',walkthrough:'Empty input returns zero.',time:'O(1)',space:'O(1)',relationship:'alternative'})),uncertainty:'Illustrative reference code, not executed.',recallPrompt:'Explain the boundary guard.'});
test('editorial requires complete C++ and intuition for all approaches, renders fenced source without changing it',()=>{
 const parsed=attemptReview.parse(review());const a={id:'a',review:{...parsed,schemaVersion:2,generatedAt:'now',evidenceIds:['a']}} as Attempt;
 const text=editorialText(a);assert.equal((text.match(/```cpp/g)||[]).length,3);assert.ok(text.includes('### Intuition'));assert.ok(text.includes(parsed.editorial[0].cpp));
 const incomplete=review();delete (incomplete.editorial[0] as any).cpp;assert.equal(attemptReview.safeParse(incomplete).success,false);
});
test('editorial edits persist per attempt, reject stale devices and survive generated-review replacement',()=>{
 const p={id:'p'} as Problem;saveEditorial(p,{attemptId:'a',text:'My C++ notes',expectedVersion:0},'first');
 assert.throws(()=>saveEditorial(p,{attemptId:'a',text:'Stale draft',expectedVersion:0}),/another device/);assert.equal(p.editorialEdits?.a.text,'My C++ notes');
 saveEditorial(p,{attemptId:'b',text:'Different attempt',expectedVersion:0});assert.equal(p.editorialEdits?.a.version,1);
 const base={tasks:[],problems:[{id:'p'}],attempts:[],jobs:[],connections:[],messages:[],insights:[],sheetBaselines:{},aiUsage:{date:'2026-10-11',count:0}} as unknown as Workspace;
 const observed=structuredClone(base),current=structuredClone(base);observed.problems[0].statement='Captured constraints';current.problems[0]=p;
 const merged=reconcile(base,observed,current);assert.equal(merged.problems[0].editorialEdits?.a.text,'My C++ notes');assert.equal(merged.problems[0].statement,'Captured constraints');
});

test('missing constraints cannot display unqualified absolute optimality claims in generated references',()=>{const parsed=attemptReview.parse(review());parsed.uncertainty='Statement and constraints unavailable.';parsed.editorial[2].explanation='Reaches the absolute optimal runtime complexity.';parsed.editorial[2].intuition='This is the tightest theoretical bound without precomputation.';const text=editorialText({review:parsed} as Attempt);assert.ok(text.includes('Optimal candidate'));assert.ok(text.includes('Global optimality remains unverified'));assert.ok(!text.includes('absolute optimal'));assert.ok(!text.includes('tightest theoretical bound'));});


test('early revision evidence requires the explicitly linked task and a real matching session interval',()=>{
 const t=task();t.date='2026-10-18';const s=state(t);s.sessions=[{id:'early',taskId:t.id,startedAt:'2026-10-17T09:00:00Z',endedAt:'2026-10-17T10:00:00Z'}] as Workspace['sessions'];
 const fresh={...s.attempts[2],id:'early-accepted',providerId:'real-early',verdict:'Accepted',timestamp:'2026-10-17T09:30:00Z',taskId:t.id,sessionId:'early'};
 s.attempts.push(fresh);assert.deepEqual(completionEvidence(s,t).ids,['early-accepted']);
 for(const patch of [{sessionId:undefined},{taskId:undefined},{sessionId:'unrelated'},{timestamp:'2026-10-17T08:59:00Z'},{timestamp:'2026-10-17T10:01:00Z'}]){s.attempts[s.attempts.length-1]={...fresh,...patch};assert.deepEqual(completionEvidence(s,t).ids,[]);}
 s.attempts[s.attempts.length-1]=fresh;
 confirmTaskCompletion(s,t,{confirmCriteria:true,assistance:'Independent',completionMode:'captured'},'2026-10-17T10:02:00Z');
 assert.equal(t.status,'independent');assert.equal(t.date,'2026-10-18');assert.deepEqual(t.completion?.evidenceIds,['early-accepted']);
});
