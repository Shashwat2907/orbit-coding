import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {addTrackedProblem} from '../lib/domain/problem-metadata.ts';
import {changeRevisionList,savedProblem,listMembership,revisionEntryState,revisionListsSchema} from '../lib/domain/revision-lists.ts';
import {reconcile} from '../lib/domain/reconcile.ts';
import {indexWorkspace,search} from '../lib/domain/search.ts';
import type {Task} from '../lib/domain/types.ts';
const lc='https://leetcode.com/problems/two-sum/',cf='https://codeforces.com/problemset/problem/1/A';
function fixture(){const s=initialWorkspace(),a=addTrackedProblem(s,{url:lc,title:'Two Sum',notes:'My solution'},null).problem,b=addTrackedProblem(s,{url:cf,title:'Theatre Square'},null).problem;return {s,a,b};}
test('private collections deduplicate canonical problems, preserve counts, reorder, annotate and archive reversibly',()=>{
 const {s,a,b}=fixture(),before=JSON.stringify({tasks:s.tasks,attempts:s.attempts,problems:s.problems});
 const {list}=changeRevisionList(s,{action:'create',name:' DP   recall ',problemId:a.id});assert.equal(list.name,'DP recall');
 assert.equal(changeRevisionList(s,{action:'add',id:list.id,expectedVersion:list.version,problemId:a.id}).changed,false);
 changeRevisionList(s,{action:'add',id:list.id,expectedVersion:list.version,problemId:b.id});const first=list.items[0];
 changeRevisionList(s,{action:'note',id:list.id,expectedVersion:list.version,itemId:first.id,note:'Trace boundaries'});
 changeRevisionList(s,{action:'move',id:list.id,expectedVersion:list.version,itemId:first.id,direction:'down'});assert.equal(list.items[1].note,'Trace boundaries');
 assert.throws(()=>changeRevisionList(s,{action:'rename',id:list.id,expectedVersion:1,name:'Wrong stale name',description:''}),/another device/);
 changeRevisionList(s,{action:'rename',id:list.id,expectedVersion:list.version,name:'Interview revisit',description:'Recall the invariant'});
 assert.throws(()=>changeRevisionList(s,{action:'create',name:'interview revisit'}),/already exists/);
 changeRevisionList(s,{action:'archive',id:list.id,expectedVersion:list.version});assert.equal(listMembership(s.revisionLists!,a).length,0);assert.throws(()=>changeRevisionList(s,{action:'remove',id:list.id,expectedVersion:list.version,itemId:first.id}),/Restore/);
 changeRevisionList(s,{action:'restore',id:list.id,expectedVersion:list.version});assert.equal(listMembership(s.revisionLists!,a).length,1);
 const removed=list.items[0];changeRevisionList(s,{action:'remove',id:list.id,expectedVersion:list.version,itemId:removed.id});changeRevisionList(s,{action:'add',id:list.id,expectedVersion:list.version,problemId:removed.problemId,note:removed.note,position:0});assert.equal(list.items[0].identity,removed.identity);assert.equal(list.items[0].note,removed.note);
 assert.equal(JSON.stringify({tasks:s.tasks,attempts:s.attempts,problems:s.problems}),before);revisionListsSchema.parse(s.revisionLists);
});
test('missing, duplicated and mismatched problem records resolve by canonical identity without following unrelated IDs',()=>{
 const {s,a}=fixture(),{list}=changeRevisionList(s,{action:'create',name:'Saved',problemId:a.id});const item=list.items[0],copy={...a,id:'duplicate',url:lc+'description/'};s.problems=[copy];assert.equal(savedProblem(s,item)?.id,'duplicate');
 changeRevisionList(s,{action:'add',id:list.id,expectedVersion:list.version,problemId:copy.id});assert.equal(list.items.length,1);
 s.problems=[{...copy,id:a.id,url:cf}];assert.equal(savedProblem(s,item),undefined);assert.throws(()=>changeRevisionList(s,{action:'add',id:list.id,expectedVersion:list.version,problemId:'foreign'}),/not in your workspace/);
 assert.equal(list.items[0].title,'Two Sum');changeRevisionList(s,{action:'remove',id:list.id,expectedVersion:list.version,itemId:item.id});assert.equal(list.items.length,0);
});
test('background processing preserves current collections and lists are discoverable without modifying learning evidence',()=>{
 const {s,a}=fixture(),base=structuredClone(s),observed=structuredClone(s);observed.problems[0].platformTags=['Array'];
 const {list}=changeRevisionList(s,{action:'create',name:'DP recall',problemId:a.id});changeRevisionList(s,{action:'note',id:list.id,expectedVersion:list.version,itemId:list.items[0].id,note:'Check empty input'});
 const merged=reconcile(base,observed,s);assert.deepEqual(merged.revisionLists,s.revisionLists);assert.deepEqual(merged.problems[0].platformTags,['Array']);indexWorkspace(merged);assert.equal(search(merged,'Check empty input')[0].kind,'revision-list');
});
test('recall status describes actual tasks and never treats bookmarking as scheduled or completed work',()=>{
 const {s}=fixture();assert.equal(revisionEntryState(s,'leetcode:two-sum','2026-10-17').state,'unscheduled');
 const t={id:'recall',type:'Revision',instructions:'Blank editor',resource:lc,date:'2026-10-18',status:'not_started'} as Task;s.tasks=[t];assert.equal(revisionEntryState(s,'leetcode:two-sum','2026-10-17').state,'upcoming');assert.equal(revisionEntryState(s,'leetcode:two-sum','2026-10-18').state,'due');t.status='solved';assert.equal(revisionEntryState(s,'leetcode:two-sum').state,'learning_check');t.status='independent';assert.equal(revisionEntryState(s,'leetcode:two-sum').state,'completed');
});
test('backup collection validation rejects duplicate membership, invalid shapes and excessive data',()=>{
 const {s,a}=fixture(),{list}=changeRevisionList(s,{action:'create',name:'Saved',problemId:a.id});assert.throws(()=>revisionListsSchema.parse([list,{...list,id:crypto.randomUUID()}]));assert.throws(()=>revisionListsSchema.parse([{...list,items:[...list.items,{...list.items[0],id:crypto.randomUUID()}]}]));assert.throws(()=>revisionListsSchema.parse([{...list,items:[{...list.items[0],note:'x'.repeat(1001)}]}]));
});
