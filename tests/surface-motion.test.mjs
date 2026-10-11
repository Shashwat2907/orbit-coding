import test from 'node:test';
import assert from 'node:assert/strict';
import {surfaceMotion} from '../extension/surface-motion.js';
test('a response/error arriving mid-resize is reconciled after landing instead of leaving a clipped stale shell',()=>{
 const previous=globalThis.ResizeObserver;let observe,disconnected=false,height=180;const animations=[];
 globalThis.ResizeObserver=class {constructor(fn){observe=fn;}observe(){}disconnect(){disconnected=true;}};
 try {
  const panel={hidden:false,getBoundingClientRect:()=>({width:352,height,left:900,top:700-height}),animate(frames){const animation={frames,playState:'running',cancel(){this.playState='idle';}};animations.push(animation);return animation;}},content={querySelector:()=>null};
  const motion=surfaceMotion(panel,content,()=>false);observe();motion.update(()=>height=240);assert.equal(animations.length,1);
  height=420;observe();assert.equal(animations.length,1);animations[0].playState='finished';animations[0].onfinish();assert.equal(animations.length,2);assert.equal(animations[1].frames[1].height,'420px');
  motion.dispose();assert(disconnected);assert.equal(animations[1].playState,'idle');
 } finally {globalThis.ResizeObserver=previous;}
});
