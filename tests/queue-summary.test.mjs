import test from 'node:test';
import assert from 'node:assert/strict';
import {queueSummary} from '../extension/queue-summary.js';
test('the popup distinguishes replay backlog from submissions and earlier-owner captures',()=>{
 const base={ownerId:'owner',origin:'http://localhost:5173'},events=Array.from({length:4085},()=>({...base,kind:'editor'}));
 const summary=queueSummary([...events,{...base,kind:'capture'},{...base,kind:'profile'},{...base,ownerId:'another',kind:'capture'}],base.ownerId,base.origin);
 assert.equal(summary.recordings,4085);assert.equal(summary.submissions,1);assert.equal(summary.profiles,1);assert.equal(summary.held,1);assert.equal(summary.total,4087);
 assert.match(summary.message,/1 submission · 4,085 replay events · 1 profile update/);
 assert.equal(queueSummary([],base.ownerId,base.origin).total,0);
});
