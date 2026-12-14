import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {moduleAt} from './fixtures/module-at.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import type {Workspace} from '../lib/domain/types';
import * as receipt from '../lib/server/capture-receipt.ts';

test('capture retries a concurrent save using fresh progress and acknowledges an already delivered duplicate',async()=>{
 class Conflict extends Error{};class HttpError extends Error{};
 let saved=initialWorkspace(),loads=0,writes=0,captured=0;
 const dependencies={
  '@/lib/server/http':{endpoint:(run:()=>Promise<Response>)=>run(),owner:async()=> 'owner',body:(r:Request)=>r.json(),json:Response.json.bind(Response),HttpError},
  '@/lib/server/store':{Conflict,load:async()=>{loads++;return structuredClone(saved);},save:async(_owner:string,s:Workspace)=>{writes++;if(writes===1){saved.settings.startDate='2026-10-20';throw new Conflict('Concurrent edit');}saved=s;return s;}},
  '@/lib/server/credentials':{publicState:(s:Workspace)=>s},'./capture-receipt.ts':receipt,
  '@/lib/server/capture':{capture:async(s:Workspace)=>{captured++;if(s.attempts.length)return false;s.attempts.push({id:'new'} as Workspace['attempts'][number]);return true;}},zod:{z},
 };
 const service=moduleAt<typeof import('../lib/server/capture-request.ts')>('lib/server/capture-request.ts',dependencies);
 const route=moduleAt<typeof import('../app/api/capture/route.ts')>('app/api/capture/route.ts',{'@/lib/server/http':dependencies['@/lib/server/http'],'@/lib/server/capture-request':service});
 const request=()=>new Request('http://localhost/api/capture',{method:'POST',body:JSON.stringify({provider:'leetcode',providerId:'123',problemUrl:'https://leetcode.com/problems/subsets/',title:'Subsets',verdict:'Accepted',timestamp:'2026-10-20T00:00:00.000Z',language:'cpp'})});
 assert.equal((await route.POST(request())).status,200);assert.equal(loads,2);assert.equal(captured,2);assert.equal(saved.attempts.length,1);assert.equal(saved.settings.startDate,'2026-10-20');
 assert.deepEqual(await (await route.POST(request())).json(),{duplicate:true});assert.equal(writes,2);
});
