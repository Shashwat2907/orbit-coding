import * as sessionGemini from '../lib/server/session-gemini.ts';
import * as contexts from '../lib/domain/conversation-context.ts';
import * as dsaWorkspace from '../lib/domain/dsa-workspace.ts';
import * as attachments from '../lib/server/chat-attachments.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {moduleAt} from './fixtures/module-at.ts';
import * as transferContext from '../lib/server/transfer-context.ts';
import {workerStorage,workerState} from './fixtures/worker-storage.ts';
import {alice} from './fixtures/learning-storage.ts';
import * as queue from '../lib/domain/ai-queue.ts';
import * as budget from '../lib/domain/ai-budget.mjs';
import * as threads from '../lib/domain/coaching-thread.ts';
import * as contestReview from '../lib/domain/contest-review.ts';
import {addTrackedProblem} from '../lib/domain/problem-metadata.ts';
import * as chats from '../lib/domain/chat-library.ts';
import {MissingCodeError} from '../lib/server/code-unavailable.ts';
import type {Workspace} from '../lib/domain/types';
import {HttpError} from '../lib/server/http-error.ts';
const sessionKey='fixture-session-key-no-external-use';
async function fixture(configure?: (state:Workspace)=>void) {
 let authorizations=0,projections=0;
 const state=workerState(false);state.jobs=[];state.messages=[];configure?.(state);const f=await workerStorage(state);
 const contest=moduleAt<typeof import('../lib/server/contest-review.ts')>('lib/server/contest-review.ts',{
  zod:{z},'../domain/contest-review':contestReview,'./http-error':{HttpError},
  './provider-http':{providerRequest:()=>{throw new Error('Saved rated result should close this contest.');}},
 },{AbortSignal});
 const dependencies={
  './contest-review':contest,'../domain/contest-review':contestReview,'./session-gemini':sessionGemini,'../domain/conversation-context':contexts,'@/lib/domain/ai-budget.mjs':budget,'@/lib/domain/ai-queue':queue,'@/lib/domain/coaching-thread':threads,
  '@/lib/server/store':f.store,'@/lib/server/credentials':{publicState:(s:Workspace)=>{projections++;const copy=structuredClone(s);delete copy._credentials;return copy;}},
  '@/lib/server/coach':f.coach,'./chat-attachments':attachments,'@/lib/server/synchronization':f.sync,'zod':{z},
  '@/lib/server/http':{HttpError,version:z.number().int().positive(),owner:async()=>{authorizations++;return alice;},body:(r:Request)=>r.json(),json:(v:unknown)=>Response.json(v),endpoint:async(run:()=>Promise<Response>)=>{try{return await run();}catch(error){return Response.json({error:String(error)},{status:error instanceof f.store.Conflict?409:error instanceof HttpError?error.status:422});}}},
 };
 const service=moduleAt<typeof import('../lib/server/coaching-request.ts')>('lib/server/coaching-request.ts',dependencies,{AbortController,AbortSignal,ReadableStream});
 const route=moduleAt<typeof import('../app/api/coach/route.ts')>('app/api/coach/route.ts',{...dependencies,'@/lib/server/coaching-request':service,'@/lib/server/code-unavailable':{MissingCodeError}});
 const device=moduleAt<typeof import('../app/api/extension/device/[operation]/route.ts')>('app/api/extension/device/[operation]/route.ts',{...dependencies,'@/lib/server/coaching-request':service,'@/lib/server/capture-request':{},'@/lib/server/voice':{},'@/lib/server/speech':{},'@/app/api/capture/profile/route':{},'@/app/api/editor/route':{},'@/lib/domain/chat-library':{},'@/lib/server/device-access':{corsDeviceResponse:(_r:Request,response:Response)=>response},'@/lib/server/transfer-context':transferContext});
 return {...f,counts:()=>({authorizations,projections}),deviceSend:(input:Record<string,unknown>={},owner=alice)=>device.POST(new Request('http://orbit.invalid/api/extension/device/coaching',{method:'POST',headers:{'X-Orbit-Owner':owner,[sessionGemini.geminiKeyHeader]:sessionKey},body:JSON.stringify({text:'Help me reason about the boundary.',intent:'hint',...input})}),{params:Promise.resolve({operation:'coaching'})}),send:(input:Record<string,unknown>={},stream=false,key:string|null=sessionKey)=>route.POST(new Request('http://orbit.invalid/api/coach',{method:'POST',headers:{...(stream?{Accept:'application/x-ndjson'}:{}),...(key?{[sessionGemini.geminiKeyHeader]:key}:{})},body:JSON.stringify({text:'Help me reason about the boundary.',intent:'hint',...input})}))};
}
test('interactive coaching persists its allowance before inference and counts it once after saving the reply',async()=>{
 const f=await fixture();try {
  const response=await f.send();assert.equal(response.status,200);
  const s=(await f.repository.load(alice))!;assert.equal(s.aiUsage.operations?.coaching,1);assert.equal(s.jobs[0].status,'done');assert.equal(s.messages.length,2);assert.equal(s.activeCoachRequest,undefined);
 }finally{await f.close();}
});
test('quota failure leaves the interactive request durable without losing its consumed allowance',async()=>{
 const f=await fixture();try {
  f.quota();assert.equal((await f.send()).status,200);
  const s=(await f.repository.load(alice))!;assert.equal(s.aiUsage.operations?.coaching,1);assert.equal(s.jobs[0].status,'pending');assert.equal(s.jobs[0].attempts,0);assert.equal(s.messages[0].pending,true);
 }finally{await f.close();}
});
test('a late interactive reply cannot overwrite a request that another process resumed',async()=>{
 const f=await fixture();try {
  f.stateControl.onRequest=async()=>{const s=await f.store.load(alice);s.activeCoachRequest={id:'replacement',expiresAt:new Date(Date.now()+120000).toISOString()};s.jobs[0].status='done';await f.store.save(alice,s,s.revision,'Another process result');};
  assert.equal((await f.send()).status,409);
  const s=(await f.repository.load(alice))!;assert.equal(s.messages.length,1);assert.equal(s.activeCoachRequest?.id,'replacement');assert.equal(s.jobs[0].status,'done');
 }finally{await f.close();}
});

