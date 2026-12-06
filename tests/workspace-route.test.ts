import assert from 'node:assert/strict';
import {test} from 'node:test';
import {resolveWorkspaceRoute} from '../lib/client/workspace-route.ts';

const resolve=(search:string)=>resolveWorkspaceRoute('https://orbit.example/'+search);

test('legacy Roadmap maps to the Dashboard week without losing an exact task or URL context',()=>{
 const legacy=resolve('?view=roadmap&record=task%2F1&kind=task&attempt=saved&context=keep&context=also-keep#notes');
 assert.equal(legacy.view,'dashboard');
 assert.equal(legacy.weeklyPlan,true);
 assert.deepEqual(legacy.detail,{kind:'task',id:'task/1',attemptId:'saved'});
 assert.ok(legacy.replacement);
 assert.equal(legacy.replacement.searchParams.get('view'),'dashboard');
 assert.equal(legacy.replacement.searchParams.get('plan'),'week');
 assert.deepEqual(legacy.replacement.searchParams.getAll('context'),['keep','also-keep']);
 assert.equal(legacy.replacement.hash,'#notes');

 const reloaded=resolveWorkspaceRoute(legacy.replacement.href);
 assert.equal(reloaded.replacement,null);
 assert.equal(reloaded.weeklyPlan,true);
 assert.deepEqual(reloaded.detail,legacy.detail);
});

test('only a weekly task reference can surface a missing task in the weekly plan',()=>{
 assert.equal(resolve('?view=roadmap').detail,null);
 for(const query of ['?view=roadmap&record=','?view=roadmap&kind=task','?view=dashboard&plan=week&record=&kind=task']){
  const route=resolve(query);
  assert.equal(route.weeklyPlan,true);
  assert.deepEqual(route.detail,{kind:'task',id:'',attemptId:undefined});
 }
 const unknown=resolve('?view=roadmap&record=another-workspace');
 assert.deepEqual(unknown.detail,{kind:'task',id:'another-workspace',attemptId:undefined});
 assert.equal(resolve('?view=dashboard&record=').detail,null);
});

test('Tracker records retain their exact section and selection without activating or rewriting the weekly plan',()=>{
 const journal=resolve('?view=tracker&tab=attempts&kind=problem&record=problem-1&attempt=attempt-2&plan=week');
 assert.equal(journal.weeklyPlan,false);
 assert.equal(journal.view,'tracker');
 assert.equal(journal.tab,'attempts');
 assert.equal(journal.replacement,null);
 assert.deepEqual(journal.detail,{kind:'problem',id:'problem-1',attemptId:'attempt-2'});

 const olderAttempt=resolve('?view=tracker&tab=attempts&kind=attempt-view&record=attempt-1');
 assert.deepEqual(olderAttempt.detail,{kind:'attempt-view',id:'attempt-1',attemptId:undefined});
 for(const id of ['list-1','']){
  const revisions=resolve('?view=tracker&tab=lists&kind=revision-list&record='+id);
  assert.equal(revisions.tab,'lists');
  assert.equal(revisions.weeklyPlan,false);
  assert.equal(revisions.replacement,null);
  assert.deepEqual(revisions.detail,{kind:'revision-list',id,attemptId:undefined});
 }
});

test('development bookmarks and exact owned records open Profile’s archive',()=>{
 const legacy=resolve('?view=tracker&tab=development');
 assert.equal(legacy.view,'profile');
 assert.equal(legacy.archivedDevelopment,true);
 assert.equal(legacy.replacement?.searchParams.get('tab'),null);
 assert.equal(legacy.detail,null);
 const commit=resolve('?view=tracker&kind=development&record=alice%2Frepo%3Aabc');
 assert.equal(commit.archivedDevelopment,true);
 assert.deepEqual(commit.detail,{kind:'development',id:'alice/repo:abc',attemptId:undefined});
 const task=resolveWorkspaceRoute('https://orbit.example/?view=roadmap&record=W1',id=>id==='W1');
 assert.equal(task.archivedDevelopment,true);
 assert.equal(task.weeklyPlan,false);
 assert.deepEqual(task.detail,{kind:'task',id:'W1',attemptId:undefined});
 const restored=resolveWorkspaceRoute(task.replacement!.href,id=>id==='W1');
 assert.equal(restored.replacement,null);
 assert.deepEqual(restored.detail,task.detail);
 const importBookmark=resolve('?view=profile&kind=profile&record=github');
 assert.equal(importBookmark.view,'profile');
 assert.equal(importBookmark.detail,null);
});
