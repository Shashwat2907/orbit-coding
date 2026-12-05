import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {moduleAt} from './fixtures/module-at.ts';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {deriveInsights} from '../lib/domain/review.ts';
import * as feedback from '../lib/domain/review-feedback.ts';
import {reconcile} from '../lib/domain/reconcile.ts';
import type {Workspace} from '../lib/domain/types.ts';
class HttpError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status;}}
class Conflict extends Error{}
test('native review feedback saves/reopens, preserves concurrent progress, rejects stale/foreign edits and survives regeneration',async()=>{
 const seed=initialWorkspace();seed.attempts=[{id:'a',provider:'leetcode',providerId:'1',problemUrl:'https://leetcode.com/problems/sum/',title:'Sum',verdict:'Accepted',timestamp:'2026-10-18T01:00:00Z',language:'cpp',assistance:'Unknown',codeKey:'owner/a'}];seed.insights=[{id:'analysis-a',title:'Sum baseline',kind:'focus',body:'First code baseline.',action:'Trace the empty input.',uncertainty:'Unexecuted.',evidenceIds:['a']}];seed.insights=deriveInsights(seed);const f=await learningStorage('postgres',seed,initialWorkspace());
 const route=moduleAt<typeof import('../app/api/reviews/route.ts')>('app/api/reviews/route.ts',{'zod':{z},'@/lib/domain/review':{deriveInsights},'@/lib/domain/review-feedback':feedback,'@/lib/server/credentials':{publicState:(s:Workspace)=>s},'@/lib/server/store':{Conflict,load:f.repository.load.bind(f.repository),save:async(owner:string,s:Workspace,revision:number)=>{s.revision++;s.insights=deriveInsights(s);if(!await f.repository.commit(owner,s,revision))throw new Conflict('Concurrent root change');return s;}},'@/lib/server/http':{HttpError,version:z.number().int().positive(),owner:async(r:Request)=>r.headers.get('x-owner')||alice,body:(r:Request)=>r.json(),json:(v:unknown)=>Response.json(v),endpoint:async(run:()=>Promise<Response>)=>{try{return await run();}catch(e){return Response.json({error:String(e)},{status:e instanceof HttpError?e.status:e instanceof Conflict?409:e instanceof z.ZodError?400:422});}}}});
 const send=(value:Record<string,unknown>,owner=alice)=>route.PATCH(new Request('https://orbit.invalid/api/reviews',{method:'PATCH',headers:{'x-owner':owner},body:JSON.stringify({revision:1,...value})}));const i=seed.insights.find(i=>i.id==='analysis-a')!,input={id:i.id,sourceVersion:i.sourceVersion,expectedFeedbackVersion:0};
 try{
  assert.equal((await send({...input,rating:'useful'},bob)).status,404);const base=(await f.repository.load(alice))!,observed=structuredClone(base),current=structuredClone(base);current.settings.theme='dark';current.revision++;assert(await f.repository.commit(alice,current,base.revision));
  let r=await send({...input,rating:'not_useful',correction:'The example is not a failing input.',dismissed:true});assert.equal(r.status,200);let saved=await f.repository.load(alice);assert.equal(saved!.settings.theme,'dark');assert.equal(saved!.reviewFeedback?.[i.id].correction,'The example is not a failing input.');assert.equal(saved!.insights.find(x=>x.id===i.id)?.feedback?.dismissed,true);
  assert.equal((await send({...input,correction:'Stale correction'})).status,409);const merged=reconcile(base,observed,saved!);merged.revision++;merged.insights=deriveInsights(merged);assert(await f.repository.commit(alice,merged,saved!.revision));saved=(await f.repository.load(alice))!;assert.equal(saved.reviewFeedback![i.id].rating,'not_useful');
  // An updated generated finding retains the correction but is visible again.
  saved.insights.find(x=>x.id===i.id)!.body='A new source comparison is available.';saved.insights=deriveInsights(saved);saved.revision++;assert(await f.repository.commit(alice,saved,saved.revision-1));const fresh=(await f.repository.load(alice))!.insights.find(x=>x.id===i.id)!;assert.equal(fresh.feedback?.stale,true);assert.equal(fresh.correction,'The example is not a failing input.');assert.equal((await send({...input,expectedFeedbackVersion:1,dismissed:false})).status,409);
  r=await send({id:i.id,sourceVersion:fresh.sourceVersion,expectedFeedbackVersion:1,dismissed:false});assert.equal(r.status,200);saved=(await f.repository.load(alice))!;assert.equal(saved.insights.find(x=>x.id===i.id)?.feedback?.correctionStale,true);assert.equal(saved.attempts.length,1);assert.equal(saved.tasks.length,0);assert.equal(saved.jobs.length,0);
  assert.equal((await send({...input,rating:'useful',owner:bob})).status,400);assert.equal((await send({id:i.id,expectedFeedbackVersion:2,rating:'useful'})).status,400);assert.equal((await f.repository.load(bob))!.reviewFeedback,undefined);
 }finally{await f.close();}
});