test('coaching request stores its input origin in the durable job and messages before a retry',async()=>{
 const f=await fixture();try{
  const response=await f.send({inputSource:'typed',interactionMode:'voice'});assert.equal(response.status,200);
  const saved=(await f.repository.load(alice))!;assert.equal(saved.jobs[0].payload.inputSource,'typed');assert.equal(saved.jobs[0].payload.interactionMode,'text');assert.equal(saved.messages[0].inputSource,'typed');assert.equal(saved.messages[1].interactionMode,'text');
 }finally{await f.close();}
});


test('compact device coaching returns the saved reply, validates once and replays idempotently without projecting the workspace',async()=>{
 const f=await fixture();try{
  const requestId=crypto.randomUUID(),response=await f.deviceSend({requestId,inputSource:'voice',interactionMode:'voice'}),data=await response.json() as {ok:boolean;text?:string;conversationId?:string;replyId?:string};
  assert.equal(response.status,200);assert.equal(data.ok,true);assert.equal(data.text,'Try the empty input first.');assert.equal(data.conversationId,'general');assert.deepEqual(f.counts(),{authorizations:1,projections:0});
  const saved=(await f.repository.load(alice))!,revision=saved.revision;
  assert.equal(saved.messages.at(-1)?.id,data.replyId);assert.equal(saved.messages.at(-1)?.interactionMode,'voice');assert.equal(saved.aiUsage.operations?.coaching,1);
  assert.deepEqual(await (await f.deviceSend({requestId})).json(),data);assert.equal(f.requests.length,1);assert.equal((await f.repository.load(alice))!.revision,revision);assert.equal(f.counts().projections,0);
 }finally{await f.close();}
});
test('compact coaching preserves deferred requests and rejects a changed owner or unconfirmed solution',async()=>{
 const f=await fixture();try{
  assert.equal((await f.deviceSend({},'another-owner')).status,422);
  assert.equal((await f.deviceSend({intent:'solution'})).status,422);assert.equal(f.requests.length,0);
  f.quota();const requestId=crypto.randomUUID(),response=await f.deviceSend({requestId}),pending=await response.json() as {ok:boolean;text?:string;pendingReason:string};
  assert.equal(response.status,200);assert.equal(pending.ok,true);assert.equal(pending.text,undefined);assert.match(pending.pendingReason,/quota/);assert.equal(f.counts().projections,0);
  assert.deepEqual(await (await f.deviceSend({requestId})).json(),pending);assert.equal(f.requests.length,1);const saved=(await f.repository.load(alice))!;assert.equal(saved.jobs[0].status,'pending');assert.equal(saved.messages[0].pending,true);
 }finally{await f.close();}
});


