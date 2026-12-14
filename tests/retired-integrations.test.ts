import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {retireSheets} from '../lib/domain/retired-integrations.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {processingStatus} from '../lib/domain/processing-status.ts';
import {moduleAt} from './fixtures/module-at.ts';
import * as handles from '../lib/domain/provider-handle.ts';

test('retiring Sheets preserves imported progress, other jobs and non-Google credentials',()=>{
 const s=initialWorkspace(),progress=structuredClone({tasks:s.tasks,problems:s.problems,checks:s.checks,settings:s.settings,attempts:s.attempts,messages:s.messages});
 s.connections.push({id:'sheets',label:'Google Sheets',status:'not_connected',message:'Old integration'});
 s.jobs=[{id:'old-sheet',kind:'sheets',payload:{taskId:'imported-task'},status:'needs_setup',attempts:0,nextAt:new Date().toISOString()},{id:'analysis',kind:'analysis',payload:{attemptId:'a'},status:'pending',attempts:2,nextAt:new Date().toISOString()}];
 s._credentials={GOOGLE_REFRESH_TOKEN:'encrypted-old',GEMINI_API_KEY:'encrypted-kept'};s.sheetBaselines={cell:'original'};
 const removed=retireSheets(s);assert.equal(removed.jobs,1);assert.equal(removed.connections,1);assert.equal(removed.credentials,1);assert.equal(removed.baselines,1);
 assert.deepEqual(s.jobs.map(j=>j.id),['analysis']);assert.equal(s.jobs[0].attempts,2);assert.deepEqual(s._credentials,{GEMINI_API_KEY:'encrypted-kept'});
 assert.deepEqual({tasks:s.tasks,problems:s.problems,checks:s.checks,settings:s.settings,attempts:s.attempts,messages:s.messages},progress);
 assert.deepEqual(retireSheets(s),{jobs:0,connections:0,credentials:0,baselines:0});
 assert(!initialWorkspace().connections.some(c=>c.id==='sheets'));
});
test('legacy Sheets jobs do not inflate current processing status',()=>{
 const status=processingStatus({supported:true,checkedAt:new Date().toISOString(),worker:null,leaseExpiresAt:null,jobs:[{kind:'sheets',status:'needs_setup',nextAt:null,attempts:0,count:26},{kind:'analysis',status:'pending',nextAt:new Date().toISOString(),attempts:0,count:2}]});
 assert.equal(status.pending,2);assert(!status.queue.some(row=>row.kind==='sheets'));
});
test('the real integration endpoint rejects retired Sheets requests before loading or saving progress',async()=>{
 let accessed=false;
 const route=moduleAt<typeof import('../app/api/integrations/route.ts')>('app/api/integrations/route.ts',{
  '@/lib/server/http':{endpoint:async(fn:()=>Promise<Response>)=>{try{return await fn();}catch{return Response.json({error:'Invalid integration'},{status:422});}},owner:async()=> 'owner',json:Response.json,body:(r:Request)=>r.json(),version:z.number()},
  '@/lib/server/store':{load:async()=>{accessed=true;throw new Error('Unexpected load');},save:async()=>{accessed=true;},environment:()=>({})},
  '@/lib/server/credentials':{publicState:(s:unknown)=>s,seal:async(v:string)=>v,credentialKeys:new Set()},
  '@/lib/server/providers':{refreshProvider:async()=>{throw new Error('Unexpected provider call');}},
  '@/lib/server/synchronization':{},'@/lib/server/gemini':{},'@/lib/server/session-gemini':{},
  '@/lib/server/calendar':{refreshCalendar:async()=>{}},'zod':{z},'@/lib/domain/provider-handle':handles,'@/lib/server/provider-defaults':{providerDefaults:()=>({})},
 });
 for(const action of ['refresh','configure','retry']){const result=await route.POST(new Request('http://localhost:5173/api/integrations',{method:'POST',body:JSON.stringify({revision:1,provider:'sheets',action})}));assert.equal(result.status,422);}
 assert.equal(accessed,false);
});
