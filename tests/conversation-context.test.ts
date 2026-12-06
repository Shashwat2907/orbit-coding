import assert from 'node:assert/strict';
import {test} from 'node:test';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {alice,bob,learningStorage} from './fixtures/learning-storage.ts';
import type {Message} from '../lib/domain/types';

const key='problem:leetcode:existing-problem',at='2026-12-01T12:00:00.000Z';
const anchor:Message={id:'anchor',role:'user',text:'Earlier question',intent:'debug',timestamp:at,evidenceIds:[],
 context:{problemUrl:'https://leetcode.com/problems/existing-problem/description/',statement:'Earlier statement'}};

for(const backend of ['postgres','d1'] as const)test(backend+' resets only a verified saved conversation and fences stale writes',async()=>{
 const state=initialWorkspace(),other=initialWorkspace();
 state.messages=[anchor];other.messages=[{...anchor,id:'foreign-only'}];
 state.chatTitles={[key]:'My original title'};
 state.jobs=[{id:'previous-job',kind:'coaching',status:'running',attempts:1,nextAt:at,payload:{conversationId:key}}];
 state.activeCoachRequest={id:'previous-job',expiresAt:new Date(Date.now()+120_000).toISOString()};
 const f=await learningStorage(backend,state,other);
 try{
  const request={conversationId:key,anchorMessageId:anchor.id,expectedSegmentId:null,requestId:crypto.randomUUID()};
  assert.equal((await f.repository.resetConversationContext(alice,{...request,conversationId:'general'})).status,'missing');
  assert.equal((await f.repository.resetConversationContext(alice,{...request,anchorMessageId:'foreign-only'})).status,'missing');
  assert.equal((await f.repository.resetConversationContext(bob,request)).status,'missing');
  assert.equal((await f.repository.resetConversationContext(alice,request)).status,'active');
  const expired=(await f.repository.load(alice))!;
  expired.activeCoachRequest!.expiresAt=at;
  assert.equal(await f.repository.commit(alice,expired,state.revision),true);
  const stale=(await f.repository.load(alice))!;
  const first=await f.repository.resetConversationContext(alice,request);
  assert.equal(first.status,'saved');
  assert(first.contextReset);
  assert.notEqual(first.contextReset.id,request.requestId);
  assert.deepEqual(await f.repository.resetConversationContext(alice,request),first);
  assert.equal(await f.repository.commit(alice,stale,stale.revision),false);
  const next=await f.repository.resetConversationContext(alice,{...request,expectedSegmentId:first.contextReset.id,requestId:crypto.randomUUID()});
  assert.equal(next.status,'saved');
  assert(next.contextReset);
  assert.notEqual(first.contextReset.id,next.contextReset.id);
  assert.equal((await f.repository.resetConversationContext(alice,request)).status,'changed');
  const current=(await f.repository.load(alice))!;
  assert.equal(current.chatContextResets?.[key]?.id,next.contextReset.id);
  assert.equal(current.chatTitles?.[key],'My original title');
  assert.deepEqual(current.messages,[anchor]);
  assert.deepEqual(current.jobs,state.jobs);
  assert.equal((await f.repository.load(bob))!.chatContextResets,undefined);
 }finally{await f.close();}
});