test('streaming handler sends tentative text before final save, then acknowledges the durable reply and deduplicates a retry',async()=>{
 const f=await fixture();try{
  let provider!:ReadableStreamDefaultController<Uint8Array>;
  f.stateControl.response=()=>new Response(new ReadableStream({start(c){provider=c;}}));
  const requestId=crypto.randomUUID(),response=await f.send({requestId},true);assert.match(response.headers.get('Content-Type')!,/ndjson/);
  const reader=response.body!.getReader(),encoder=new TextEncoder(),decoder=new TextDecoder();
  const first=reader.read();while(!provider)await new Promise(resolve=>setImmediate(resolve));
  provider.enqueue(encoder.encode('data: '+JSON.stringify({candidates:[{content:{parts:[{text:'Try the empty input first.'}]}}]})+'\n\n'));
  assert.equal(JSON.parse(decoder.decode((await first).value)).type,'delta');
  const during=(await f.repository.load(alice))!;assert.equal(during.messages.length,1);assert.equal(during.messages[0].pending,true);assert.equal(during.aiUsage.operations?.coaching,1);
  provider.enqueue(encoder.encode('data: {"candidates":[{"finishReason":"STOP"}]}\n\n'));provider.close();
  let rest='';for(;;){const next=await reader.read();if(next.done)break;rest+=decoder.decode(next.value);}
  const result=JSON.parse(rest);assert.equal(result.type,'result');assert.equal(result.data.messages.at(-1).text,'Try the empty input first.');
  assert.equal((await f.repository.load(alice))!.jobs[0].status,'done');assert.equal(f.requests.length,1);
  const duplicate=await (await f.send({requestId},true)).json() as {coachingResult:{duplicate:boolean;replyId:string}};assert.equal(duplicate.coachingResult.duplicate,true);assert.equal(duplicate.coachingResult.replyId,result.data.coachingResult.replyId);assert.equal(f.requests.length,1);
 }finally{await f.close();}
});
test('interrupted provider stream saves the question and allowance, never an incomplete assistant answer',async()=>{
 const f=await fixture();try{
  f.stateControl.response=()=>new Response('data: {"candidates":[{"content":{"parts":[{"text":"Unfinished answer"}]}}]}\n\n');
  const body=await (await f.send({},true)).text(),events=body.trim().split('\n').map(line=>JSON.parse(line));assert.equal(events[0].type,'delta');assert.equal(events.at(-1).type,'result');assert.equal(events.at(-1).data.coachingResult.replyId,undefined);
  const saved=(await f.repository.load(alice))!;assert.equal(saved.messages.length,1);assert.equal(saved.messages[0].pending,true);assert.equal(saved.aiUsage.operations?.coaching,1);assert.equal(saved.jobs[0].status,'failed');assert.equal(saved.activeCoachRequest,undefined);
 }finally{await f.close();}
});

