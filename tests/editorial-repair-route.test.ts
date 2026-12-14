import * as sessionGemini from '../lib/server/session-gemini.ts';
import * as contexts from '../lib/domain/conversation-context.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
import {z} from 'zod';
import * as quality from '../lib/domain/editorial-quality.ts';
import * as evidence from '../lib/domain/learning-evidence.ts';
import * as budget from '../lib/domain/ai-budget.mjs';
import {today} from '../lib/domain/planning.ts';
import * as queue from '../lib/domain/ai-queue.ts';
import {problemIdentity} from '../lib/domain/problem-history.ts';
import type {Workspace} from '../lib/domain/types.ts';
function moduleAt(path:string,modules:Record<string,unknown>){const context=vm.createContext({exports:{},require:(name:string)=>{if(!(name in modules))throw new Error('Unexpected dependency '+name);return modules[name];},Date,JSON,crypto,structuredClone});vm.runInContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,context);return context.exports;}
function fixture(lease=true){
 const state={attempts:[{id:'a',providerId:'1',problemUrl:'https://leetcode.com/problems/two-sum/',codeKey:'one/a'}],problems:[{id:'p',url:'https://leetcode.com/problems/two-sum/',editorialEdits:{a:{text:'My edition',version:1}}}],jobs:[],insights:[]} as unknown as Workspace;
 const calls:string[]=[],writes:Workspace[]=[];
 const analysis=moduleAt('lib/server/analysis-jobs.ts',{'../domain/conversation-context':contexts,'../domain/learning-evidence':evidence,'../domain/ai-queue':queue,'./session-gemini':sessionGemini,'./submission-review':{reviewSubmission:async(_s:Workspace,user:string,id:string)=>{assert.equal(user,'one');calls.push(id);}},'./coach':{reply:()=>{throw new Error('Unrelated coaching ran');}}});
 class HttpError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status;}}
 const route=moduleAt('app/api/editorials/route.ts',{'@/lib/domain/ai-queue':queue,'@/lib/domain/ai-budget.mjs':budget,'@/lib/domain/planning':{today},'zod':{z},'@/lib/server/http':{owner:async()=> 'one',body:(r:Request)=>r.json(),json:(v:unknown)=>Response.json(v),HttpError,endpoint:async(fn:()=>Promise<Response>)=>{try{return await fn();}catch(e){return Response.json({error:String(e)},{status:e instanceof HttpError?e.status:422});}}},'@/lib/server/store':{load:async(user:string)=>{assert.equal(user,'one');return structuredClone(state);}},'@/lib/server/credentials':{publicState:(s:Workspace)=>s},'@/lib/domain/editorial-quality':quality,'@/lib/domain/problem-history':{problemIdentity},'@/lib/domain/learning-evidence':evidence,'@/lib/server/synchronization':{acquireSyncLease:async()=>lease?'token':null,releaseSyncLease:async(user:string,token:string)=>{assert.equal(user,'one');assert.equal(token,'token');},persistObservation:async(user:string,_base:Workspace,s:Workspace)=>{assert.equal(user,'one');writes.push(s);return s;}},'@/lib/server/analysis-jobs':analysis,'@/lib/server/session-gemini':sessionGemini});
 const request=(input:unknown)=>route.POST(new Request('http://localhost/api/editorials',{method:'POST',headers:{'Content-Type':'application/json',[sessionGemini.geminiKeyHeader]:'fixture-session-key-no-external-use'},body:JSON.stringify(input)}));return {state,calls,writes,request};
}
test('a targeted editorial repair does not run another analysis job or alter saved editions',async()=>{
 const f=fixture();f.state.jobs.push({id:'other',kind:'analysis',payload:{attemptId:'different'},status:'pending',attempts:0,nextAt:'2020-01-01T00:00:00Z'});
 const result=await f.request({problemId:'p',attemptId:'a',expectedGeneratedAt:''});assert.equal(result.status,200);assert.deepEqual(f.calls,['a']);assert.equal(f.writes[0].problems[0].editorialEdits?.a.text,'My edition');assert.equal(f.writes[0].jobs.find(j=>j.id==='other')?.attempts,0);
});
test('repair rejects cross-problem or unavailable attempts before a provider call',async()=>{
 const f=fixture();f.state.problems[0].url='https://leetcode.com/problems/three-sum/';assert.equal((await f.request({problemId:'p',attemptId:'a'})).status,404);assert.equal(f.calls.length,0);assert.equal(f.writes.length,0);
 assert.equal((await f.request({problemId:'p',attemptId:'another-owner-id'})).status,404);
});
test('a pending quota wait and exhausted failure count cannot be reset by the repair control',async()=>{
 const f=fixture();f.state.jobs.push({id:'waiting',kind:'analysis',payload:{attemptId:'a',reviewVersion:quality.editorialVersion},status:'pending',attempts:2,nextAt:'2099-01-01T00:00:00Z',error:'Quota exhausted'});
 await f.request({problemId:'p',attemptId:'a'});assert.equal(f.calls.length,0);assert.equal(f.writes[0].jobs[0].attempts,2);assert.equal(f.writes[0].jobs[0].nextAt,'2099-01-01T00:00:00Z');
 f.state.jobs[0].status='failed';f.state.jobs[0].attempts=5;await f.request({problemId:'p',attemptId:'a'});assert.equal(f.calls.length,0);assert.equal(f.writes[1].jobs[0].attempts,5);
});
test('an explicit failed-output retry consumes the next retry instead of resetting its count',async()=>{
 const f=fixture();f.state.jobs.push({id:'failed',kind:'analysis',payload:{attemptId:'a',reviewVersion:quality.editorialVersion},status:'failed',attempts:2,nextAt:'2099-01-01T00:00:00Z',error:'Incomplete output'});
 await f.request({problemId:'p',attemptId:'a'});assert.deepEqual(f.calls,['a']);assert.equal(f.writes[0].jobs[0].attempts,3);
});
test('active sync and stale generation identity prevent overlapping regeneration',async()=>{
 const f=fixture(false);assert.equal((await f.request({problemId:'p',attemptId:'a'})).status,409);assert.equal(f.calls.length,0);
 const current=fixture();assert.equal((await current.request({problemId:'p',attemptId:'a',expectedGeneratedAt:'stale'})).status,409);assert.equal(current.calls.length,0);
});
