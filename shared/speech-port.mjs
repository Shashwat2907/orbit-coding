import {speechChunks} from './pcm-voice.mjs';

export const speechPortName='orbit-speech-v1';
const unavailable='Natural voice could not connect. Your reply is saved in text.';
const interrupted='The voice connection was interrupted. Your reply is saved in text.';
const aborted=()=>new DOMException('Voice cancelled.','AbortError');
function pcm(value){
 if(value?.sampleRate!==24000||value.format!=='s16le'||typeof value.data!=='string'||!value.data.length||value.data.length>2000000||value.data.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(value.data))throw Error(interrupted);
 const length=atob(value.data).length;if(length%2)throw Error(interrupted);return length;
}
export function speechSender(sender,id){
 try{const page=new URL(sender.url),tab=new URL(sender.tab.url);return sender.id===id&&sender.frameId===0&&page.protocol==='https:'&&['leetcode.com','codeforces.com'].includes(page.hostname)&&page.origin===tab.origin&&!page.port;}catch{return false;}
}

// A pull buys exactly one bounded message. Credentials and destination selection
// stay in the worker; neither is accepted from or returned to the coding page.
export function serveSpeechPort(port,{open,begin=()=>{},end=()=>{},timeout=65000,heartbeat=15000}){
 const controller=new AbortController();let closed=false,started=false,working=false,credit=false,waiting=null,response,iterator,total=0;
 const deadline=setTimeout(()=>fail(interrupted),timeout),pulse=setInterval(()=>{if(!closed)post({type:'ping'});},heartbeat);
 function post(value){if(closed)return;try{port.postMessage(value);}catch{finish();}}
 function finish(){if(closed)return;closed=true;clearTimeout(deadline);clearInterval(pulse);controller.abort();waiting?.reject(aborted());waiting=null;port.onMessage.removeListener(message);port.onDisconnect.removeListener(disconnect);void iterator?.return?.().catch(()=>{});void response?.body?.cancel().catch(()=>{});if(working){working=false;end();}}
 function fail(error){post({type:'error',error});finish();}
 function disconnect(){finish();}
 function pull(){if(controller.signal.aborted)return Promise.reject(aborted());if(credit){credit=false;return Promise.resolve();}return new Promise((resolve,reject)=>{waiting={resolve,reject};});}
 async function run(text){
  working=true;begin();
  try{
   response=await open({text},controller.signal);if(closed){void response.body?.cancel().catch(()=>{});return;}
   if(!response.ok){fail(response.status===401||response.status===403?'Pair this extension with signed-in Orbit to use natural voice.':response.status===429?'Natural voice quota is temporarily unavailable. Your reply is saved in text.':unavailable);return;}
   if(!response.headers.get('Content-Type')?.startsWith('application/x-ndjson')){
    const value=await response.json();if(closed)return;
    if(!value?.ok||value.mimeType!=='audio/wav'||typeof value.data!=='string'||value.data.length>12000100||!value.data.length||!/^[A-Za-z0-9+/]*={0,2}$/.test(value.data))throw Error(unavailable);
    post({type:'recording',data:value.data,mimeType:'audio/wav'});finish();return;
   }
   iterator=speechChunks(response,controller.signal);post({type:'ready'});
   while(!closed){
    await pull();const part=await iterator.next();if(closed)return;
    if(part.done){post({type:'done'});finish();return;}
    total+=pcm(part.value);if(total>9000000)throw Error(interrupted);
    // 64,000 base64 characters decode to an even number of PCM bytes. Keep
    // messages small on all browsers without splitting a signed 16-bit sample.
    for(let offset=0;offset<part.value.data.length;offset+=64000){
     if(offset)await pull();if(closed)return;
     post({type:'audio',data:part.value.data.slice(offset,offset+64000),sampleRate:24000,format:'s16le'});
    }
   }
  }catch{if(!closed)fail(unavailable);}finally{finish();}
 }
 function message(value){
  if(closed)return;
  if(value?.type==='pong')return;
  if(value?.type==='start'&&!started&&typeof value.text==='string'&&value.text.trim().length&&value.text.length<=4000&&Object.keys(value).every(key=>['type','text'].includes(key))){started=true;void run(value.text.trim());return;}
  if(value?.type==='pull'&&started&&!credit){if(waiting){const wait=waiting;waiting=null;wait.resolve();}else credit=true;return;}
  fail(interrupted);
 }
 port.onMessage.addListener(message);port.onDisconnect.addListener(disconnect);
 return finish;
}

export function requestPortSpeech(runtime,payload,signal){
 if(signal?.aborted)return Promise.reject(aborted());
 return new Promise((resolve,reject)=>{
  let port,closed=false,ready=false,pending=null,failure=null,total=0;
  const deadline=setTimeout(()=>finish(Error(interrupted)),70000);
  function post(value){try{port.postMessage(value);}catch{finish(Error(interrupted));}}
  function finish(error){
   if(closed)return;closed=true;failure=error||null;clearTimeout(deadline);signal?.removeEventListener('abort',cancel);
   port?.onMessage.removeListener(message);port?.onDisconnect.removeListener(disconnect);try{port?.disconnect();}catch{}
   if(!ready)reject(error||Error(interrupted));
   if(pending){const wait=pending;pending=null;if(error)wait.reject(error);else wait.resolve({done:true});}
  }
  function cancel(){finish(aborted());}
  function disconnect(){finish(Error(interrupted));}
  const chunks={
   [Symbol.asyncIterator](){return this;},
   next(){
    if(closed)return failure?Promise.reject(failure):Promise.resolve({done:true});
    if(pending){finish(Error(interrupted));return Promise.reject(Error(interrupted));}
    return new Promise((resolve,reject)=>{pending={resolve,reject};post({type:'pull'});});
   },
   return(){finish();return Promise.resolve({done:true});},
  };
  function message(value){
   if(closed)return;
   if(value?.type==='ping'){post({type:'pong'});return;}
   if(value?.type==='error'){finish(Error(typeof value.error==='string'&&value.error.length<=300?value.error:unavailable));return;}
   if(value?.type==='ready'&&!ready){ready=true;resolve({ok:true,audioStream:chunks});return;}
   if(value?.type==='recording'&&!ready&&value.mimeType==='audio/wav'&&typeof value.data==='string'&&value.data.length<=12000100){ready=true;resolve({ok:true,mimeType:'audio/wav',data:value.data});finish();return;}
   if(value?.type==='done'&&ready&&pending){finish();return;}
   if(value?.type==='audio'&&ready&&pending){
    try{total+=pcm(value);if(value.data.length>64000||total>9000000)throw Error(interrupted);}catch{finish(Error(interrupted));return;}
    const wait=pending;pending=null;wait.resolve({done:false,value:{data:value.data,sampleRate:24000,format:'s16le'}});return;
   }
   finish(Error(interrupted));
  }
  try{port=runtime.connect({name:speechPortName});port.onMessage.addListener(message);port.onDisconnect.addListener(disconnect);signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted){cancel();return;}post({type:'start',text:payload.text});}catch{finish(Error(unavailable));}
 });
}
