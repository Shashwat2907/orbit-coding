import test from 'node:test';
import assert from 'node:assert/strict';
import {orbyLoop} from '../shared/orby-loop.mjs';
function harness(options={}){
 let id=0;const pending=new Map(),poses=[],errors=[];
 const loop=orbyLoop((...values)=>{poses.push(values);options.paint?.(...values);},{request:fn=>{pending.set(++id,fn);return id;},cancel:key=>pending.delete(key),onError:error=>errors.push(error)});
 return {loop,poses,errors,pending,paint(now){const callbacks=[...pending.values()];pending.clear();callbacks.forEach(fn=>fn(now));}};
}
test('many state/level updates cannot cancel or duplicate the next animation frame',()=>{
 const h=harness();h.loop.setActive(true);for(let n=0;n<200;n++)h.loop.invalidate();assert.equal(h.pending.size,1);h.paint(0);assert.equal(h.poses.length,1);assert.equal(h.pending.size,1);h.paint(16);assert.equal(h.poses.length,2);h.loop.dispose();assert.equal(h.pending.size,0);
});
test('hidden time does not advance the character or produce a returning pose jump',()=>{
 const h=harness();h.loop.setActive(true);h.paint(0);h.paint(16);h.loop.setActive(false);h.paint(20000);assert.equal(h.poses.length,2);h.loop.setActive(true);h.paint(60000);assert.equal(h.poses[2][1],1/60);assert(h.poses[2][0]-h.poses[1][0]<.02);h.loop.dispose();
});
test('reduced motion draws when invalidated without running an idle frame loop',()=>{
 const h=harness();h.loop.setContinuous(false);h.loop.setActive(true);h.paint(0);assert.equal(h.pending.size,0);h.loop.invalidate();h.paint(500);assert.equal(h.poses.length,2);assert.equal(h.pending.size,0);h.loop.dispose();
});
test('renderer errors stop repeated failures and disposal cancels pending work',()=>{
 const h=harness({paint:()=>{throw new Error('GPU unavailable');}});h.loop.setActive(true);h.paint(0);assert.equal(h.errors.length,1);assert.equal(h.pending.size,0);h.loop.invalidate();h.paint(16);assert.equal(h.errors.length,1);h.loop.dispose();h.loop.setActive(true);assert.equal(h.pending.size,0);
});
