import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const origin='http://localhost:5173';
const item=(id,kind='editor',ownerId='owner')=>({id,kind,ownerId,origin,payload:kind==='editor'?{eventId:id}:{provider:'leetcode',providerId:id}});
async function harness(queue,reply,direct=false){
 const state={queue,ownerId:'owner',pairedOrigin:origin,workspaceTarget:'local',...(direct?{directToken:'fixture-only',directExpiresAt:Date.now()+60000}:{})},seen=[];
 const storage={async get(keys){if(typeof keys==='string')keys=[keys];return structuredClone(Object.fromEntries(keys.map(k=>[k,state[k]])));},async set(values){Object.assign(state,structuredClone(values));},async remove(keys){for(const key of keys)delete state[key];}};
 const chrome={storage:{local:storage},tabs:{async query(){return direct?[]:[{id:1}];},async sendMessage(id,msg){if(['context','pair'].includes(msg.kind))return {ok:true,ownerId:'owner'};seen.push(structuredClone(msg));return reply?reply(msg,seen.length):{ok:true,acknowledged:msg.payload.events?.map(e=>e.eventId)};},onUpdated:{addListener(){}}},runtime:{onMessage:{addListener(){}}},alarms:{create(){},onAlarm:{addListener(){}}}};
 const context=vm.createContext({chrome,crypto,TextEncoder,URL,console,AbortSignal,Date,fetch:async(url,options)=>{seen.push({url,payload:JSON.parse(options.body),authorization:Boolean(options.headers.Authorization)});return {ok:true,json:async()=>({ok:true})};}});vm.runInContext(await readFile(new URL('../extension/background.js',import.meta.url),'utf8'),context);
 return {state,seen,flush:()=>vm.runInContext('flush()',context)};
}
test('mixed editor/submission queues settle every acknowledged ID without skipping intervening submissions',async()=>{
 const h=await harness([item('e1'),item('c1','capture'),item('e2'),item('c2','capture'),item('e3')]);await h.flush();assert.equal(h.state.queue.length,0);assert.deepEqual(h.seen.filter(m=>m.kind==='capture').map(m=>m.payload.providerId),['c1','c2']);assert(h.seen.every(m=>m.expectedOwner==='owner'));
});
test('partial editor acknowledgements preserve unacknowledged events, and failures retain pending work',async()=>{
 const h=await harness([item('e1'),item('e2')],(m,n)=>n===1?{ok:true,acknowledged:['e1']}:{ok:false,error:'Offline'});await assert.rejects(h.flush(),/Offline/);assert.deepEqual(h.state.queue.map(x=>x.id),['e2']);
});
test('captures owned by another workspace are not relayed or reassigned',async()=>{
 const h=await harness([item('other','editor','another-owner')]);await assert.rejects(h.flush(),/another or an unpaired workspace/);assert.equal(h.seen.length,0);assert.equal(h.state.queue[0].ownerId,'another-owner');
});

test('paired direct transport acknowledges captures with no website tab',async()=>{const h=await harness([item('s1','capture')],null,true);await h.flush();assert.equal(h.state.queue.length,0);assert.equal(h.seen.length,1);assert(h.seen[0].url.endsWith('/api/extension/device/capture'));assert.equal(h.seen[0].authorization,true);});
