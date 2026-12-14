import * as learningProfile from '../lib/domain/learning-profile.ts';
import * as sessionGemini from '../lib/server/session-gemini.ts';
import * as contexts from '../lib/domain/conversation-context.ts';
import * as dsaWorkspace from '../lib/domain/dsa-workspace.ts';
import * as speechStreaming from '../lib/server/speech-stream.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {moduleAt} from './fixtures/module-at.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import * as budget from '../lib/domain/ai-budget.mjs';
import * as audio from '../lib/domain/speech-audio.mjs';
const key='fixture-session-key-no-external-use';
const {redact}=moduleAt<typeof import('../lib/server/coach.ts')>('lib/server/coach.ts',{'../domain/conversation-context':contexts,'./coaching-stream':{},'../domain/dsa-workspace':dsaWorkspace,'../domain/coaching-attempts':{},'./code-unavailable':{},'../domain/coaching-thread':{},'../domain/coaching-changes':{},'../domain/problem-history':{},'../domain/editor-context':{},'./gemini':{},'./session-gemini':sessionGemini,'../domain/learning-profile':learningProfile,'./credentials':{},'./store':{},'../domain/ai-queue':{},'../domain/ai-budget.mjs':budget});
import type {Workspace} from '../lib/domain/types';

function fixture(options:{conflict?:boolean;revoke?:boolean;quota?:boolean;model?:string;response?:()=>Response}={}){
 let saved=initialWorkspace(),loads=0,writes=0,requests=0,discoveries=0;
 saved.settings.aiConsent=true;saved._credentials={GEMINI_API_KEY:'sealed-fixture'};saved.identity={name:'Private Learner',username:'fixture',handles:{leetcode:'PrivateHandle'}} as Workspace['identity'];
 class Conflict extends Error{};
 const service=moduleAt<typeof import('../lib/server/speech.ts')>('lib/server/speech.ts',{
  './speech-stream':speechStreaming,zod:{z},'../domain/ai-budget.mjs':budget,'./session-gemini':sessionGemini,'./http':{body:(r:Request)=>r.json(),json:Response.json},'./coach':{redact},'../domain/speech-audio.mjs':audio,
  './store':{Conflict,load:async()=>{loads++;return structuredClone(saved);},save:async(_owner:string,s:Workspace,revision:number)=>{
   writes++;assert.equal(revision,saved.revision);
   if(options.conflict&&writes===1){saved.revision++;if(options.revoke)saved.settings.aiConsent=false;throw new Conflict('Concurrent edit.');}
   saved=structuredClone(s);saved.revision++;return saved;
  }},
 },{AbortSignal,AbortController,ReadableStream,fetch:async(_url:string,request:RequestInit)=>{
  assert.equal(new Headers(request.headers).get('x-goog-api-key'),key);
  if(_url.includes('/models?')){discoveries++;return Response.json({models:[{name:'models/'+(options.model||'gemini-2.5-flash-preview-tts')}]});}
  requests++;assert.equal(saved.aiUsage.operations?.speech,1,'Allowance is committed before the external call.');assert.equal(saved.settings.aiConsent,true);
  const body=JSON.parse(String(request.body));assert.doesNotMatch(JSON.stringify(body),/Private Learner|PrivateHandle/);
  if(options.response)return options.response();
  return Response.json({candidates:[{content:{parts:[{inlineData:{mimeType:'audio/L16;codec=pcm;rate=24000',data:'AAAAAA=='}}]}}]},{status:options.quota?429:200});
 }});
 return {service,state:()=>saved,counts:()=>({loads,writes,requests,discoveries})};
}
test('natural voice reserves from its initial workspace read, redacts identity and returns playable audio',async()=>{
 const f=fixture(),result=await f.service.synthesize('owner',{text:'Private Learner, check PrivateHandle.'},key);
 assert.equal(result.ok,true);assert('mimeType' in result);assert.equal(result.mimeType,'audio/wav');assert.deepEqual(f.counts(),{loads:1,writes:1,requests:1,discoveries:1});
});
test('natural voice reloads on a concurrent write without double counting its allowance',async()=>{
 const f=fixture({conflict:true});await f.service.synthesize('owner',{text:'Check the boundary.'},key);assert.deepEqual(f.counts(),{loads:2,writes:2,requests:1,discoveries:1});assert.equal(f.state().aiUsage.operations?.speech,1);
});
test('natural voice stops if consent changes during preparation or if the quota blocks it',async()=>{
 const revoked=fixture({conflict:true,revoke:true});await assert.rejects(revoked.service.synthesize('owner',{text:'Check the boundary.'},key),/settings changed/);assert.equal(revoked.counts().requests,0);assert.equal(revoked.state().aiUsage.operations?.speech,undefined);
 const quota=fixture({quota:true});await assert.rejects(quota.service.synthesize('owner',{text:'Check the boundary.'},key),/quota/);assert.equal(quota.state().aiUsage.operations?.speech,1);
});
test('voice warmup does not reserve a turn or generate audio',async()=>{
 const f=fixture();assert.equal((await f.service.synthesize('owner',{prepare:true},key)).ready,true);assert.deepEqual(f.counts(),{loads:1,writes:0,requests:0,discoveries:1});
});