test('streaming quota failures acknowledge the saved pending question without exposing text or reserving a second request',async()=>{
 const f=await fixture();try{
  f.quota();const id=crypto.randomUUID(),events=(await (await f.send({requestId:id},true)).text()).trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(events.length,1);assert.equal(events[0].type,'result');assert.match(events[0].data.coachingResult.pendingReason,/quota/);assert.equal(events[0].data.coachingResult.replyId,undefined);
  await f.send({requestId:id},true);assert.equal(f.requests.length,1);
 }finally{await f.close();}
});
test('streaming final-save conflicts emit no acknowledgement and cannot overwrite a replaced request lease',async()=>{
 const f=await fixture();try{
  f.stateControl.response=()=>new Response('data: {"candidates":[{"content":{"parts":[{"text":"Tentative"}]},"finishReason":"STOP"}]}\n\n');
  f.stateControl.onRequest=async()=>{const s=await f.store.load(alice);s.activeCoachRequest={id:'replacement',expiresAt:new Date(Date.now()+120000).toISOString()};s.jobs[0].status='done';await f.store.save(alice,s,s.revision,'Another process result');};
  const events=(await (await f.send({},true)).text()).trim().split('\n').map(line=>JSON.parse(line));assert.deepEqual(events.map(e=>e.type),['delta','error']);
  const s=(await f.repository.load(alice))!;assert.equal(s.messages.length,1);assert.equal(s.activeCoachRequest?.id,'replacement');
 }finally{await f.close();}
});

test('saved coaching previews and Chats preserve the thread when the referenced code is absent',async()=>{
 const s=workerState(false),problemUrl='https://leetcode.com/problems/example-window/';
 const conversationId='problem:leetcode:example-window';
 s.messages=[
  {id:'question',role:'user',timestamp:'2026-12-01T07:00:00Z',text:'Why did this fail?',intent:'debug',evidenceIds:[],context:{title:'Example Window',problemUrl,codeKey:'owner/old-snapshot'}},
  {id:'reply',role:'assistant',timestamp:'2026-12-01T07:00:01Z',text:'Trace an empty window.',intent:'debug',evidenceIds:[],conversationId},
 ];
 let reads=0,missing=true,recovered=false;
 const shared={
  '@/lib/server/http':{owner:async()=>alice,json:Response.json,endpoint:(run:()=>Promise<Response>)=>run()},
  '@/lib/server/store':{load:async(owner:string)=>{assert.equal(owner,alice);return s;},readCode:async(owner:string,key:string)=>{
   assert.equal(owner,alice);assert.equal(key,'owner/old-snapshot');reads++;
   if(recovered)return 'saved source';
   if(missing)throw new MissingCodeError();
   throw new Error('Storage temporarily offline');
  }},
  '@/lib/domain/conversation-context':contexts,'@/lib/domain/coaching-thread':threads,'@/lib/server/code-unavailable':{MissingCodeError},
 };
 const coach=moduleAt<typeof import('../app/api/coach/route.ts')>('app/api/coach/route.ts',{...shared,'@/lib/server/coaching-request':{}});
 const chat=moduleAt<typeof import('../app/api/chats/route.ts')>('app/api/chats/route.ts',{...shared,'@/lib/domain/conversation-context':contexts,'@/lib/domain/dsa-workspace':dsaWorkspace,'@/lib/domain/chat-library':chats,'@/lib/domain/contest-review':contestReview,'@/lib/server/credentials':{},'zod':{z}});
 const preview=await (await coach.GET(new Request('https://orbit.invalid/api/coach?message=question&snapshot=omit'))).json() as {conversationId:string;context:{id:string}[]};
 assert.equal(reads,0);
 assert.equal(preview.conversationId,conversationId);
 assert.deepEqual(preview.context.map((message:{id:string})=>message.id),['question','reply']);
 const getChat=()=>chat.GET(new Request('https://orbit.invalid/api/chats?thread='+encodeURIComponent(conversationId)));
 const detail=await (await getChat()).json() as {messages:{id:string}[];snapshot:{problemUrl:string;code?:string}};
 assert.equal(reads,1);
 assert.equal(detail.snapshot.problemUrl,problemUrl);
 assert.equal(detail.snapshot.code,undefined);
 assert.deepEqual(detail.messages.map((message:{id:string})=>message.id),['question','reply']);
 missing=false;
 await assert.rejects(getChat(),/Storage temporarily offline/);
 recovered=true;
 s.messages.push({id:'excerpt-question',role:'user',timestamp:'2026-12-01T08:00:00Z',text:'Trace this instead.',excerpt:'a single step',intent:'debug',evidenceIds:[],conversationId,context:{title:'Example Window',problemUrl}});
 const afterExcerpt=await (await getChat()).json() as {messages:{excerpt?:string}[];snapshot:{code?:string;capturedAt:string}};
 assert.equal(afterExcerpt.messages.at(-1)?.excerpt,'a single step');
 assert.equal(afterExcerpt.snapshot.code,'saved source');
 assert.equal(afterExcerpt.snapshot.capturedAt,'2026-12-01T07:00:00Z');
});

