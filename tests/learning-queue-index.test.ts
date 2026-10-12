import test from 'node:test';
import assert from 'node:assert/strict';
import {learningQueue,practiceKind} from '../lib/domain/learning-queue.ts';
import type {Workspace,Task,Problem,Attempt,Message} from '../lib/domain/types';
const url='https://leetcode.com/problems/two-sum/';
const task=(id:string,patch:Partial<Task>={})=>({id,title:id,track:'dsa',date:'2026-10-12',scope:'Core',type:'Revision',instructions:'Recall independently',resource:url,status:'not_started',...patch}) as Task;
const problem=(id='p',patch:Partial<Problem>={})=>({id,title:id,url,assistance:'Yes',revision:'No',...patch}) as Problem;
const attempt=(id:string,patch:Partial<Attempt>={})=>({id,provider:'leetcode',providerId:id,title:'Two Sum',problemUrl:url,verdict:'Accepted',timestamp:'2026-10-12T08:00:00Z',language:'C++',assistance:'Unknown',...patch}) as Attempt;
const hint=(timestamp:string,patch:Partial<Message>={})=>({id:'hint-'+timestamp,role:'assistant',text:'Use an invariant',intent:'hint',assistance:'hint',timestamp,conversationId:'problem:leetcode:two-sum',evidenceIds:[],...patch}) as Message;
const workspace=(patch:Partial<Workspace>={})=>({tasks:[],problems:[],attempts:[],messages:[],setupAcknowledged:true,settings:{startDate:'2026-10-01'},...patch}) as Workspace;

test('canonical link variants share revision evidence while unrelated problems remain separate',()=>{
 const state=workspace({problems:[problem(),problem('other',{url:'https://codeforces.com/contest/1900/problem/A'})],tasks:[task('late',{date:'2026-10-14'}),task('first',{resource:url+'description/?env=practice',date:'2026-10-11'})],attempts:[attempt('a',{problemUrl:url+'submissions/123/',review:{recallPrompt:'Explain the pointer invariant'} as Attempt['review']})]});
 const before=structuredClone(state),queue=learningQueue(state,'2026-10-12');assert.equal(queue.revisions.length,1);assert.equal(queue.revisions[0].taskId,'first');assert.equal(queue.revisions[0].prompt,'Explain the pointer invariant');assert.equal(queue.revisions[0].state,'due');assert.deepEqual(state,before);
});
test('a confirmed independent revision retires an older hint but retains a newer learning trigger',()=>{
 const state=workspace({problems:[problem()],tasks:[task('r',{status:'independent'})],attempts:[attempt('a',{taskId:'r'})],messages:[hint('2026-10-11T08:00:00Z')]});
 assert.equal(practiceKind(state.attempts[0],state.attempts,state.tasks),'revision');assert.equal(learningQueue(state,'2026-10-12').revisions.length,0);
 state.messages.push(hint('2026-10-12T09:00:00Z'));const revision=learningQueue(state,'2026-10-12').revisions[0];assert.equal(revision.reason,'Coached reasoning');assert.equal(revision.taskId,undefined);
 state.problems[0].revision='Yes';assert.equal(learningQueue(state,'2026-10-13').revisions.length,1);
});
test('optional and completed slots never create compulsory revision backlog',()=>{
 const state=workspace({problems:[problem()],tasks:[task('optional',{scope:'Optional',date:'2026-10-10'}),task('done',{status:'done'})]});assert.equal(learningQueue(state,'2026-10-12').revisions.length,0);assert.equal(learningQueue(state,'2026-10-12').missed.length,0);
 state.tasks.push(task('pending',{status:'solved'}));const queue=learningQueue(state,'2026-10-12');assert.equal(queue.revisions[0].state,'learning_check');assert.equal(queue.checks[0].id,'pending');
});
test('review prompts preserve captured source order and equal-date problems retain stable order',()=>{
 const secondUrl='https://leetcode.com/problems/three-sum/';
 const state=workspace({problems:[problem('first'),problem('second',{url:secondUrl})],tasks:[task('r1'),task('r2',{resource:secondUrl})],attempts:[attempt('newer',{timestamp:'2026-10-12T09:00:00Z',review:{recallPrompt:'First imported prompt'} as Attempt['review']}),attempt('older',{timestamp:'2026-10-11T09:00:00Z',review:{recallPrompt:'Last imported prompt'} as Attempt['review']})]});
 const queue=learningQueue(state,'2026-10-12');assert.deepEqual(queue.revisions.map(r=>r.problemId),['first','second']);assert.equal(queue.revisions[0].prompt,'Last imported prompt');
});
