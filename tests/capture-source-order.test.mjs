import {attemptTarget} from '../lib/domain/attempt-target.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import {diffLines} from '../lib/domain/diff.ts';
import {problemIdentity,provisionalVerdict,matchingProblemTitle} from '../lib/domain/problem-history.ts';
async function fixture(){
 const source=await readFile(new URL('../lib/server/capture.ts',import.meta.url),'utf8');
 const transpiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText.replace(/^import .*;$/gm,'').replace(/\bexport /g,'');
 const codes=new Map(),state={attempts:[],tasks:[],sessions:[],jobs:[]};
 const context=vm.createContext({attemptTarget,crypto,Date,console,diffLines,learningAttempt:()=>true,problemIdentity,provisionalVerdict,matchingProblemTitle,taskForSubmission:()=>undefined,registerObservedProblem:()=>{},complete:()=>false,snapshot:async(owner,id,code)=>{codes.set(id,code);return id;},readCode:async(owner,id)=>codes.get(id)});
 vm.runInContext(transpiled,context);return {state,capture:vm.runInContext('capture',context)};
}
const input=(id,timestamp,code)=>({provider:'leetcode',providerId:id,title:'Two Sum',problemUrl:'https://leetcode.com/problems/two-sum/',verdict:'Accepted',language:'cpp',timestamp,code});
test('late historical code repairs both adjacent comparisons without duplicating attempts',async()=>{
 const {state,capture}=await fixture();
 await capture(state,'owner',input('2','2026-06-08T12:00:02Z',undefined));
 await capture(state,'owner',input('2','2026-06-08T12:00:02Z','int sum = a + b;'));
 await capture(state,'owner',input('1','2026-06-08T12:00:01Z','long long sum = a + b;'));
 const latest=state.attempts.find(a=>a.providerId==='2'),older=state.attempts.find(a=>a.providerId==='1');
 assert.equal(state.attempts.length,2);assert.equal(latest.changeSummary.comparedTo,older.id);assert.equal(latest.changeSummary.added,1);assert.equal(latest.changeSummary.removed,1);
 const jobs=state.jobs.length;assert.equal(await capture(state,'owner',input('2','2026-06-08T12:00:02Z','int sum = a + b;')),false);assert.equal(state.jobs.length,jobs);
});

test('a matching platform title enriches an existing attempt without losing its captured original',async()=>{
 const {state,capture}=await fixture();const wrong={...input('123','2026-10-14T12:00:02Z','int sum;'),title:'APPROACH'};
 await capture(state,'owner',wrong);await capture(state,'owner',{...wrong,title:'Two Sum'});
 assert.equal(state.attempts.length,1);assert.equal(state.attempts[0].title,'Two Sum');assert.equal(state.attempts[0].titleHistory[0].title,'APPROACH');
 await capture(state,'owner',{...wrong,title:'Three Sum'});assert.equal(state.attempts[0].title,'Two Sum');
});
