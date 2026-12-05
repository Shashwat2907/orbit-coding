import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {hostedWorkspace} from '../extension/workspace-origin.js';
const origin='http://localhost:5173';
const item=(id,kind='editor',ownerId='owner')=>({id,kind,ownerId,origin,payload:kind==='editor'?{eventId:id}:{provider:'leetcode',providerId:id}});
async function harness(queue,reply,direct=false,tabs=[{id:1,url:origin+'/'}],settings={},hostedOrigin=null){
 let scheduled=null;const notices=[];const state={queue,ownerId:'owner',pairedOrigin:origin,workspaceTarget:'local',...(direct?{directToken:'fixture-only',directExpiresAt:Date.now()+60000}:{}),...settings},seen=[];let onMessage,onAlarm;
 const storage={async get(keys){if(typeof keys==='string')keys=[keys];return structuredClone(Object.fromEntries(keys.map(k=>[k,state[k]])));},async set(values){Object.assign(state,structuredClone(values));},async remove(keys){for(const key of keys)delete state[key];}};
 const chrome={storage:{local:storage},tabs:{async query({url}){const patterns=Array.isArray(url)?url:[url];return tabs.filter(t=>patterns.some(p=>{const pattern=new URL(p),tab=new URL(t.url);return pattern.protocol===tab.protocol&&pattern.hostname===tab.hostname&&(!pattern.port||pattern.port===tab.port);}));},async sendMessage(id,msg){if(msg.type==='workspace-updated'){if(settings.failNotification)throw new Error('Closed workspace tab');notices.push({id,...structuredClone(msg)});return {ok:true};}if(['context','pair'].includes(msg.kind))return {ok:true,ownerId:'owner'};seen.push({...structuredClone(msg),tabId:id});return reply?reply(msg,seen.length):{ok:true,acknowledged:msg.payload.events?.map(e=>e.eventId)};},onUpdated:{addListener(){}}},runtime:{getManifest:()=>({version:'fixture',homepage_url:hostedOrigin}),onMessage:{addListener(listener){onMessage=listener;}}},alarms:{create(){},onAlarm:{addListener(listener){onAlarm=listener;}}}};
 const context=vm.createContext({chrome,hostedWorkspace,crypto,TextEncoder,URL,console,AbortSignal,Date,setTimeout:fn=>{scheduled=fn;return 1;},clearTimeout:()=>{scheduled=null;},fetch:async(url,options)=>{seen.push({url,payload:JSON.parse(options.body),authorization:Boolean(options.headers.Authorization)});return {ok:true,json:async()=>({ok:true})};}});vm.runInContext((await readFile(new URL('../extension/background.js',import.meta.url),'utf8')).replace(/^import .*$/gm,'').replace('export function developmentIdle','function developmentIdle'),context);
 return {state,seen,notices,send:(message,sender={})=>new Promise(resolve=>onMessage(message,sender,resolve)),flush:()=>vm.runInContext('queueFlush()',context),drain:async()=>{const fn=scheduled;scheduled=null;await fn?.();},idle:()=>vm.runInContext('developmentIdle()',context),alarm:event=>onAlarm(event)};
}
test('mixed editor/submission queues settle every acknowledged ID without skipping intervening submissions',async()=>{
 const h=await harness([item('e1'),item('c1','capture'),item('e2'),item('c2','capture'),item('e3')]);await h.flush();assert.equal(h.state.queue.length,0);assert.deepEqual(h.seen.filter(m=>m.kind==='capture').map(m=>m.payload.providerId),['c1','c2']);assert(h.seen.every(m=>m.expectedOwner==='owner'));
});
test('workspace discovery filters other loopback ports and lookalike hosts before pairing or notifications',async()=>{
 const h=await harness([item('submission','capture')],null,false,[
  {id:2,url:'http://localhost:5198/?view=profile'},
  {id:3,url:'http://localhost.evil.example:5173/'},
  {id:4,url:origin+'/?view=profile'},
 ]);
 await h.flush();assert.equal(h.seen.length,1);assert.equal(h.seen[0].tabId,4);
 assert.deepEqual(h.notices.map(n=>n.id),[4]);assert.equal(h.state.queue.length,0);
});
test('partial editor acknowledgements preserve unacknowledged events, and failures retain pending work',async()=>{
 const h=await harness([item('e1'),item('e2')],()=>({ok:true,acknowledged:['e1']}));await h.flush();assert.deepEqual(h.state.queue.map(x=>x.id),['e2']);
 const failed=await harness([item('e1')],()=>({ok:false,error:'Offline'}));await assert.rejects(failed.flush(),/Offline/);assert.equal(failed.state.queue.length,1);
});
test('captures owned by another workspace are not relayed or reassigned',async()=>{
 const h=await harness([item('other','editor','another-owner')]);await h.flush();assert.equal(h.seen.length,0);assert.equal(h.state.queue[0].ownerId,'another-owner');
});