test('Chats returns only saved attempt metadata referenced by assistant messages on the requested page',async()=>{
 const s=workerState(false),conversationId='general';
 const older={id:'earlier-attempt',title:'Earlier attempt',verdict:'WRONG_ANSWER',timestamp:'2026-12-01T04:00:00Z'};
 const newer={id:'later-attempt',title:'Later solve',verdict:'Accepted',timestamp:'2026-12-01T08:00:00Z'};
 const unrelated={...newer,id:'unrelated-attempt'};
 s.attempts=[older,newer,unrelated].map(attempt=>({...attempt,provider:'leetcode',providerId:attempt.id,problemUrl:'https://leetcode.com/problems/example-window/',assistance:'Unknown',language:'cpp',codeKey:'private-code-key'}));
 const message=(id:string,second:number,role:'assistant'|'user',evidenceIds:string[])=>({
  id,role,text:'Fixture',timestamp:new Date(Date.UTC(2026,11,1,7,0,second)).toISOString(),intent:'debug',conversationId,evidenceIds,
 });
 s.messages=[
  message('old-answer',0,'assistant',[older.id,older.id,'missing']),
  ...Array.from({length:39},(_,index)=>message('question-'+index,index+1,'user',[unrelated.id])),
  message('latest-answer',40,'assistant',[newer.id]),
 ];
 const chat=moduleAt<typeof import('../app/api/chats/route.ts')>('app/api/chats/route.ts',{
  '@/lib/server/http':{owner:async()=>alice,json:Response.json,endpoint:(run:()=>Promise<Response>)=>run()},
  '@/lib/server/store':{load:async(owner:string)=>{assert.equal(owner,alice);return s;},readCode:()=>{throw new Error('Evidence must not read source code');}},
  '@/lib/domain/coaching-thread':threads,'@/lib/domain/conversation-context':contexts,'@/lib/domain/dsa-workspace':dsaWorkspace,'@/lib/domain/chat-library':chats,'@/lib/domain/contest-review':contestReview,'@/lib/server/code-unavailable':{MissingCodeError},'@/lib/server/credentials':{},'zod':{z},
 });
 async function page(before=''){
  const response=await chat.GET(new Request('https://orbit.invalid/api/chats?thread=general&attempt=unrelated-attempt'+before));
  return await response.json() as {before:string|null;attemptEvidence:Record<string,unknown>};
 }
 const latest=await page();
 assert.deepEqual(latest.attemptEvidence,{[newer.id]:{title:newer.title,verdict:newer.verdict,timestamp:newer.timestamp}});
 assert.equal(latest.before,'question-0');
 const previous=await page('&before='+latest.before);
 assert.deepEqual(previous.attemptEvidence,{[older.id]:{title:older.title,verdict:older.verdict,timestamp:older.timestamp},missing:null});
});

test('coaching saves the excerpt once and excludes automatic source from the excerpt turn',async()=>{
 const f=await fixture();
 try{
  const url='https://leetcode.com/problems/two-sum/';
  const excerpt='  left += 1;\n  total -= nums[left];';
  const context={problemUrl:url,title:'Two Sum',statement:'Find two numbers.',code:'unselected full code',visibleCode:'unselected visible code',line:10};
  const requestId=crypto.randomUUID();
  assert.equal((await f.send({requestId,excerpt,context})).status,200);
  const saved=(await f.repository.load(alice))!;
  assert.equal(saved.messages[0].excerpt,excerpt);
  assert.equal(saved.messages[0].context?.codeKey,undefined);
  assert.equal(saved.messages[1].excerpt,undefined);
  assert.equal(saved.messages[0].context?.problemUrl,url);
  assert.equal(saved.jobs[0].payload.excerpt,excerpt);
  assert.deepEqual(saved.jobs[0].payload.context,{problemUrl:url,title:'Two Sum',statement:'Find two numbers.'});
  assert.equal((await f.send({requestId,excerpt,context})).status,200);
  assert.equal(f.requests.length,1);
  assert.equal((await f.send({excerpt:'x'.repeat(threads.coachingExcerptLimit+1)})).status,422);
 }finally{await f.close();}
});

