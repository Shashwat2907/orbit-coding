import {hostedWorkspace} from './workspace-origin.js';
import {speechPortName,speechSender,serveSpeechPort} from './shared/speech-port.mjs';
const hosted=hostedWorkspace(chrome.runtime.getManifest()),local='http://localhost:5173';let origin=local;
async function workspaceTabs(targets){
 // Firefox ignores explicit ports in tabs.query match patterns too. Filter
 // exact origins after querying the host; never pair a different local app.
 const tabs=await chrome.tabs.query({url:targets.map(target=>target.replace(/:\d+$/,'')+'/*')});
 return tabs.filter(tab=>targets.some(target=>tab.url?.startsWith(target+'/')));
}
async function destination(){const saved=await chrome.storage.local.get(['workspaceTarget','pairedOrigin']);if(['hosted','published'].includes(saved.workspaceTarget)){if(!hosted)throw new Error('This package has no hosted Orbit address. Choose Local Orbit or download the package from your hosted Orbit.');origin=hosted;}else{const tabs=await workspaceTabs([local,'http://127.0.0.1:5173']);const tab=tabs.find(t=>t.url?.startsWith(saved.pairedOrigin+'/'))||tabs.find(t=>t.url?.startsWith(local+'/'))||tabs[0];origin=['http://127.0.0.1:5173',local].includes(saved.pairedOrigin)?saved.pairedOrigin:tab?.url?.startsWith('http://127.0.0.1:5173/')?'http://127.0.0.1:5173':local;}return origin;}
let activeWork=0,activeQueue=0,activeDirect=0;
export function developmentIdle(){return activeWork===0&&activeQueue===0&&activeDirect===0;}
let work=Promise.resolve();function exclusive(fn){activeWork++;const next=work.then(fn).finally(()=>{activeWork--;});work=next.catch(()=>{});return next;}
// Keep local recording/storage independent of slow network delivery. Never hold
// this lock across a network call. Pairing/target changes still use work above.
let queueWork=Promise.resolve();function queueExclusive(fn){activeQueue++;const next=queueWork.then(fn).finally(()=>{activeQueue--;});queueWork=next.catch(()=>{});return next;}
let pendingFlush=null,drainTimer=null;
function queueFlush(){
 if(drainTimer!==null){clearTimeout(drainTimer);drainTimer=null;}
 if(pendingFlush)return pendingFlush;
 pendingFlush=exclusive(flush).finally(()=>{pendingFlush=null;});return pendingFlush;
}
function editorBatch(pending,limit){
 const batch=[];let bytes=20;
 for(const item of pending){if(item.kind!=='editor')continue;const size=new TextEncoder().encode(JSON.stringify(item.payload)).length+1;
  if(batch.length&&(batch.length>=Math.min(30,limit)||bytes+size>450000))break;
  batch.push(item);bytes+=size;
 }return batch;
}
function targetFor(settings){return ['hosted','published'].includes(settings.workspaceTarget)?hosted:['http://127.0.0.1:5173',local].includes(settings.pairedOrigin)?settings.pairedOrigin:local;}
async function bridgeTab(target){target ||=await destination();const tabs=await workspaceTabs([target]);if(tabs[0])return tabs[0];await chrome.storage.local.set({lastError:'Open Orbit and sign in once to pair automatic capture.'});return null;}
async function paired(tab,target){target ||=await destination();if(!tab.url?.startsWith(target+'/'))throw new Error('Open the configured Orbit address before pairing.');const response=await chrome.tabs.sendMessage(tab.id,{type:'relay',kind:'pair',extensionId:chrome.runtime.id,extensionOrigin:chrome.runtime.getURL?.('').match(/^moz-extension:\/\/[a-f0-9-]+/)?.[0],requestId:crypto.randomUUID()});if(!response?.ok||!response.ownerId)throw new Error(response?.error||'Sign in to Orbit to pair capture.');const {ownerId,pairedOrigin}=await chrome.storage.local.get(['ownerId','pairedOrigin']);if(ownerId&&(ownerId!==response.ownerId||pairedOrigin!==target))throw new Error('Signed-in workspace changed. Reconnect the extension; earlier queued events stay with their original owner.');await chrome.storage.local.set({ownerId:response.ownerId,pairedOrigin:target,leetcodeHandle:response.leetcodeHandle,theme:response.theme,directToken:response.token||null,directExpiresAt:response.expiresAt||0});return response.ownerId;}
async function direct(operation,payload){activeDirect++;try{const target=await destination();const s=await chrome.storage.local.get(['directToken','directExpiresAt','ownerId','pairedOrigin']);if(!s.directToken||s.directExpiresAt<=Date.now()||s.pairedOrigin!==target)return null;const r=await fetch(target+'/api/extension/device/'+operation,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json','Authorization':'Bearer '+s.directToken,'X-Orbit-Owner':s.ownerId},body:JSON.stringify(payload||{}),signal:AbortSignal.timeout(['coaching','voice','speech','sync'].includes(operation)?65000:20000)});const result=await r.json();if(!r.ok)throw new Error(result.error||'Backend connection failed.');return result;}finally{activeDirect--;}}
async function notifyWorkspace(target,owner){
 // No code, token or captured record crosses this channel. Each signed-in page
 // reads its own authenticated data. A closed/stale page cannot fail an upload.
 try{const tabs=await workspaceTabs([target]);await Promise.allSettled(tabs.map(tab=>chrome.tabs.sendMessage(tab.id,{type:'workspace-updated',expectedOwner:owner})));}catch{/* The normal conditional refresh remains the fallback. */}
}
async function flush(){
 const target=await destination(),settings=await chrome.storage.local.get(['directToken','directExpiresAt','ownerId','pairedOrigin']);
 const directReady=settings.directToken&&settings.directExpiresAt>Date.now()&&settings.pairedOrigin===target;
 const tab=directReady?null:await bridgeTab(target);if(!directReady&&!tab)return;
 const owner=directReady?settings.ownerId:await paired(tab,target),attempted=new Set(),started=Date.now();let processed=0,firstError,delivered=0;
 await chrome.storage.local.set({delivery:{ownerId:owner,origin:target,startedAt:started,active:true}});
 while(processed<120&&Date.now()-started<10000){
  // Re-read after each delivery so a new verdict can pass a replay backlog.
  const {queue=[]}=await queueExclusive(()=>chrome.storage.local.get('queue'));
  const pending=queue.filter(item=>item.ownerId===owner&&item.origin===target&&!attempted.has(item.id));
  const priority=item=>item.kind==='editor'?2:item.kind==='profile'?1:0;
  pending.sort((a,b)=>priority(a)-priority(b));if(!pending.length)break;
  const item=pending[0],batch=item.kind==='editor'?editorBatch(pending,120-processed):[item];
  for(const sent of batch)attempted.add(sent.id);processed+=batch.length;
  const payload=item.kind==='editor'?{events:batch.map(x=>x.payload)}:item.payload;
  try{
   const response=await direct(item.kind||'capture',payload)||await chrome.tabs.sendMessage(tab.id,{type:'relay',kind:item.kind||'capture',payload,expectedOwner:owner,requestId:crypto.randomUUID()});
   if(!response?.ok)throw new Error(response?.error||'Workspace synchronization failed.');
   const acknowledged=item.kind==='editor'?new Set(response.acknowledged||[]):new Set([item.id]);
   const ids=new Set(batch.filter(x=>item.kind!=='editor'||acknowledged.has(x.payload.eventId)).map(x=>x.id));
   if(!ids.size)throw new Error('The workspace did not acknowledge the capture batch.');
   delivered+=ids.size;
   await queueExclusive(async()=>{const latest=await chrome.storage.local.get('queue');await chrome.storage.local.set({queue:(latest.queue||[]).filter(x=>!ids.has(x.id)||JSON.stringify(x)!==JSON.stringify(batch.find(sent=>sent.id===x.id))),lastSyncedAt:new Date().toISOString(),...(item.kind==='capture'||!item.kind?{syncAfterCapture:{ownerId:owner,origin:target,at:Date.now()}}:{})});});
   // Announce a saved submission before continuing a long recording drain.
   if(item.kind!=='editor')await notifyWorkspace(target,owner);
  }catch(error){firstError ||=error;}
 }
 // A failed recording remains queued, but cannot block other submissions.
 await chrome.storage.local.set({delivery:{ownerId:owner,origin:target,startedAt:started,active:false}});
 if(firstError)throw firstError;
 await chrome.storage.local.set({lastError:''});
 const rest=await chrome.storage.local.get('queue');
 if(delivered&&(rest.queue||[]).some(item=>item.ownerId===owner&&item.origin===target)&&drainTimer===null){
  // Yield between bounded passes and re-check submission priority each batch.
  // Work continues only while a real queue exists, never as an idle DB poll.
  drainTimer=setTimeout(()=>{drainTimer=null;return queueFlush().catch(error=>chrome.storage.local.set({lastError:error.message}));},200);
 }
}
async function enqueue(kind,payload){const saved=await chrome.storage.local.get(['ownerId','pairedOrigin','workspaceTarget','queue']);const {ownerId,pairedOrigin,queue=[]}=saved,target=targetFor(saved);if(!ownerId||pairedOrigin!==target)throw new Error('Open Orbit once to pair this extension before capture.');const existing=kind==='editor'?queue.find(x=>x.kind===kind&&x.ownerId===ownerId&&x.origin===target&&x.payload.eventId===payload.eventId):queue.find(x=>x.kind===(kind==='profile'?'profile':'capture')&&x.ownerId===ownerId&&x.origin===target&&x.payload.provider===payload.provider&&x.payload.providerId===payload.providerId);if(existing&&kind!=='editor')existing.payload={...existing.payload,...payload};else if(!existing)queue.push({id:crypto.randomUUID(),kind,payload,ownerId,origin:target});if(queue.length>5000||new TextEncoder().encode(JSON.stringify(queue)).length>8_000_000)throw new Error('Capture queue is full. Capture is paused until Orbit can acknowledge queued events.');await chrome.storage.local.set({queue});}
function source(sender){try{return sender.tab&&['leetcode.com','codeforces.com'].includes(new URL(sender.tab.url).hostname);}catch{return false;}}
chrome.runtime.onConnect?.addListener(port=>{
 if(port.name!==speechPortName||!speechSender(port.sender,chrome.runtime.id)){port.disconnect();return;}
 serveSpeechPort(port,{begin:()=>{activeDirect++;},end:()=>{activeDirect--;},open:async(payload,signal)=>{
  const target=await destination(),s=await chrome.storage.local.get(['directToken','directExpiresAt','ownerId','pairedOrigin']);
  if(!s.ownerId||!s.directToken||s.directExpiresAt<=Date.now()||s.pairedOrigin!==target)return new Response(null,{status:401});
  return fetch(target+'/api/extension/device/speech',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json',Accept:'application/x-ndjson',Authorization:'Bearer '+s.directToken,'X-Orbit-Owner':s.ownerId},body:JSON.stringify(payload),signal});
 }});
});
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
 if(['capture','editor-event','profile-capture'].includes(message.type)&&source(sender)){queueExclusive(async()=>{await enqueue(message.type==='editor-event'?'editor':message.type==='profile-capture'?'profile':'capture',message.payload);}).then(()=>{respond({ok:true});queueFlush().catch(e=>chrome.storage.local.set({lastError:e.message}));},e=>{chrome.storage.local.set({lastError:e.message});respond({ok:false,error:e.message});});return true;}
 if(message.type==='capture-settings'&&source(sender)){queueExclusive(async()=>{const saved=await chrome.storage.local.get(['deviceId','ownerId','pairedOrigin','workspaceTarget','replayEnabled','leetcodeHandle','theme','directToken','directExpiresAt']);let {deviceId,ownerId}=saved;const {pairedOrigin,replayEnabled=false,leetcodeHandle,theme,directToken,directExpiresAt}=saved;if(pairedOrigin!==targetFor(saved))ownerId=undefined;if(!deviceId){deviceId=crypto.randomUUID();await chrome.storage.local.set({deviceId});}return {deviceId,ownerId,replayEnabled,leetcodeHandle,theme,directReady:Boolean(ownerId&&directToken&&directExpiresAt>Date.now()),version:chrome.runtime.getManifest().version};}).then(respond);return true;}
 if(message.type==='workspace-target'){if(!['local','hosted'].includes(message.target)||message.target==='hosted'&&!hosted){respond({ok:false});return;}exclusive(async()=>{await chrome.storage.local.set({workspaceTarget:message.target});await chrome.storage.local.remove(['ownerId','pairedOrigin','directToken','directExpiresAt','lastSyncedAt']);await destination();}).then(()=>respond({ok:true}));return true;}
 if(message.type==='bridge-preference'){chrome.storage.local.set({backgroundBridge:Boolean(message.enabled)}).then(()=>respond({ok:true}));return true;}
 if(message.type==='reconnect'){exclusive(async()=>{await chrome.storage.local.remove(['ownerId','pairedOrigin','directToken','directExpiresAt','lastSyncedAt']);await flush();}).then(()=>respond({ok:true}),e=>respond({ok:false,error:e.message}));return true;}
 if(message.type==='flush'){queueFlush().then(()=>respond({ok:true}),e=>{chrome.storage.local.set({lastError:e.message});respond({ok:false,error:e.message});});return true;}
 if(message.type==='guide-context'&&source(sender)){chrome.tabs.sendMessage(sender.tab.id,{type:'context'}).then(respond,e=>respond({error:e.message}));return true;}
 if(message.type==='guide-thread'&&source(sender)){direct('thread',message.payload).then(r=>respond(r||{ok:false,error:'Pair this version to load saved conversations.'}),e=>respond({ok:false,error:e.message}));return true;}
 if(message.type==='guide-speech'&&source(sender)){direct('speech',message.payload).then(r=>respond(r||{ok:false,error:'Pair this version to use natural voice.'}),e=>respond({ok:false,error:e.message}));return true;}
 if(message.type==='guide-voice'&&source(sender)){direct('voice',message.payload).then(r=>respond(r||{ok:false,error:'Pair this version to transcribe audio.'}),e=>respond({ok:false,error:e.message}));return true;}
 if(message.type==='guide-coach'&&source(sender)){(async()=>{const payload={...message.payload,text:message.payload.question,intent:message.payload.intent||'auto',context:message.payload.context,conversationId:message.payload.conversationId,fullSolution:Boolean(message.payload.fullSolution),requestId:message.payload.requestId||crypto.randomUUID()};const result=await direct('coaching',payload);if(result)return result;const tab=await bridgeTab();if(!tab)throw new Error('Pair this extension version once from Orbit. No tab is needed after direct pairing.');const expectedOwner=await paired(tab);return await direct('coaching',payload)||chrome.tabs.sendMessage(tab.id,{type:'relay',kind:'coaching',payload:message.payload,expectedOwner,requestId:crypto.randomUUID()});})().then(respond,e=>respond({ok:false,error:e.message}));return true;}
 if(message.type==='coach'&&sender.id===chrome.runtime.id&&!sender.tab){(async()=>{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});if(!source({tab}))throw new Error('Open a supported LeetCode or Codeforces problem to continue beside your code.');const installed=await chrome.tabs.sendMessage(tab.id,{type:'guide-version'});if(installed?.version!==chrome.runtime.getManifest().version)throw new Error('Refresh this problem page to load Orbit v'+chrome.runtime.getManifest().version+'.');const result=await chrome.tabs.sendMessage(tab.id,{type:'open-guide',question:message.payload?.question||''});if(!result?.ok)throw new Error('Refresh the problem page after reloading Orbit v0.8.');return {ok:true};})().then(respond,e=>respond({ok:false,error:/receiving end|context invalidated/i.test(e.message)?'Refresh this problem page after reloading Orbit v0.8, then try again.':e.message}));return true;}
});
async function relayTick(){
 const target=await destination(),before=await chrome.storage.local.get(['queue','ownerId','pairedOrigin']);
 // Empty queues need no pairing/page request. Keep actual uploads on the minute retry.
 if((before.queue||[]).some(item=>item.ownerId===before.ownerId&&item.origin===target))await queueFlush();
 const s=await chrome.storage.local.get(['ownerId','pairedOrigin','directToken','directExpiresAt','backgroundSyncAt','backgroundSyncOwner','backgroundSyncOrigin','syncAfterCapture']);
 if(!s.ownerId||s.pairedOrigin!==target||!s.directToken||s.directExpiresAt<=Date.now())return;
 const now=Date.now(),same=s.backgroundSyncOwner===s.ownerId&&s.backgroundSyncOrigin===target;
 const captured=s.syncAfterCapture?.ownerId===s.ownerId&&s.syncAfterCapture?.origin===target;
 const elapsed=now-Number(s.backgroundSyncAt);
 if(!captured&&same&&Number.isFinite(elapsed)&&elapsed>=0&&elapsed<20*60000)return;
 // Persist before requesting so browser restarts and offline servers do not
 // turn an idle retry into a permanent once-a-minute database wake-up.
 await chrome.storage.local.set({backgroundSyncAt:now,backgroundSyncOwner:s.ownerId,backgroundSyncOrigin:target,...(captured?{syncAfterCapture:null}:{})});
 await direct('sync',{});await chrome.storage.local.set({lastError:''});
}
chrome.alarms.create('relay',{periodInMinutes:1});chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name==='relay')return relayTick().catch(e=>chrome.storage.local.set({lastError:e.message}));});
chrome.tabs.onUpdated.addListener((id,info,tab)=>{if(info.status!=='complete'||!tab.url?.startsWith(origin+'/'))return;exclusive(async()=>{const {pendingCoach}=await chrome.storage.local.get('pendingCoach');if(pendingCoach?.tabId===id){await chrome.tabs.sendMessage(id,{type:'coach-context',payload:pendingCoach.payload});await chrome.storage.local.remove('pendingCoach');}await flush();}).catch(e=>chrome.storage.local.set({lastError:e.message}));});