test('paired direct transport acknowledges captures with no website tab',async()=>{const h=await harness([item('s1','capture')],null,true,[]);await h.flush();assert.equal(h.state.queue.length,0);assert.equal(h.seen.length,1);assert(h.seen[0].url.endsWith('/api/extension/device/capture'));assert.equal(h.seen[0].authorization,true);});

test('held captures from an old owner cannot block new captures after native re-pairing',async()=>{
 const old=item('old','capture','old-owner'),fresh=item('fresh','capture'),unpaired=item('unknown','editor',undefined);delete unpaired.ownerId;
 const otherOrigin={...item('elsewhere','capture'),origin:'https://another-workspace.invalid'};
 const h=await harness([old,unpaired,otherOrigin,fresh]);await h.flush();
 assert.deepEqual(h.state.queue,[old,unpaired,otherOrigin]);
 assert.deepEqual(h.seen.map(m=>m.payload.providerId),['fresh']);assert(h.seen.every(m=>m.expectedOwner==='owner'));
});

test('a failed new-owner delivery retains both the new event and the earlier owner event',async()=>{
 const queue=[item('old','capture','old-owner'),item('fresh','capture')];
 const h=await harness(queue,()=>({ok:false,error:'Offline'}));await assert.rejects(h.flush(),/Offline/);
 assert.deepEqual(h.state.queue,queue);assert.equal(h.seen.length,1);assert.equal(h.seen[0].payload.providerId,'fresh');
});

test('a new local pairing prefers the canonical localhost tab over an old 127.0.0.1 tab',async()=>{
 const h=await harness([item('fresh','capture')],undefined,false,[{id:1,url:'http://127.0.0.1:5173/'},{id:2,url:origin+'/'}]);
 delete h.state.ownerId;delete h.state.pairedOrigin;await h.flush();
 assert.equal(h.state.pairedOrigin,origin);assert.equal(h.seen[0].tabId,2);assert.equal(h.state.queue.length,0);
});

test('explicit reconnect clears stale connection errors and old relay dates without deleting held events',async()=>{
 const old=item('old','capture','old-owner'),h=await harness([old]);
 h.state.ownerId='old-owner';h.state.lastError='Old connection error';h.state.lastSyncedAt='old-owner-date';
 const response=await h.send({type:'reconnect'});assert.equal(response.ok,true);assert.equal(h.state.ownerId,'owner');
 assert.equal(h.state.lastError,'');assert.equal(h.state.lastSyncedAt,undefined);assert.deepEqual(h.state.queue,[old]);assert.equal(h.seen.length,0);
});