test('streamed speech reserves once before inference and forwards first audio before provider completion',async()=>{
 let provider!:ReadableStreamDefaultController<Uint8Array>;
 const f=fixture({model:'gemini-3.8-flash-lite-tts',response:()=>new Response(new ReadableStream({start(c){provider=c;}}))});
 const response=await f.service.streamSpeech('owner',{text:'Private Learner, trace the boundary.'},key),reader=response.body!.getReader(),encoder=new TextEncoder(),decoder=new TextDecoder();assert.match(response.headers.get('Content-Type')!,/ndjson/);
 const first=reader.read();while(!provider)await new Promise(resolve=>setImmediate(resolve));
 provider.enqueue(encoder.encode('data: {"event_type":"step.delta","delta":{"type":"audio","data":"AAAAAA=="}}\n\n'));
 const audio=JSON.parse(decoder.decode((await first).value));assert.equal(audio.type,'audio');assert.equal(audio.sampleRate,24000);assert.equal(f.state().aiUsage.operations?.speech,1);
 provider.enqueue(encoder.encode('data: {"event_type":"interaction.completed","interaction":{"status":"completed"}}\n\n'));provider.close();
 let rest='';for(;;){const next=await reader.read();if(next.done)break;rest+=decoder.decode(next.value);}assert.equal(JSON.parse(rest).type,'done');assert.deepEqual(f.counts(),{loads:1,writes:1,requests:1,discoveries:1});
});
test('older selected speech models keep one JSON recording request even when the website opts into streaming',async()=>{
 const f=fixture(),r=await f.service.streamSpeech('owner',{text:'The saved answer.'},key),result=await r.json() as {ok:boolean;mimeType:string};assert.equal(result.ok,true);assert.equal(result.mimeType,'audio/wav');assert.match(r.headers.get('Content-Type')!,/json/);assert.equal(f.counts().requests,1);
});
test('a streamed quota response never emits audio or retries another model, and interrupted streams have no done event',async()=>{
 const q=fixture({model:'gemini-3.8-flash-lite-tts',quota:true}),text=await (await q.service.streamSpeech('owner',{text:'Saved answer.'},key)).text();assert.match(text,/quota/);assert.doesNotMatch(text,/"type":"audio"|"type":"done"/);assert.equal(q.counts().requests,1);assert.equal(q.state().aiUsage.operations?.speech,1);
 const f=fixture({model:'gemini-3.8-flash-lite-tts',response:()=>new Response('data: {"event_type":"step.delta","delta":{"type":"audio","data":"AAAAAA=="}}\n\n')});const events=(await (await f.service.streamSpeech('owner',{text:'Saved answer.'},key)).text()).trim().split('\n').map(line=>JSON.parse(line));assert.deepEqual(events.map(e=>e.type),['audio','error']);assert.equal(f.counts().requests,1);
});
test('cancelled voice setup and revoked consent cannot launch a speech generation request',async()=>{
 const f=fixture({model:'gemini-3.8-flash-lite-tts'}),abort=new AbortController();abort.abort();await assert.rejects(f.service.streamSpeech('owner',{text:'Saved answer.'},key,abort.signal));assert.equal(f.counts().requests,0);assert.equal(f.counts().writes,0);
 const revoked=fixture({model:'gemini-3.8-flash-lite-tts',conflict:true,revoke:true});await assert.rejects(revoked.service.streamSpeech('owner',{text:'Saved answer.'},key),/settings changed/);assert.equal(revoked.counts().requests,0);
});


test('cancelling a streamed HTTP response aborts provider inference without refunding or repeating its reservation',async()=>{
 let providerSignal:AbortSignal|undefined,started!:()=>void;const requested=new Promise<void>(resolve=>started=resolve);
 let calls=0,writes=0;const s=initialWorkspace();s.settings.aiConsent=true;
 const service=moduleAt<typeof import('../lib/server/speech.ts')>('lib/server/speech.ts',{
  './speech-stream':speechStreaming,zod:{z},'../domain/ai-budget.mjs':budget,'./session-gemini':sessionGemini,'./http':{body:(r:Request)=>r.json(),json:Response.json},'./coach':{redact},'../domain/speech-audio.mjs':audio,
  './store':{Conflict:class extends Error{},load:async()=>structuredClone(s),save:async()=>{writes++;}},
 },{AbortSignal,AbortController,ReadableStream,fetch:async(_url:string,request:RequestInit)=>{if(_url.includes('/models?'))return Response.json({models:[{name:'models/gemini-3.8-flash-lite-tts'}]});calls++;providerSignal=request.signal!;return new Response(new ReadableStream({start(controller){providerSignal!.addEventListener('abort',()=>controller.error(new Error('Aborted')),{once:true});started();}}));}});
 const response=await service.streamSpeech('owner',{text:'Saved answer.'},key);await requested;await response.body!.cancel();assert(providerSignal!.aborted);assert.equal(calls,1);assert.equal(writes,1);
});
