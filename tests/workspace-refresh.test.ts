import test from 'node:test';
import assert from 'node:assert/strict';
import type {Workspace} from '../lib/domain/types.ts';
import {workspaceResponse,workspaceTag} from '../lib/server/workspace-read.ts';
import {coalescedRefresh} from '../lib/client/coalesced-refresh.ts';

test('an unchanged owned revision skips the full workspace load and projection',async()=>{
 const tag=await workspaceTag('owner-a',12);
 const response=await workspaceResponse({owner:'owner-a',condition:tag,revision:async()=>12,load:async()=>{throw new Error('Snapshot must not load');},project:()=>{throw new Error('Projection must not run');}});
 assert.equal(response.status,304);assert.equal(await response.text(),'');assert.equal(response.headers.get('ETag'),tag);assert.equal(response.headers.get('Cache-Control'),'private, no-store');
});
test('the same revision on another owner never reuses a cached response',async()=>{
 const previous=await workspaceTag('owner-a',12);let loads=0;
 const response=await workspaceResponse({owner:'owner-b',condition:previous,revision:async()=>12,load:async()=>{loads++;return {revision:12} as Workspace;},project:()=>({name:'Correct owner'})});
 assert.equal(response.status,200);assert.equal(loads,1);assert.deepEqual(await response.json(),{name:'Correct owner'});assert.notEqual(response.headers.get('ETag'),previous);assert.ok(!response.headers.get('ETag')!.includes('owner-b'));
});
test('new progress returns the complete projected snapshot and its newer tag',async()=>{
 const response=await workspaceResponse({owner:'owner-a',condition:await workspaceTag('owner-a',12),revision:async()=>13,load:async()=>({revision:14} as Workspace),project:s=>({revision:s.revision,accepted:true})});
 assert.equal(response.status,200);assert.deepEqual(await response.json(),{revision:14,accepted:true});assert.equal(response.headers.get('ETag'),await workspaceTag('owner-a',14));
});
test('first reads and missing workspaces still load and initialize normally',async()=>{
 for(const condition of [null,'*']){let loads=0;const response=await workspaceResponse({owner:'new-owner',condition,revision:async()=>null,load:async()=>{loads++;return {revision:1} as Workspace;},project:()=>({ready:true})});assert.equal(response.status,200);assert.equal(loads,1);}
});
test('bursts collapse into one active request and one trailing read for newly captured progress',async()=>{
 let finish!:()=>void,reads=0,active=0,max=0;const first=new Promise<void>(resolve=>{finish=resolve;});
 const refresh=coalescedRefresh(async()=>{reads++;active++;max=Math.max(max,active);if(reads===1)await first;active--;});
 const initial=refresh();const bursts=Array.from({length:20},()=>refresh());assert.equal(reads,1);finish();await Promise.all([initial,...bursts]);assert.equal(reads,2);assert.equal(max,1);
 await refresh();assert.equal(reads,3);
});
test('a failed read does not leave the refresh queue permanently stuck',async()=>{
 let reads=0;const refresh=coalescedRefresh(async()=>{if(++reads===1)throw new Error('offline');});await assert.rejects(refresh,/offline/);await refresh();assert.equal(reads,2);
});