test('a screenshot reaches Gemini, stays out of stored records, and retries without duplicating the question',async()=>{
 const f=await fixture();
 try{
  const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB0sAAAAASUVORK5CYII=','base64');
  const attachment={id:crypto.randomUUID(),name:'example.png',type:'image/png',size:image.length,data:image.toString('base64')};
  const requestId=crypto.randomUUID();
  const context={problemUrl:'https://leetcode.com/problems/two-sum/',title:'Two Sum',code:'unselected source'};
  const payload={requestId,attachment,context};
  f.stateControl.onRequest=async(_kind,_signal,body)=>{
   assert.deepEqual(body?.contents.at(-1)?.parts.at(-1),{inlineData:{mimeType:'image/png',data:attachment.data}});
   assert.doesNotMatch(JSON.stringify(body),/unselected source/);
  };
  f.quota();
  assert.equal((await f.send(payload)).status,200);
  let saved=(await f.repository.load(alice))!;
  assert.equal(saved.messages.length,1);
  assert.equal(saved.messages[0].attachment?.id,attachment.id);
  assert(!JSON.stringify(saved).includes(attachment.data));
  assert(!JSON.stringify(saved).includes('unselected source'));
  f.stateControl.response=()=>Response.json({candidates:[{content:{parts:[{text:'Recovered reply.'}]}}]});
  assert.equal((await f.send(payload)).status,200);
  saved=(await f.repository.load(alice))!;
  assert.equal(saved.messages.length,2);
  assert.equal(saved.messages[1].text,'Recovered reply.');
  assert.equal(saved.jobs[0].status,'done');
  assert.equal(f.requests.length,2);
  assert.equal((await f.send(payload)).status,200);
  assert.equal(f.requests.length,2);
  assert.equal((await f.send({attachment:{...attachment,type:'application/pdf'}})).status,422);
 }finally{await f.close();}
});

test('a missing key preserves the draft before a write and a rejected key permits the same request ID to recover',async()=>{
 const f=await fixture();try{
  const requestId=crypto.randomUUID();
  assert.equal((await f.send({requestId},false,null)).status,428);
  assert.equal((await f.repository.load(alice))!.messages.length,0);
  f.stateControl.response=()=>new Response(sessionKey,{status:403});
  const rejected=await (await f.send({requestId})).text();assert.match(rejected,/403/);assert(!rejected.includes(sessionKey));
  f.stateControl.response=undefined;
  assert.equal((await f.send({requestId})).status,200);
  const saved=(await f.repository.load(alice))!;
  assert.equal(saved.messages.length,2);assert.equal(saved.jobs.length,1);assert.equal(saved.jobs[0].status,'done');
  assert(!JSON.stringify(saved).includes(sessionKey));
 }finally{await f.close();}
});

test('coaching redacts a key echoed in consecutive provider events before streaming or saving it',async()=>{
 const f=await fixture();try{
  const event=(text:string,finishReason?:string)=>'data: '+JSON.stringify({candidates:[{content:{parts:[{text}]},finishReason}]})+'\n\n';
  f.stateControl.response=()=>new Response(event('Prefix '+sessionKey.slice(0,10))+event(sessionKey.slice(10)+' suffix','STOP'));
  const raw=await (await f.send({},true)).text();assert(!raw.includes(sessionKey));
  const events=raw.trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(events.filter(event=>event.type==='delta').map(event=>event.text).join(''),'Prefix [private] suffix');
  assert.equal((await f.repository.load(alice))!.messages.at(-1)?.text,'Prefix [private] suffix');
 }finally{await f.close();}
});

