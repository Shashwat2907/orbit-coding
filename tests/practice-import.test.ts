import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {addTrackedProblem} from '../lib/domain/problem-metadata.ts';
import {changeRevisionList,revisionListsSchema} from '../lib/domain/revision-lists.ts';
import {applyPracticeImport,practiceImportInput,previewPracticeImport,undoPracticeImport} from '../lib/domain/practice-import.ts';
import {registerObservedProblem} from '../lib/domain/problem-history.ts';
import {enrichCompanies} from '../lib/domain/company-tags.ts';
import {reconcile} from '../lib/domain/reconcile.ts';
import {pickPractice} from '../lib/domain/practice-picker.ts';
import {changePracticeReview,practiceEditSchema} from '../lib/domain/practice-schedule.ts';
import type {Workspace} from '../lib/domain/types.ts';

const lc=(slug:string)=>'https://leetcode.com/problems/'+slug+'/';
const cf='https://codeforces.com/problemset/problem/1/A';
const date='2026-12-07T08:00:00.000Z';
const input=(state:Workspace,urls:string[])=>({
 id:crypto.randomUUID(),name:'My practice pool',expectedRevision:state.revision,
 entries:urls.map(url=>({url,title:'',note:'Trace a boundary case'}))
});

test('preview normalizes canonical IDs, counts invalid and repeated rows, and reads sheet exports',()=>{
 const state=initialWorkspace();
 addTrackedProblem(state,{url:lc('two-sum'),title:'Two Sum'},null);
 const result=previewPracticeImport('\uFEFFProblem Name,Problem URL,Reminder\r\n' +
  '"My, Title",https://www.leetcode.com/problems/two-sum/description/?tab=1,"First, then ""trace""\r\nwith a boundary"\r\n' +
  'Should be skipped,'+lc('two-sum')+',Duplicate\r\nTheatre Square,https://codeforces.com/contest/1/problem/a,Focus\r\n' +
  'Invalid,https://leetcode.com.evil.invalid/problems/fake/,\r\n',state.problems);
 assert.deepEqual(result.entries.map(({url,displayTitle,tracked})=>[url,displayTitle,tracked]),[[lc('two-sum'),'Two Sum',true],[cf,'Theatre Square',false]]);
 assert.equal(result.entries[0].note,'First, then "trace"\nwith a boundary');
 assert.deepEqual(result.skipped.map(row=>row.row),[3,5]);
 assert.equal(previewPracticeImport('Problem\tLink\nTwo Sum\t'+lc('two-sum'),[]).entries[0].title,'Two Sum');
 assert.equal(previewPracticeImport([lc('two-sum'),cf].join('\n'),[]).entries.length,2);
 assert.throws(()=>previewPracticeImport('url\n"'+cf,[]),/closing quote/);
 assert.throws(()=>previewPracticeImport('a'.repeat(128001),[]),/too large/);
});

test('import is atomic at the workspace level, appears in the picker, and creates no schedule or attempt',()=>{
 const state=initialWorkspace(),old=addTrackedProblem(state,{url:lc('two-sum'),title:'Private title',notes:'Private note'},null).problem;
 const request=input(state,[lc('two-sum'),cf]);
 const result=applyPracticeImport(state,request,date);
 assert.equal(result.list.items.length,2);
 assert.deepEqual(result.list.practiceImport?.createdProblemIds,[state.problems[1].id]);
 assert.equal(state.problems[0].id,old.id);assert.equal(state.problems[0].notes,'Private note');
 assert.equal(state.tasks.length,0);assert.equal(state.attempts.length,0);assert.equal(state.practiceReviews,undefined);
 state.revision++;
 assert.equal(applyPracticeImport(state,request,date).changed,false);
 assert.equal(revisionListsSchema.parse(state.revisionLists)?.[0].id,request.id);
 assert.equal(pickPractice(state,{mode:'fresh',platform:'codeforces',day:'2026-12-07',listId:request.id})?.problem.url,cf);
 enrichCompanies(state.problems);
 assert.equal(undoPracticeImport(state,request.id,1),true);
 assert.equal(undoPracticeImport(state,request.id,1),false);
 assert.deepEqual(state.problems,[old]);assert.deepEqual(state.revisionLists,[]);
});

