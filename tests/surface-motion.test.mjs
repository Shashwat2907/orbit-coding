import test from 'node:test';
import assert from 'node:assert/strict';
import {surfaceMotion} from '../extension/surface-motion.js';
test('a response/error arriving mid-resize is reconciled after landing instead of leaving a clipped stale shell',()=>{
 const previous=globalThis.ResizeObserver;let observe,disconnected=false,height=180;const animations=[];
 globalThis.ResizeObserver=class {constructor(fn){observe=fn;}observe(){}disconnect(){disconnected=true;}};
 try {
  const panel={hidden:false,getBoundingClientRect:()=>({width:352,height,left:900,top:700-height}),animate(frames){const animation={frames,playState:'running',cancel(){this.playState='idle';}};animations.push(animation);return animation;}},content={querySelector:()=>null,animate:()=>({cancel(){}})};
  const motion=surfaceMotion(panel,content,()=>false);observe();motion.update(()=>height=240);assert.equal(animations.length,1);
  height=420;observe();assert.equal(animations.length,1);animations[0].playState='finished';animations[0].onfinish();assert.equal(animations.length,2);assert.equal(animations[1].frames[1].height,'420px');
  motion.dispose();assert(disconnected);assert.equal(animations[1].playState,'idle');
 } finally {globalThis.ResizeObserver=previous;}
});
test('content and shell share timing and keep the composer bottom anchored during expansion and collapse',()=>{
 const previous=globalThis.ResizeObserver;globalThis.ResizeObserver=class{observe(){}disconnect(){}};
 try{let height=200,done=false;const shell=[],inner=[];const animation=(frames,timing)=>({frames,timing,cancel(){}}),panel={hidden:false,getBoundingClientRect:()=>({width:352,height}),animate(frames,timing){const result=animation(frames,timing);shell.push(result);return result;}},content={querySelector:()=>null,animate(frames,timing){const result=animation(frames,timing);inner.push(result);return result;}};
 const motion=surfaceMotion(panel,content,()=>false);motion.update(()=>height=600);
 assert.equal(inner[0].frames[0].transform,'translate(0px,-400px)');assert.deepEqual(inner[0].timing,shell[0].timing);
 motion.exit({width:100,height:44},()=>done=true);assert.equal(inner.at(-1).frames[1].transform,'translate(-252px,-556px)');assert.equal(shell.at(-1).frames[1].height,'44px');shell.at(-1).onfinish();assert(done);motion.dispose();
 }finally{globalThis.ResizeObserver=previous;}
});
test('status updates during an opening morph preserve its trajectory and late updates cannot cancel closing',()=>{
 const previous=globalThis.ResizeObserver;globalThis.ResizeObserver=class{observe(){}disconnect(){}};
 try {let visualHeight=44,changes=0,cancels=0;const shell=[],panel={hidden:false,getBoundingClientRect:()=>({width:352,height:visualHeight,right:1000,bottom:700}),animate(frames,timing){const a={frames,timing,playState:'running',cancel(){cancels++;this.playState='idle';}};shell.push(a);return a;}},content={offsetWidth:350,offsetHeight:278,querySelector:()=>null,animate:()=>({cancel(){}})};
 const motion=surfaceMotion(panel,content,()=>false);motion.enter({width:100,height:44});visualHeight=150;motion.update(()=>changes++);assert.equal(shell.length,1);assert.equal(cancels,0);assert.equal(changes,1);
 motion.exit({width:100,height:44},()=>{});const cancellations=cancels;motion.update(()=>changes++);assert.equal(changes,1);assert.equal(cancels,cancellations);assert.equal(shell.length,2);motion.dispose();
 }finally{globalThis.ResizeObserver=previous;}
});
