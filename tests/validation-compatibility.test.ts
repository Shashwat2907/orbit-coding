import {test} from 'node:test';
import assert from 'node:assert/strict';
import {editorEvent} from '../lib/domain/editor-event.ts';
import {privateUserAllowed} from '../lib/auth/policy.ts';

const historicalId='11111111-1111-1111-1111-111111111111';
function checkpoint(){return {eventId:historicalId,deviceId:historicalId,episodeId:historicalId,sequence:0,
 provider:'leetcode',problemUrl:'https://leetcode.com/problems/jump-game/',title:'Jump Game',language:'cpp',
 occurredAt:'2026-10-31T00:00:00.000Z',activeMs:0,kind:'checkpoint',payload:{code:'int main(){return 0;}'}};}

test('historical capture GUIDs retain the validation accepted before the validator upgrade',()=>{
 const event=editorEvent.parse(checkpoint());
 assert.equal(event.eventId,historicalId);assert.equal(event.episodeId,historicalId);
 // A structurally readable capture identifier is never authorization evidence.
 assert.equal(privateUserAllowed(historicalId,historicalId),false);
 for(const value of ['../'+historicalId,historicalId+'\n','not-an-id','00000000-0000-0000-0000-00000000000z']){
  assert.equal(editorEvent.safeParse({...checkpoint(),episodeId:value}).success,false);
 }
});

test('capture payload size, field strictness and timing constraints survive the validator upgrade',()=>{
 assert.equal(editorEvent.safeParse({...checkpoint(),payload:{code:'x'.repeat(100001)}}).success,false);
 assert.equal(editorEvent.safeParse({...checkpoint(),payload:{code:'int main(){}',extra:'unexpected'}}).success,false);
 assert.equal(editorEvent.safeParse({...checkpoint(),activeMs:1000,engagedMs:500}).success,false);
 const valid=editorEvent.parse({...checkpoint(),activeMs:500,engagedMs:1000});
 assert.equal(valid.activeMs,500);assert.equal(valid.engagedMs,1000);
});
