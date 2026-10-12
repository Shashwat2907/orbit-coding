import test from 'node:test';
import assert from 'node:assert/strict';
import {openDialogSurface} from '../lib/client/dialog-entry.ts';
import {safeFrame} from '../lib/client/motion-check.ts';

function fixture(){
 const oldRequest=globalThis.requestAnimationFrame,oldCancel=globalThis.cancelAnimationFrame;
 let id=0;const pending=new Map<number,FrameRequestCallback>(),classes=new Set<string>();
 globalThis.requestAnimationFrame=fn=>{pending.set(++id,fn);return id;};globalThis.cancelAnimationFrame=key=>{pending.delete(key);};
 const dialog={open:false,classList:{add:(name:string)=>classes.add(name),remove:(name:string)=>classes.delete(name)},showModal(this:{open:boolean}){this.open=true;},get offsetWidth(){throw new Error('Opening must not force layout');}} as unknown as HTMLDialogElement;
 return {dialog,classes,paint(){const work=[...pending.values()];pending.clear();for(const callback of work)callback(16);},pending,restore(){globalThis.requestAnimationFrame=oldRequest;globalThis.cancelAnimationFrame=oldCancel;}};
}
test('an animated surface has a painted initial state before beginning its transition',()=>{
 const f=fixture();try{const stop=openDialogSurface(f.dialog,false);assert(f.dialog.open);assert(f.classes.has('is-entering'));f.paint();assert(f.classes.has('is-entering'));f.paint();assert(!f.classes.has('is-entering'));stop();assert.equal(f.pending.size,0);}finally{f.restore();}
});
test('instant/reduced-motion opening is immediately available without delayed entrance work',()=>{
 const f=fixture();try{openDialogSurface(f.dialog,true)();assert(f.dialog.open);assert(!f.classes.has('is-entering'));assert.equal(f.pending.size,0);}finally{f.restore();}
});
test('unmounting during either preparation frame cancels later changes',()=>{
 for(const painted of [false,true]){const f=fixture();try{const stop=openDialogSurface(f.dialog,false);if(painted)f.paint();stop();f.classes.add('another-state');f.paint();f.paint();assert.equal(f.pending.size,0);assert.deepEqual([...f.classes],['another-state']);}finally{f.restore();}}
});
test('a surface closed before preparation finishes does not receive an entrance transition',()=>{
 const f=fixture();try{const stop=openDialogSurface(f.dialog,false);f.dialog.close=()=>{f.dialog.open=false;};f.dialog.close();f.paint();f.paint();assert(f.classes.has('is-entering'));stop();}finally{f.restore();}
});
test('frame diagnostics exclude URL credentials, query strings and fragment data',()=>{
 const value=safeFrame({duration:125,startTime:1000,renderStart:1100,styleAndLayoutStart:1110,blockingDuration:60,scripts:[{duration:100,sourceURL:'https://name:password@example.com/assets/react-dom_client.js?token=private#chat',invokerType:'event-listener',forcedStyleAndLayoutDuration:20}]} as Parameters<typeof safeFrame>[0]);
 assert.equal(value.renderMs,25);assert.equal(value.styleLayoutMs,15);assert.equal(value.scripts[0].source,'react-dom_client.js');assert(!/password|token|private|example|chat/.test(JSON.stringify(value)));
});
