import * as contexts from '../lib/domain/conversation-context.ts';
import * as stream from '../lib/client/coaching-stream.ts';
import * as attachments from '../lib/client/chat-attachments.ts';
import * as chatLibrary from '../lib/domain/chat-library.ts';
import * as coaching from '../lib/domain/coaching-thread.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleAt} from './fixtures/module-at.ts';
import type {ChatHandoff} from '../components/CommandWorkspace';
import * as drafts from '../lib/client/workspace-drafts.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import type {Workspace} from '../lib/domain/types.ts';
type Props=Record<string,unknown>&{children?:unknown;onClick?:(e?:unknown)=>unknown;onChange?:(e:{target:{value:string}})=>void;onSubmit?:(e:{preventDefault:()=>void})=>unknown};type Element={type:unknown;props:Props};
type Reply={ok:boolean;status?:number;json:()=>Promise<unknown>};
function deferred<T>(){let resolve!:(v:T)=>void;const promise=new Promise<T>(r=>{resolve=r;});return {promise,resolve};}
function harness(store=drafts.createWorkspaceDraftStore(),thread='chat:a',network?:(input:string)=>Promise<Reply>){
 const slots:unknown[]=[],effects:{deps?:unknown[];cleanup?:()=>void}[]=[],pending=new Map<number,()=>void>(),timers=new Map<number,()=>void>(),sends:{payload:Record<string,unknown>;progress?:{onText:(text:string)=>void};reply:ReturnType<typeof deferred<Workspace|null>>}[]=[];
 let cursor=0,dirty=false,timer=0,tree:Element;const location={href:'https://orbit.invalid/?view=chats&chat='+encodeURIComponent(thread)};
 const react={useSyncExternalStore:(_s:unknown,get:()=>unknown)=>get(),useState:(initial:unknown)=>{const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],(v:unknown)=>{const next=typeof v==='function'?v(slots[i]):v;if(!Object.is(next,slots[i])){slots[i]=next;dirty=true;}}];},useRef:(initial:unknown)=>{const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i];},useEffect:(effect:()=>void|(()=>void),deps?:unknown[])=>{const i=cursor++,old=effects[i];if(!old||!deps||!old.deps||deps.some((v,j)=>!Object.is(v,old.deps![j]))){old?.cleanup?.();effects[i]={deps};pending.set(i,()=>{effects[i].cleanup=effect()||undefined;});}}};
 const reactHooks={...react,useLayoutEffect:react.useEffect};
 const jsx=(type:unknown,props:Props)=>({type,props});
 const component=moduleAt<{default:(p:Record<string,unknown>)=>Element}>('components/ChatsWorkspace.tsx',{react:reactHooks,'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'fragment'},'@/lib/domain/conversation-context':contexts,'@/lib/client/coaching-stream':stream,'@/lib/client/gemini-session':{useGeminiSession:()=>true,geminiSessionHeaders:()=>({})},'./Dialog':{default:'dialog'},'@base-ui/react/collapsible':{Collapsible:{Root:'details',Trigger:'summary',Panel:'section'}},'lucide-react':Object.fromEntries(['ArrowUp','ArrowUpRight','MessageSquare','Mic','AudioLines','Plus','Pencil','Search','ChevronLeft','ChevronDown','ArrowDown','Code2','RefreshCw','FlaskConical','Check','ShieldCheck'].map(k=>[k,k])),'@/lib/client/workspace-drafts':drafts,'@/lib/domain/coaching-thread':coaching,'@/lib/domain/chat-library':chatLibrary,'./LearningResponse':{default:'response'},'@/lib/client/chat-attachments':attachments,'./ChatAttachment':{AttachmentPreview:'preview',SavedAttachment:'attachment'},'./Orby':{default:'orby',OrbyMark:'mark'},'./PlatformIcon':{default:'icon'},'@/shared/voice-call.mjs':{voiceCall:()=>{}},'@/shared/natural-voice.mjs':{},'@/shared/voice-feedback.mjs':{voiceFeedback:()=>{}},'@/shared/voice-session.mjs':{},'@/shared/learning-response.mjs':{spokenResponse:(s:string)=>s}},{AbortController,location,history:{replaceState:(_a:unknown,_b:unknown,url:URL)=>{location.href=String(url);}},requestAnimationFrame:()=>1,matchMedia:()=>({matches:false,addEventListener:()=>{},removeEventListener:()=>{}}),ResizeObserver:class{observe(){}disconnect(){}},setTimeout:(fn:()=>void)=>{timers.set(++timer,fn);return timer;},clearTimeout:(id:number)=>timers.delete(id),fetch:async(input:string)=>{if(network)return network(input);const q=new URL(input,'https://orbit.invalid').searchParams,key=q.get('thread');if(key)return {ok:true,json:async()=>({title:key==='chat:a'?'Alpha':'Beta',messages:[],before:null})};return {ok:true,json:async()=>({chats:[{id:'chat:a',title:'Alpha',preview:'A message',updatedAt:'2026-11-05T10:00:00Z',count:1},{id:'chat:b',title:'Beta',preview:'B message',updatedAt:'2026-11-05T10:00:00Z',count:1}],next:null})};}}).default;
 const s=initialWorkspace();s.settings.aiConsent=true;s.connections.find(c=>c.id==='gemini')!.lastSync='2026-11-05T10:00:00Z';
 const props={s,draftStore:store,handoffs:undefined as ReadonlyMap<string,ChatHandoff>|undefined,configure:()=>{},mutate:async(_path:string,payload:Record<string,unknown>,_method?:string,progress?:{onText:(text:string)=>void})=>{const reply=deferred<Workspace|null>();sends.push({payload,reply,progress});return reply.promise;}};
 const render=()=>{let cycles=0;do{dirty=false;cursor=0;tree=component(props);const run=[...pending.values()];pending.clear();run.forEach(fn=>fn());if(++cycles>20)throw Error('Unstable render');}while(dirty);};
 const nodes=(v:unknown=tree):Element[]=>Array.isArray(v)?v.flatMap(x=>nodes(x??null)):v&&typeof v==='object'&&'props' in v?[v as Element,...nodes((v as Element).props.children??null)]:[];
 const text=(v:unknown=tree):string=>Array.isArray(v)?v.map(x=>text(x??null)).join(' '):v&&typeof v==='object'&&'props' in v?text((v as Element).props.children??null):typeof v==='string'||typeof v==='number'?String(v):'';
 const find=(fn:(e:Element)=>boolean)=>{const e=nodes().find(fn);assert.ok(e,'Expected chat control');return e;};
 const edit=(value:string)=>{find(e=>e.type==='textarea'&&e.props['aria-label']==='Message Orby').props.onChange!({target:{value}});render();};
 const settle=async()=>{for(let i=0;i<24;i++)await Promise.resolve();render();};
 const tick=()=>{const run=[...timers.values()];timers.clear();run.forEach(fn=>fn());render();};
 const choose=(name:string)=>{find(e=>e.type==='button'&&e.props.className==='room-chat-row'&&text(e).includes(name)).props.onClick!({currentTarget:{focus:()=>{}}});render();};
 const send=()=>{find(e=>e.type==='form'&&e.props.className==='room-compose').props.onSubmit!({preventDefault:()=>{}});render();};
 const ack=async(index=0)=>{sends[index].reply.resolve({...s,messages:[{id:'reply',role:'assistant',text:'Saved reply',timestamp:'2026-11-05T10:00:00Z',intent:'discuss',evidenceIds:[]}],coachingResult:{replyId:'reply'}} as Workspace);await settle();};
 render();tick();return {store,props,render,settle,tick,edit,choose,send,sends,ack,text,find,location,draft:()=>find(e=>e.type==='textarea'&&e.props['aria-label']==='Message Orby').props.value,dispose:()=>effects.forEach(e=>e?.cleanup?.())};
}
test('chat drafts stay with their thread across selection and component unmount',async()=>{
 const store=drafts.createWorkspaceDraftStore(),h=harness(store);await h.settle();h.edit('Alpha draft');h.choose('Beta');await h.settle();h.edit('Beta draft');h.choose('Alpha');await h.settle();assert.equal(h.draft(),'Alpha draft');h.dispose();const reopened=harness(store,'chat:b');await reopened.settle();assert.equal(reopened.draft(),'Beta draft');reopened.dispose();
});
test('quick ask can continue an unsent problem thread and retry its original request',async()=>{
 const store=drafts.createWorkspaceDraftStore(),key='problem:leetcode:two-sum',question='What does the map track?';
 const signature=drafts.coachingSendSignature({text:question,inputSource:'typed',conversationId:key,interactionMode:'text',fullSolution:false});
 const requestId=store.beginSend(key,signature)!;store.finishSend(key,requestId,false);store.carryChat(key,question,'typed');
 const h=harness(store,'chat:a',async input=>{
  const thread=new URL(input,'https://orbit.invalid').searchParams.get('thread');
  if(thread)return {ok:false,status:404,json:async()=>({error:'Not found'})};
  return {ok:true,json:async()=>({chats:[],next:null})};
 });
 h.location.href='https://orbit.invalid/?view=chats&chat='+encodeURIComponent(key);
 h.props.handoffs=new Map([[key,{key,draft:'',source:'typed',includeContext:true,context:{problemUrl:'https://leetcode.com/problems/two-sum/',title:'Two Sum'}}]]);
 h.render();await h.settle();assert.equal(h.draft(),question);h.send();assert.equal(h.sends[0].payload.requestId,requestId);
 assert.equal(h.sends[0].payload.conversationId,key);assert.equal((h.sends[0].payload.context as {title:string}).title,'Two Sum');
 await h.ack();h.dispose();
});
test('successful slow sends preserve later typed text and the other thread draft',async()=>{
 const h=harness();await h.settle();h.edit('Sent question');h.send();h.edit('Next question');h.store.setChat('chat:b','Other thread');await h.ack();assert.equal(h.draft(),'Next question');assert.equal(h.store.chat('chat:b')?.text,'Other thread');assert.equal(h.store.pending(),false);h.dispose();
});
test('failed send retries retain text and reuse the original request ID',async()=>{
 const h=harness();await h.settle();h.edit('Retry this question');h.send();h.sends[0].reply.resolve(null);await h.settle();assert.equal(h.draft(),'Retry this question');assert.match(h.text(),/draft is preserved/);h.send();assert.equal(h.sends[1].payload.requestId,h.sends[0].payload.requestId);await h.ack(1);assert.equal(h.draft(),'');h.dispose();
});
test('a fast second submit cannot create a second request before React rerenders',async()=>{
 const h=harness();await h.settle();h.edit('One question');const form=h.find(e=>e.type==='form'&&e.props.className==='room-compose');form.props.onSubmit!({preventDefault:()=>{}});form.props.onSubmit!({preventDefault:()=>{}});assert.equal(h.sends.length,1);await h.ack();h.dispose();
});
test('switching threads during a send preserves the selected composer and clears only the sent draft',async()=>{
 const h=harness();await h.settle();h.edit('Alpha question');h.send();h.choose('Beta');await h.settle();h.edit('Beta follow-up');assert.match(h.text(),/Another conversation is sending/);await h.ack();assert.equal(h.draft(),'Beta follow-up');assert.equal(h.store.chat('chat:a'),undefined);assert.doesNotMatch(h.text(),/Question saved; answer pending/);h.dispose();
});
test('an acknowledgement after leaving Chats still updates the shared draft safely',async()=>{
 const store=drafts.createWorkspaceDraftStore(),h=harness(store);await h.settle();h.edit('Sent before leaving');h.send();h.dispose();store.setChat('chat:a','Edited after returning');await h.ack();const returned=harness(store);await returned.settle();assert.equal(returned.draft(),'Edited after returning');assert.equal(store.pending(),false);returned.dispose();
});
test('changing text after a failed send starts a new request and keeps typed input attribution',async()=>{
 const h=harness();await h.settle();h.edit('First');h.send();h.sends[0].reply.resolve(null);await h.settle();h.edit('Changed');h.send();assert.notEqual(h.sends[1].payload.requestId,h.sends[0].payload.requestId);assert.equal(h.sends[1].payload.inputSource,'typed');assert.equal(h.sends[1].payload.interactionMode,'text');await h.ack(1);h.dispose();
});

test('an unchanged failed question retains its request identity after remount',async()=>{
 const store=drafts.createWorkspaceDraftStore(),a=harness(store);await a.settle();a.edit('Retry after returning');a.send();a.sends[0].reply.resolve(null);await a.settle();const original=a.sends[0].payload.requestId;a.dispose();const b=harness(store);await b.settle();b.send();assert.equal(b.sends[0].payload.requestId,original);await b.ack();b.dispose();
});
test('new search results cannot be replaced by an older delayed library response',async()=>{
 const reads:ReturnType<typeof deferred<Reply>>[]=[];const h=harness(undefined,'chat:a',async input=>{const q=new URL(input,'https://orbit.invalid').searchParams;if(q.has('thread'))return {ok:true,json:async()=>({title:'Alpha',messages:[],before:null})};const r=deferred<Reply>();reads.push(r);return r.promise;});await h.settle();h.find(e=>e.props['aria-label']==='Search saved conversations').props.onChange!({target:{value:'new'}});h.render();assert.doesNotMatch(h.text(),/Old library/);h.tick();reads[1].resolve({ok:true,json:async()=>({chats:[{id:'chat:b',title:'New library',preview:'New',updatedAt:'2026-11-05T10:00:00Z',count:1}],next:null})});await h.settle();reads[0].resolve({ok:true,json:async()=>({chats:[{id:'chat:c',title:'Old library',preview:'Old',updatedAt:'2026-11-05T10:00:00Z',count:1}],next:null})});await h.settle();assert.match(h.text(),/New library/);assert.doesNotMatch(h.text(),/Old library/);h.dispose();
});

test('refreshing captured context does not duplicate an unchanged unacknowledged question',async()=>{
 let code='First snapshot';const h=harness(undefined,'chat:a',async input=>new URL(input,'https://orbit.invalid').searchParams.has('thread')?{ok:true,json:async()=>({title:'Alpha',messages:[],before:null,snapshot:{problemUrl:'https://leetcode.com/problems/two-sum/',code}})}:{ok:true,json:async()=>({chats:[],next:null})});await h.settle();h.edit('Same question');h.send();h.sends[0].reply.resolve(null);await h.settle();code='Newer snapshot';h.props.s={...h.props.s,revision:h.props.s.revision+1};h.render();await h.settle();h.send();assert.equal(h.sends[0].payload.requestId,h.sends[1].payload.requestId);assert.notDeepEqual(h.sends[0].payload.context,h.sends[1].payload.context);await h.ack(1);h.dispose();
});


test('streamed previews stay in their originating conversation and disappear on a failed send without clearing its draft',async()=>{
 const h=harness();await h.settle();h.edit('My current question');h.send();h.sends[0].progress!.onText('Tentative answer');h.render();assert.match(h.text(),/Tentative answer/);
 h.choose('Beta');await h.settle();assert.doesNotMatch(h.text(),/Tentative answer/);h.edit('Beta draft');h.choose('Alpha');await h.settle();assert.match(h.text(),/Tentative answer/);
 h.sends[0].reply.resolve(null);await h.settle();assert.doesNotMatch(h.text(),/Tentative answer/);assert.equal(h.draft(),'My current question');h.send();assert.equal(h.sends[1].payload.requestId,h.sends[0].payload.requestId);h.dispose();
});

test('a failed saved-thread load keeps its draft, blocks contextless sends and retries the same conversation',async()=>{
 let fail=true,reads=0;const h=harness(undefined,'chat:a',async input=>{
  const q=new URL(input,'https://orbit.invalid').searchParams;
  if(q.has('thread')){reads++;return fail?{ok:false,status:503,json:async()=>({error:'Temporarily offline.'})}:{ok:true,json:async()=>({title:'Recovered Alpha',messages:[],before:null,snapshot:{code:'saved source'}})};}
  return {ok:true,json:async()=>({chats:[],next:null})};
 });await h.settle();h.edit('Keep this draft');assert.match(h.text(),/Conversation could not open/);assert.doesNotMatch(h.text(),/What are we working on/);assert.equal(h.find(e=>e.props['aria-label']==='Send message').props.disabled,true);h.send();assert.equal(h.sends.length,0);
 let focused=0;(h.find(e=>e.type==='textarea'&&e.props['aria-label']==='Message Orby').props.ref as {current:unknown}).current={focus:()=>focused++};fail=false;h.find(e=>e.type==='button'&&h.text(e).includes('Retry conversation')).props.onClick!();h.render();await h.settle();assert.equal(focused,1);assert.equal(reads,2);assert.equal(h.draft(),'Keep this draft');assert.doesNotMatch(h.text(),/Conversation could not open/);assert.equal(h.find(e=>e.props['aria-label']==='Send message').props.disabled,false);h.send();assert.equal((h.sends[0].payload.context as {code:string}).code,'saved source');h.dispose();
});
test('earlier-message clicks share one request and a late failure cannot enter a different thread',async()=>{
 const page=deferred<Reply>();let pageReads=0;const h=harness(undefined,'chat:a',async input=>{
  const q=new URL(input,'https://orbit.invalid').searchParams,key=q.get('thread');
  if(q.has('before')){pageReads++;return page.promise;}
  if(key)return {ok:true,json:async()=>({title:key==='chat:a'?'Alpha':'Beta',messages:[],before:key==='chat:a'?'cursor':null})};
  return {ok:true,json:async()=>({chats:[{id:'chat:a',title:'Alpha',preview:'A',updatedAt:'2026-11-05T10:00:00Z',count:2},{id:'chat:b',title:'Beta',preview:'B',updatedAt:'2026-11-05T10:00:00Z',count:1}],next:null})};
 });await h.settle();const earlier=h.find(e=>e.type==='button'&&h.text(e).includes('Load earlier messages'));earlier.props.onClick!();earlier.props.onClick!();h.render();assert.equal(pageReads,1);assert.match(h.text(),/Loading earlier messages/);assert.equal(h.find(e=>e.props.className==='room-earlier').props.disabled,true);
 h.choose('Beta');await h.settle();page.resolve({ok:false,status:503,json:async()=>({error:'Old Alpha history failed.'})});await h.settle();assert.doesNotMatch(h.text(),/Old Alpha|Earlier messages could not|Loading earlier/);h.dispose();
});
test('failed history pagination keeps current messages and cursor so retry can prepend without duplicates',async()=>{
 let fail=true,pages=0;const message=(id:string,text:string)=>({id,text,role:'user',timestamp:'2026-11-07T10:00:00Z'});
 const h=harness(undefined,'chat:a',async input=>{const q=new URL(input,'https://orbit.invalid').searchParams;
  if(q.has('before')){pages++;return fail?{ok:false,status:503,json:async()=>({error:'History offline.'})}:{ok:true,json:async()=>({title:'Alpha',messages:[message('older','Earlier question'),message('newer','Current question')],before:null})};}
  if(q.has('thread'))return {ok:true,json:async()=>({title:'Alpha',messages:[message('newer','Current question')],before:'cursor'})};
  return {ok:true,json:async()=>({chats:[],next:null})};
 });await h.settle();h.find(e=>e.props.className==='room-earlier').props.onClick!();h.render();await h.settle();assert.match(h.text(),/History offline/);assert.match(h.text(),/Current question/);assert.equal(h.find(e=>e.props.className==='room-earlier').props.disabled,false);
 fail=false;h.find(e=>e.props.className==='room-earlier').props.onClick!();h.render();await h.settle();assert.equal(pages,2);assert.doesNotMatch(h.text(),/History offline/);assert.match(h.text(),/Earlier question/);assert.equal(h.text().match(/Current question/g)?.length,1);h.dispose();
});
test('refresh failure retains a loaded thread and a later retry clears its error without losing drafts',async()=>{
 let fail=false;const h=harness(undefined,'chat:a',async input=>new URL(input,'https://orbit.invalid').searchParams.has('thread')?(fail?{ok:false,status:503,json:async()=>({error:'Refresh offline.'})}:{ok:true,json:async()=>({title:'Alpha',messages:[{id:'m',text:'Already loaded answer',role:'assistant',timestamp:'2026-11-07T10:00:00Z'}],before:null})}):{ok:true,json:async()=>({chats:[],next:null})});
 await h.settle();h.edit('Follow-up draft');fail=true;h.props.s={...h.props.s,revision:h.props.s.revision+1};h.render();await h.settle();assert.match(h.text(),/Conversation could not refresh/);assert.equal(h.find(e=>e.type==='response').props.text,'Already loaded answer');assert.equal(h.draft(),'Follow-up draft');assert.equal(h.find(e=>e.props['aria-label']==='Send message').props.disabled,false);
 fail=false;h.find(e=>e.type==='button'&&h.text(e).includes('Retry conversation')).props.onClick!();h.render();await h.settle();assert.doesNotMatch(h.text(),/Refresh offline/);assert.equal(h.draft(),'Follow-up draft');h.dispose();
});

test('prepending history restores the reading anchor after the messages commit',async()=>{
 const h=harness(undefined,'chat:a',async input=>{
  const q=new URL(input,'https://orbit.invalid').searchParams;
  if(q.has('thread'))return {ok:true,json:async()=>({title:'Alpha',messages:q.has('before')?[{id:'earlier',role:'user',text:'Earlier anchor question',timestamp:'2026-11-07T09:00:00Z'}]:[],before:q.has('before')?null:'cursor'})};
  return {ok:true,json:async()=>({chats:[],next:null})};
 });await h.settle();const node={get scrollHeight(){return h.text().includes('Earlier anchor question')?1600:1000;},scrollTop:120,clientHeight:400};
 (h.find(e=>e.props.className==='room-transcript').props.ref as {current:unknown}).current=node;
 h.find(e=>e.props.className==='room-earlier').props.onClick!();h.render();await h.settle();assert.equal(node.scrollTop,720);h.dispose();
});

test('a file draft survives a failed send and a replacement gets a new request',async()=>{
 const store=drafts.createWorkspaceDraftStore();
 const h=harness(store);
 const file=(name:string)=>{const blob=new Blob([name],{type:'text/plain'});return {id:crypto.randomUUID(),name,type:'text/plain' as const,size:blob.size,blob};};
 const first=file('first.txt'),second=file('second.txt');
 await h.settle();
 store.setAttachment('chat:a',first);h.edit('Trace this case');h.send();await h.settle();
 assert.equal((h.sends[0].payload.attachment as {id:string}).id,first.id);
 h.sends[0].reply.resolve(null);await h.settle();
 h.choose('Beta');await h.settle();assert.equal(store.attachment('chat:b'),undefined);
 h.choose('Alpha');await h.settle();assert.equal(store.attachment('chat:a'),first);
 store.setAttachment('chat:a',second);h.render();h.send();await h.settle();
 assert.notEqual(h.sends[0].payload.requestId,h.sends[1].payload.requestId);
 assert.equal((h.sends[1].payload.attachment as {id:string}).id,second.id);
 h.sends[1].reply.resolve({...h.props.s,messages:[{id:'reply',role:'assistant',text:'Saved reply',timestamp:'2026-11-05T10:00:00Z',intent:'discuss',evidenceIds:[]}],coachingResult:{replyId:'reply'}} as Workspace);await h.settle();
 assert.equal(store.attachment('chat:a'),undefined);
 h.edit('What comes next?');h.send();await h.settle();
 assert.equal(h.sends[2].payload.attachment,undefined);
 await h.ack(2);
 h.dispose();
});

test('the chooser keeps a selected file when cancelled or given an invalid replacement',async()=>{
 const h=harness();
 await h.settle();
 h.edit('Keep this question');
 const picker=()=>h.find(element=>element.type==='input'&&element.props.type==='file');
 const chooseFile=(file?:File)=>{
  const change=picker().props.onChange as unknown as (event:{target:{value:string;files:File[]}})=>void;
  const target={value:file?.name||'',files:file?[file]:[]};
  change({target});
  assert.equal(target.value,'');
  h.render();
 };
 assert.equal(h.find(element=>element.props.className==='room-compose-attach').props.type,'button');
 chooseFile(new File(['sample code'],'example.cpp'));
 assert.match(h.text(),/Preparing file/);
 assert.equal(h.find(element=>element.props['aria-label']==='Send message').props.disabled,true);
 await h.settle();
 assert.match(h.text(),/example.cpp attached/);
 const selected=h.store.attachment('chat:a');
 chooseFile();
 assert.equal(h.store.attachment('chat:a'),selected);
 chooseFile(new File([],'empty.png'));
 await h.settle();
 assert.match(h.text(),/Choose a non-empty file/);
 assert.equal(h.store.attachment('chat:a'),selected);
 h.find(element=>element.props['aria-label']==='Remove file').props.onClick!();
 h.render();
 assert.equal(h.store.attachment('chat:a'),undefined);
 assert.equal(h.draft(),'Keep this question');
 h.dispose();
});

test('test-chat visibility resets paging without moving the current thread or draft',async()=>{
 const reads:string[]=[];
 const h=harness(undefined,'chat:a',async input=>{
  const q=new URL(input,'https://orbit.invalid').searchParams;
  if(q.has('thread'))return {ok:true,json:async()=>({title:'Alpha',messages:[],before:null})};
  const scope=[q.get('tests'),q.get('offset')].join(':');
  reads.push(scope);
  const chat={id:'chat:a',title:'Alpha',preview:'Most recent',count:1,updatedAt:'2026-11-05T10:00:00Z'};
  const chats=q.get('offset')==='1'?[{...chat,id:'chat:b',title:'Older result'}]:q.get('tests')==='show'?[chat,{...chat,id:'chat:test',title:'Test result',isTest:true}]:[chat];
  return {ok:true,json:async()=>({chats,next:scope==='hide:0'?1:null})};
 });
 await h.settle();
 h.edit('Keep my question');
 h.find(e=>e.props.className==='room-load').props.onClick!();
 await h.settle();
 assert.match(h.text(),/Older result/);
 const toggle=()=>h.find(e=>e.props.className==='room-test-toggle');
 toggle().props.onClick!();h.render();h.tick();await h.settle();
 assert.match(h.text(),/Test result/);
 assert.doesNotMatch(h.text(),/Older result/);
 assert.equal(toggle().props['aria-pressed'],true);
 toggle().props.onClick!();h.render();h.tick();await h.settle();
 assert.doesNotMatch(h.text(),/Test result/);
 assert.deepEqual(reads,['hide:0','hide:1','show:0','hide:0']);
 assert.equal(h.draft(),'Keep my question');
 assert.match(h.location.href,/chat%3Aa/);
 h.dispose();
});

test('a saved question with no reply keeps the draft and reuses its request ID',async()=>{
 const h=harness();await h.settle();h.edit('Retry after adding a key');h.send();
 const pending={...h.props.s,coachingResult:{pendingReason:'Add the key and retry'}};
 h.sends[0].reply.resolve(pending);
 await h.settle();
 assert.equal(h.draft(),'Retry after adding a key');
 assert.match(h.text(),/Add the key and retry/);
 h.send();assert.equal(h.sends[1].payload.requestId,h.sends[0].payload.requestId);
 await h.ack(1);assert.equal(h.draft(),'');h.dispose();
});