test('stale previews, invalid links and duplicates leave the workspace untouched',()=>{
 const state=initialWorkspace(),request=input(state,[lc('one'),lc('one')]),baseline=structuredClone(state);
 assert.throws(()=>applyPracticeImport(state,request,date),/duplicate problems/);
 assert.throws(()=>applyPracticeImport(state,input(state,['https://leetcode.com/accounts/login/']),date),/valid LeetCode/);
 assert.throws(()=>applyPracticeImport(state,{...request,expectedRevision:state.revision+1},date),/workspace changed/);
 assert.throws(()=>practiceImportInput.parse({action:'apply',revision:1,...request,entries:[]}));
 assert.deepEqual(state,baseline);
});

test('undo preserves individually edited, captured, scheduled and cross-listed problems',()=>{
 const state=initialWorkspace();
 const urls=['unused','edited','attempted','scheduled','shared','metadata'].map(lc);
 const request=input(state,urls),{list}=applyPracticeImport(state,request,date);
 state.problems[1].notes='Personal note after import';
 state.attempts.push({id:'post-import',provider:'leetcode',providerId:'submit-after-import',problemUrl:urls[2],title:'attempted',verdict:'Accepted',timestamp:date,language:'cpp',assistance:'Unknown'});
 changePracticeReview(state,practiceEditSchema.parse({action:'enroll',operationId:crypto.randomUUID(),problemId:state.problems[3].id,revision:1,expectedVersion:0}),new Date(date));
 changeRevisionList(state,{action:'create',name:'Other list',problemId:state.problems[4].id});
 state.problems[5].platformTags=['Array'];
 assert(undoPracticeImport(state,list.id,1));
 assert.deepEqual(state.problems.map(problem=>problem.url),urls.slice(1));
 assert.equal(state.attempts.length,1);assert.equal(state.revisionLists?.length,1);
 assert.equal(state.practiceReviews?.['leetcode:scheduled'].due,'2026-12-10');
});

test('undo does not overwrite a changed list or remove the subject of a calendar plan',()=>{
 const state=initialWorkspace(),{list}=applyPracticeImport(state,input(state,[lc('two-sum')]),date);
 list.version++;
 assert.throws(()=>undoPracticeImport(state,list.id,list.version),/changed since import/);
 list.version=1;
 state.proposals.push({
  id:crypto.randomUUID(),title:'Existing calendar plan',baseRevision:state.revision,createdAt:date,
  status:'pending',moves:[],reason:'',forecast:'',
  revisionPlan:{listId:list.id,listVersion:1,itemIds:[],start:'2026-12-09',days:3,minutes:25,entries:[]},
 });
 assert.throws(()=>undoPracticeImport(state,list.id,1),/calendar plan/);
 assert.equal(state.revisionLists?.length,1);assert.equal(state.problems.length,1);
});


test('an observation racing an import keeps the canonical problem, bookmark, and submission evidence',()=>{
 const base=initialWorkspace(),current=structuredClone(base),observed=structuredClone(base),url=lc('two-sum');
 const {list}=applyPracticeImport(current,input(current,[url]),date);
 const captured={id:'captured',provider:'leetcode',providerId:'12345',problemUrl:url,title:'Two Sum',verdict:'Accepted',timestamp:date,language:'cpp',assistance:'Unknown'} as const;
 registerObservedProblem(observed,{...captured,platformTags:['Array']});observed.attempts.push(captured);
 const merged=reconcile(base,observed,current);
 assert.equal(merged.problems.length,1);assert.equal(merged.problems[0].id,list.items[0].problemId);
 assert.equal(merged.problems[0].lastSolved,date);assert.deepEqual(merged.problems[0].platformTags,['Array']);
 assert.equal(merged.attempts.length,1);
 assert(undoPracticeImport(merged,list.id,1));
 assert.equal(merged.problems.length,1);assert.equal(merged.attempts.length,1);
});


test('undo during a provider fetch preserves a problem if the fetch discovers a submission',()=>{
 const base=initialWorkspace(),url=lc('two-sum');
 const {list}=applyPracticeImport(base,input(base,[url]),date);
 const current=structuredClone(base),observed=structuredClone(base);
 const attempt={id:'received',provider:'leetcode',providerId:'new-attempt',problemUrl:url,title:'Two Sum',verdict:'Wrong Answer',timestamp:date,language:'cpp',assistance:'Unknown'} as const;
 registerObservedProblem(observed,attempt);observed.attempts.push(attempt);
 assert(undoPracticeImport(current,list.id,1));
 assert.equal(current.problems.length,0);
 const settled=reconcile(base,observed,current);
 assert.equal(settled.problems.length,1);assert.equal(settled.attempts.length,1);assert.equal(settled.revisionLists?.length,0);
});