test('slow network delivery cannot block settings or local editor capture, and acknowledgements preserve new events',async()=>{
 let start,finish;const started=new Promise(resolve=>{start=resolve;}),blocked=new Promise(resolve=>{finish=resolve;});
 const h=await harness([item('older','capture')],async m=>{start();await blocked;return {ok:true,acknowledged:m.payload.events?.map(e=>e.eventId)};});
 const flushing=h.flush();await started;
 const sender={tab:{id:9,url:'https://leetcode.com/problems/two-sum/'}};
 let timer;
 try{
  const result=await Promise.race([Promise.all([h.send({type:'capture-settings'},sender),h.send({type:'editor-event',payload:{eventId:'fresh-event'}},sender)]),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Local capture waited for the network')),500);})]);
  assert.equal(result[0].ownerId,'owner');assert.equal(result[1].ok,true);
  assert.equal(h.state.queue.length,2);assert(h.state.queue.some(e=>e.payload.eventId==='fresh-event'));
 }finally{clearTimeout(timer);finish();await flushing;}
 await h.flush();assert.equal(h.state.queue.length,0);
 assert.equal(h.seen.filter(m=>m.kind==='editor').length,1);
});

 test('a submission enriched during delivery stays queued until its updated payload is acknowledged',async()=>{
 let start,finish;const started=new Promise(resolve=>{start=resolve;}),blocked=new Promise(resolve=>{finish=resolve;});
 const h=await harness([item('submission','capture')],async (m,n)=>{if(n===1){start();await blocked;}return {ok:true};});
 const flushing=h.flush();await started;
 await h.send({type:'capture',payload:{provider:'leetcode',providerId:'submission',code:'newly captured source'}},{tab:{id:9,url:'https://leetcode.com/problems/two-sum/'}});
 finish();await flushing;await h.flush();
 assert.equal(h.seen.length,2);assert.equal(h.seen[0].payload.code,undefined);
 assert.equal(h.seen[1].payload.code,'newly captured source');assert.equal(h.state.queue.length,0);
 });

test('hosted direct delivery works without an Orbit tab and never sends local or old published captures there',async()=>{
 const hosted='https://orbit.example',fresh={...item('hosted-event','capture'),origin:hosted};
 const oldPublished={...item('old-site','capture'),origin:'https://old.chatgpt.site'};
 const h=await harness([item('local-event','capture'),oldPublished,fresh],null,true,[],{workspaceTarget:'hosted',pairedOrigin:hosted},hosted+'/');
 await h.flush();assert.equal(h.seen.length,1);assert.equal(h.seen[0].url,hosted+'/api/extension/device/capture');
 assert.deepEqual(h.state.queue,[item('local-event','capture'),oldPublished]);
});

test('hosted selection fails closed when package has no deployment and local pairing remains available',async()=>{
 const h=await harness([item('local-event','capture')],null,true);
 assert.equal((await h.send({type:'workspace-target',target:'hosted'})).ok,false);
 assert.equal(h.state.workspaceTarget,'local');await h.flush();assert.equal(h.state.queue.length,0);
 const old=await harness([item('old-event','capture')],null,true,[],{workspaceTarget:'published'});
 await assert.rejects(old.flush(),/no hosted Orbit address/);assert.equal(old.seen.length,0);assert.equal(old.state.queue.length,1);
});

test('new submissions bypass a replay backlog and recordings use bounded thirty-event batches',async()=>{
 const h=await harness([...Array.from({length:30},(_,i)=>item('e'+i)),item('solve','capture')]);await h.flush();
 assert.equal(h.seen[0].kind,'capture');assert.equal(h.seen[0].payload.providerId,'solve');
 assert(h.seen.filter(m=>m.kind==='editor').every(m=>m.payload.events.length<=30));
 assert.equal(h.state.queue.length,0);assert(!h.state.queue.some(x=>x.id==='solve'));
});

test('a submission queued during replay delivery goes next even when that recording fails',async()=>{
 let start,finish;const started=new Promise(resolve=>{start=resolve;}),blocked=new Promise(resolve=>{finish=resolve;});
 const h=await harness([item('e1'),item('e2')],async m=>{if(m.kind==='editor'){start();await blocked;return {ok:false,error:'Recording unavailable'};}return {ok:true};});
 const flushing=h.flush();await started;
 await h.send({type:'capture',payload:{provider:'leetcode',providerId:'fresh-solve'}},{tab:{id:9,url:'https://leetcode.com/problems/two-sum/'}});
 finish();await assert.rejects(flushing,/Recording unavailable/);
 assert.equal(h.seen[1].kind,'capture');assert.equal(h.seen[1].payload.providerId,'fresh-solve');
 assert.deepEqual(h.state.queue.map(x=>x.id),['e1','e2']);
});

test('direct extension coaching preserves per-turn input origin for the backend',async()=>{
 const h=await harness([],null,true);const response=await h.send({type:'guide-coach',payload:{question:'Why is pow wrong here?',inputSource:'typed',interactionMode:'text'}},{tab:{id:9,url:'https://leetcode.com/problems/count-good-numbers/'}});
 assert.equal(response.ok,true);assert.equal(h.seen[0].payload.inputSource,'typed');assert.equal(h.seen[0].payload.interactionMode,'text');
});


test('development reload waits for pending background delivery and resumes after failure',async()=>{
 let start,finish;const started=new Promise(resolve=>{start=resolve;}),blocked=new Promise(resolve=>{finish=resolve;});
 const h=await harness([item('solve','capture')],async()=>{start();await blocked;return {ok:false,error:'Offline'};});
 assert.equal(h.idle(),true);const flushing=h.flush();await started;assert.equal(h.idle(),false);
 finish();await assert.rejects(flushing,/Offline/);assert.equal(h.idle(),true);assert.equal(h.state.queue.length,1);
});

test('development update alarms do not trigger synchronization or consume provider work',async()=>{
 const h=await harness([item('solve','capture')]);h.alarm({name:'orbit-development-update'});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(h.seen.length,0);assert.equal(h.state.queue.length,1);
 h.alarm({name:'relay'});await new Promise(resolve=>setImmediate(resolve));assert.equal(h.state.queue.length,0);
});

test('empty extension alarms wake the backend at most once per twenty minutes',async()=>{
 const h=await harness([],null,true);await h.alarm({name:'relay'});assert.equal(h.seen.length,1);assert(h.seen[0].url.endsWith('/sync'));
 for(let i=0;i<20;i++)await h.alarm({name:'relay'});
 assert.equal(h.seen.length,1);
 h.state.backgroundSyncAt=Date.now()-1200001;await h.alarm({name:'relay'});assert.equal(h.seen.length,2);
});
test('an acknowledged submission requests prompt processing even inside the idle interval',async()=>{
 const h=await harness([],null,true);await h.alarm({name:'relay'});
 h.state.queue.push(item('new-solve','capture'));await h.flush();assert.equal(h.state.queue.length,0);
 await h.alarm({name:'relay'});assert.equal(h.seen.filter(row=>row.url?.endsWith('/sync')).length,2);
 await h.alarm({name:'relay'});assert.equal(h.seen.filter(row=>row.url?.endsWith('/sync')).length,2);
});
test('empty unpaired or expired extensions never contact a workspace or create a new pairing',async()=>{
 for(const direct of [false,true]){
  const h=await harness([],null,direct,undefined,{directExpiresAt:0});await h.alarm({name:'relay'});
  assert.equal(h.seen.length,0);
 }
 const held=await harness([item('held','capture','another-owner')],null,false);await held.alarm({name:'relay'});
 assert.equal(held.seen.length,0);assert.equal(held.state.queue.length,1);
});


test('direct acknowledged submissions notify open workspace tabs without relaying records or re-pairing',async()=>{
 const h=await harness([item('solve','capture')],null,true,[{id:4,url:origin+'/?view=tracker'},{id:5,url:'https://other.invalid/'}]);
 await h.flush();assert.equal(h.state.queue.length,0);assert.equal(h.seen.length,1);
 assert.deepEqual(h.notices,[{id:4,type:'workspace-updated',expectedOwner:'owner'}]);
 assert(!JSON.stringify(h.notices).includes('fixture-only'));assert(!JSON.stringify(h.notices).includes('providerId'));
});
test('failed captures and replay-only uploads never announce a new submission',async()=>{
 const failed=await harness([item('solve','capture')],()=>({ok:false,error:'Offline'}));await assert.rejects(failed.flush(),/Offline/);assert.equal(failed.notices.length,0);
 const replay=await harness([item('replay')],()=>({ok:true,acknowledged:['replay']}));await replay.flush();assert.equal(replay.notices.length,0);
});

test('a closed workspace relay cannot turn an acknowledged upload into an error or requeue it',async()=>{
 const h=await harness([item('solve','capture')],null,true,undefined,{failNotification:true});await h.flush();assert.equal(h.state.queue.length,0);assert.equal(h.state.lastError,'');
});

test('large replay backlogs continue in bounded passes without waiting for another minute alarm',async()=>{
 const h=await harness(Array.from({length:4085},(_,i)=>item('event-'+i)));await h.flush();
 assert.equal(h.state.queue.length,4085-120);const seenBefore=h.seen.length;await h.drain();assert.equal(h.state.queue.length,4085-240);assert(h.seen.length>seenBefore);
 assert(h.seen.every(row=>row.payload.events.length<=30));
});
test('recording packets are byte bounded and new submissions jump ahead between packets',async()=>{
 let started,finish;const first=new Promise(resolve=>{started=resolve;}),blocked=new Promise(resolve=>{finish=resolve;});
 const h=await harness(Array.from({length:35},(_,i)=>item('record-'+i)),async(m,n)=>{if(n===1){started();await blocked;}return {ok:true,acknowledged:m.payload.events?.map(e=>e.eventId)};});
 const delivery=h.flush();await first;await h.send({type:'capture',payload:{provider:'leetcode',providerId:'new-solve'}},{tab:{id:9,url:'https://leetcode.com/problems/two-sum/'}});finish();await delivery;
 assert.equal(h.seen[0].payload.events.length,30);assert.equal(h.seen[1].kind,'capture');assert.equal(h.state.queue.length,0);
 const large=await harness(Array.from({length:8},(_,i)=>({...item('large-'+i),payload:{eventId:'large-'+i,code:'😀'.repeat(45000)}})));await large.flush();
 assert(large.seen.every(row=>new TextEncoder().encode(JSON.stringify(row.payload)).length<450000));assert.equal(large.state.queue.length,0);
});
test('an offline backlog retains every event and does not create a busy retry loop',async()=>{
 const h=await harness(Array.from({length:500},(_,i)=>item('event-'+i)),()=>({ok:false,error:'Offline'}));await assert.rejects(h.flush(),/Offline/);const before=h.seen.length;await h.drain();assert.equal(h.state.queue.length,500);assert.equal(h.seen.length,before);
});
