import test from 'node:test';
import assert from 'node:assert/strict';
import {workspaceMutation,guardedWorkspaceEdit} from '../lib/client/workspace-mutation.ts';

test('background workspace updates retry a rejected guarded save with the new revision and original field precondition',async()=>{
 let state={revision:10},refreshes=0;const revisions:number[]=[],payload={id:'problem',notes:'my unsaved draft',expectedNotes:'original'};
 const result=await workspaceMutation({path:'tracker',payload,method:'PATCH',current:()=>state,refresh:async()=>{refreshes++;state={revision:12};},request:async revision=>{
  revisions.push(revision);return revisions.length===1?{ok:false,status:409,data:{error:'Refresh',code:'workspace_conflict'}}:{ok:true,status:200,data:{revision:13}};
 }});
 assert.deepEqual(revisions,[10,12]);assert.equal(refreshes,1);assert.equal(result.revision,13);assert.equal(payload.expectedNotes,'original');
});
test('actual field conflicts and ambiguous network failures are never replayed',async()=>{
 for(const failure of [{status:409,data:{error:'Notes changed on another device.'}},{status:422,data:{error:'Database unavailable.'}}]){
  let requests=0,refreshes=0;await assert.rejects(workspaceMutation({path:'tracker',payload:{notes:'draft',expectedNotes:'original'},method:'PATCH',current:()=>({revision:1}),refresh:async()=>{refreshes++;},request:async()=>{requests++;return {ok:false,...failure};}}));assert.equal(requests,1);assert.equal(refreshes,0);
 }
 let calls=0;await assert.rejects(workspaceMutation({path:'tracker',payload:{notes:'draft',expectedNotes:'original'},method:'PATCH',current:()=>({revision:1}),refresh:async()=>{},request:async()=>{calls++;throw new Error('Connection lost after sending');}}));assert.equal(calls,1);
});
test('unguarded actions refresh the view but never automatically repeat side effects',async()=>{
 let revision=1,calls=0,refreshes=0;await assert.rejects(workspaceMutation({path:'plans',payload:{action:'create'},method:'POST',current:()=>({revision}),refresh:async()=>{revision++;refreshes++;},request:async()=>{calls++;return {ok:false,status:409,data:{error:'changed',code:'workspace_conflict'}};}}));assert.equal(calls,1);assert.equal(refreshes,1);
});
test('guarded retries are bounded, stop on a real edit conflict, and keep the draft intact',async()=>{
 for(const fieldConflict of [false,true]){
  let revision=1,calls=0;const payload={id:'problem',notes:'draft',expectedNotes:'original'};
  await assert.rejects(workspaceMutation({path:'tracker',payload,method:'PATCH',current:()=>({revision}),refresh:async()=>{revision++;},request:async()=>{calls++;return {ok:false,status:409,data:fieldConflict&&calls===2?{error:'Notes changed'}:{error:'Background changed',code:'workspace_conflict'}};}}));
  assert.equal(calls,fieldConflict?2:3);assert.equal(payload.notes,'draft');assert.equal(payload.expectedNotes,'original');
 }
 assert.equal(guardedWorkspaceEdit('tracker',{notes:'draft'},'PATCH'),false);
 assert.equal(guardedWorkspaceEdit('tracker',{notes:'draft',expectedNotes:'old',assistance:'Independent'},'PATCH'),false);
});
