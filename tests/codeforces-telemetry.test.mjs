import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createProblemClock} from '../shared/problem-clock.mjs';
import {editBetween,replayCoverage} from '../shared/replay.mjs';

test('actual general-submit context and telemetry record the selected problem, source changes and foreground time',async()=>{
 let time=Date.parse('2026-10-19T16:00:00Z'),tick=0;
 const field={value:'2276E'},editor={value:'int main() {}',closest:selector=>selector.includes('textarea')?editor:null},events=[],health=[],timers=[],listeners=new Map();
 const document={hidden:false,activeElement:editor,hasFocus:()=>true,querySelector:selector=>{
  if(selector==='input[name="submittedProblemCode"],select[name="submittedProblemCode"]')return field;
  if(selector==='textarea[name="source"],textarea#source')return editor;
  if(selector==='select[name="programTypeId"] option:checked')return {textContent:'GNU C++20'};
  return null;
 },addEventListener:(type,fn)=>listeners.set(type,fn)};
 const location={hostname:'codeforces.com',pathname:'/problemset/submit',href:'https://codeforces.com/problemset/submit',origin:'https://codeforces.com'};
 const window={addEventListener(){},postMessage(){}};
 const sandbox=vm.createContext({document,location,window,URL,crypto,createProblemClock,editBetween,performance:{now:()=>tick},Date:class extends Date{static now(){return time;}},setInterval:fn=>timers.push(fn),setTimeout,clearTimeout,chrome:{runtime:{sendMessage:async message=>{if(message.type==='capture-settings')return {ownerId:'owner',deviceId:'device',replayEnabled:true};events.push(message.payload);return {ok:true};}},storage:{local:{set:async value=>health.push(value)}}}});
 vm.runInContext(await readFile(new URL('../extension/problem-context.js',import.meta.url),'utf8'),sandbox);
 const telemetry=(await readFile(new URL('../extension/telemetry.js',import.meta.url),'utf8')).replace(/^  const \{.*\} = await import\(.*\);$/gm,'');
 await vm.runInContext(telemetry,sandbox);const settle=()=>new Promise(resolve=>setTimeout(resolve,0));await settle();
 assert.equal(events[0].problemUrl,'https://codeforces.com/problemset/problem/2276/E');assert.equal(events[0].kind,'checkpoint');
 listeners.get('input')({target:editor});time+=5000;tick+=5000;editor.value='int main() { return 0; }';await timers[0]();await settle();
 assert.equal(events[1].kind,'edit');assert.equal(events[1].activeMs,5000);assert.equal(events[1].engagedMs,5000);assert.equal(events[1].episodeId,events[0].episodeId);
 const playback=replayCoverage(events);assert.equal(playback.canPlay,true);assert.equal(playback.sourceStates,2);
 field.value='2275A';time+=5000;tick+=5000;await timers[0]();await settle();
 assert.equal(events[2].problemUrl,'https://codeforces.com/problemset/problem/2275/A');assert.notEqual(events[2].episodeId,events[0].episodeId);assert.equal(events[2].activeMs,0);
 field.value='';time+=5000;tick+=5000;await timers[0]();await settle();const count=events.length;time+=5000;tick+=5000;await timers[0]();await settle();
 assert.equal(events.length,count);assert.equal(health.filter(h=>h.captureHealth?.includes('Choose a valid Codeforces')).length,1);
});