test('the selected contest attempt is owner scoped, bounded and source is opt in per turn',async()=>{
 const id='codeforces:90001',key=threads.contestChatKey(id),url='https://codeforces.com/contest/90001/problem/B';
 const f=await fixture(state=>{
  state.connections.find(connection=>connection.id==='codeforces')!.data={contests:[
   {id,provider:'codeforces',title:'Round fixture',timestamp:'2026-01-01T04:00:00Z',rank:5,rating:1800,previousRating:1600},
  ]};
  const {problem}=addTrackedProblem(state,{url,title:'Selected problem'},null);
  problem.statement='SELECTEDSTATEMENT';problem.notes='PRIVATEPROBLEMNOTES';
  state.contestReviews={[id]:{goal:'PRIVATEGOAL',reflection:'PRIVATEREFLECTION',version:1,updatedAt:'2026-01-01T05:00:00Z'}};
  state.attempts=[{id:'chosen',provider:'codeforces',providerId:'1',problemUrl:url,title:'Selected problem',language:'cpp',codeKey:'owner/selected',
   timestamp:'2026-01-01T02:00:00Z',verdict:'WRONG_ANSWER',assistance:'Unknown',
   codeforcesParticipation:{contestId:90001,type:'CONTESTANT',source:'codeforces-api'}}];
  state.messages=[{id:'other',role:'user',text:'OTHERTHREADSECRET',timestamp:'2026-01-01T04:00:00Z',conversationId:'general',intent:'hint',evidenceIds:[]}];
 });
 try{
  const current=()=>f.repository.load(alice);
  const revision=(await current())!.revision;
  const selected={conversationId:key,contestReview:{id,attemptId:'chosen',includeSource:false}};
  assert.equal((await f.send({...selected,contestReview:{...selected.contestReview,attemptId:'foreign'}})).status,422);
  assert.equal((await f.send({...selected,includeContext:false})).status,400);
  assert.equal((await current())!.revision,revision);
  assert.equal(f.requests.length,0);
  const requests:string[]=[];
  f.stateControl.onRequest=async(_kind,_signal,body)=>{requests.push(JSON.stringify(body));};
  assert.equal((await f.send({...selected,text:'FIRSTAPPROACH',context:{problemUrl:'https://leetcode.com/problems/other/',code:'UNRELATEDEDITOR'}})).status,200);
  assert.match(requests[0],/SELECTEDSTATEMENT/);
  assert.match(requests[0],/WRONG_ANSWER/);
  assert.doesNotMatch(requests[0],/int sum|PRIVATE|UNRELATEDEDITOR|OTHERTHREADSECRET|owner\/selected/);
  assert.equal((await f.send({...selected,text:'SOURCETURN',contestReview:{...selected.contestReview,includeSource:true}})).status,200);
  assert.match(requests[1],/int sum/);
  assert.match(requests[1],/FIRSTAPPROACH/);
  assert.equal((await f.send({...selected,text:'FOLLOWUPTURN'})).status,200);
  assert.match(requests[2],/FIRSTAPPROACH/);
  assert.doesNotMatch(requests[2],/SOURCETURN|int sum/);
  assert.equal((await f.send({conversationId:key,text:'UNRELATEDTURN'})).status,200);
  assert.doesNotMatch(requests[3],/SELECTEDSTATEMENT|WRONG_ANSWER|FIRSTAPPROACH|FOLLOWUPTURN/);
  const solved=(await current())!;
  solved.attempts.push({...solved.attempts[0],id:'later',providerId:'2',verdict:'OK',timestamp:'2026-01-02T02:00:00Z',
   codeforcesParticipation:{contestId:90001,type:'PRACTICE',source:'codeforces-api'}});
  await f.store.save(alice,solved,solved.revision,'Recorded later accepted solve');
  const latest=(await current())!.revision;
  assert.equal((await f.send(selected)).status,422);
  assert.equal((await current())!.revision,latest);
  assert.equal(f.requests.length,4);
 }finally{await f.close();}
});
