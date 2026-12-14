import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleAt} from './fixtures/module-at.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import * as handles from '../lib/domain/provider-handle.ts';
import type {Workspace} from '../lib/domain/types';
type Element={type:unknown;props:Record<string,unknown>&{children?:unknown;onClick?:()=>unknown;onChange?:(event:{target:{value:string;checked:boolean}})=>unknown;disabled?:boolean;value?:string}};
type Reply={ok:boolean;json:()=>Promise<unknown>};
function deferred<T>(){let resolve!:(value:T)=>void,reject!:(reason:Error)=>void;const promise=new Promise<T>((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function harness(provider='leetcode'){
 const states:unknown[]=[],effects:{deps:unknown[];cleanup?:()=>void}[]=[],pending:(()=>void)[]=[],timers=new Map<number,()=>void>(),reads:{signal:AbortSignal;reply:ReturnType<typeof deferred<Reply>>}[]=[],calls:{path:string;payload:Record<string,unknown>;method?:string;result:ReturnType<typeof deferred<Workspace|null>>}[]=[];
 let cursor=0,timerId=0,closed=0,tree:Element,activeKey=false;
 const verifies:{key:string;revision:number;signal:AbortSignal;ready:ReturnType<typeof deferred<()=>boolean>>}[]=[];
 const session={
  forgetGeminiSession(){activeKey=false;},
  useGeminiSession:()=>activeKey,
  verifyGeminiSession(key:string,revision:number,signal:AbortSignal){
   const ready=deferred<()=>boolean>();verifies.push({key,revision,signal,ready});return ready.promise;
  },
 };
 const effect=(fn:()=>void|(()=>void),deps:unknown[])=>{const i=cursor++,old=effects[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j]))){old?.cleanup?.();effects[i]={deps};pending.push(()=>{effects[i].cleanup=fn()||undefined;});}};
 const react={useState:(value:unknown)=>{const i=cursor++;if(!(i in states))states[i]=value;return [states[i],(v:unknown)=>{states[i]=typeof v==='function'?v(states[i]):v;}];},useRef:(value:unknown)=>{const i=cursor++;if(!(i in states))states[i]={current:value};return states[i];},useEffect:effect,useLayoutEffect:effect};
 const jsx=(type:unknown,props:Element['props'])=>({type,props});
 const component=moduleAt<{default:(props:Record<string,unknown>)=>Element}>('components/ConnectionDialog.tsx',{
  react,'react/jsx-runtime':{jsx,jsxs:jsx},'lucide-react':{ExternalLink:'external'},'./Dialog':{default:'dialog'},'@/lib/domain/provider-handle':handles,'@/lib/client/gemini-session':session,
 },{AbortController,fetch:(_url:string,{signal}:{signal:AbortSignal})=>{const reply=deferred<Reply>();reads.push({signal,reply});return reply.promise;},setTimeout:(fn:()=>void)=>{timers.set(++timerId,fn);return timerId;},clearTimeout:(id:number)=>timers.delete(id)}).default;
 const props={provider,s:initialWorkspace(),busy:false,mutate:(path:string,payload:Record<string,unknown>,method?:string)=>{const result=deferred<Workspace|null>();calls.push({path,payload:structuredClone(payload),method,result});return result.promise;},onClose:()=>{closed++;}};
 props.s.identity={name:'Synthetic learner',username:'preview',handles:{leetcode:'preview',codeforces:'preview',github:'preview'}};
 const render=()=>{cursor=0;tree=component(props);while(pending.length)pending.shift()!();return tree;};
 const nodes=(node:unknown=tree):Element[]=>Array.isArray(node)?node.flatMap(value=>nodes(value??null)):node&&typeof node==='object'&&'props'in node?[node as Element,...nodes((node as Element).props.children??null)]:[];
 const text=(node:unknown=tree):string=>Array.isArray(node)?node.map(value=>text(value??null)).join(' '):node&&typeof node==='object'&&'props'in node?text((node as Element).props.children??null):typeof node==='string'||typeof node==='number'?String(node):'';
 const find=(fn:(node:Element)=>boolean)=>{const node=nodes().find(fn);assert.ok(node);return node;};
 const button=(name:string)=>find(n=>n.type==='button'&&text(n).trim()===name);
 const input=(label:string)=>{const parent=find(n=>n.type==='label'&&text(n).trim().replace(/\s+/g,' ')===label);const field=nodes(parent).find(n=>n.type==='input');assert.ok(field);return field;};
 const type=(label:string,value:string)=>{input(label).props.onChange!({target:{value,checked:false}});render();};
 const click=(name:string)=>{const control=button(name);assert(!control.props.disabled);control.props.onClick!();render();};
 const settle=async()=>{for(let i=0;i<10;i++)await Promise.resolve();render();};
 const answer=async(index:number,value:Workspace|null)=>{if(value)props.s=value;calls[index].result.resolve(value);await settle();};
 const health=async(index=0,value:unknown={credentialStorageReady:true,coachingKeySaved:true},ok=true)=>{reads[index].reply.resolve({ok,json:async()=>value});await settle();};
 const activate=async(index=0)=>{verifies[index].ready.resolve(()=>{activeKey=true;return true;});await settle();};
 render();return {props,render,text,find,button,input,type,click,calls,reads,answer,health,settle,verifies,activate,closed:()=>closed,dispose:()=>effects.forEach(e=>e?.cleanup?.()),tick:()=>{[...timers.values()].forEach(fn=>fn());timers.clear();render();}};
}
function success(h:ReturnType<typeof harness>){const s=structuredClone(h.props.s);s.connections.find(c=>c.id===h.props.provider)!.status='synced';return s;}
test('connection failure is visible inside the form and retains entries for an explicit retry',async()=>{
 const h=harness();await h.health();h.type('LeetCode username','synthetic_new');h.click('Save & verify');assert.equal(h.calls.length,1);assert.equal(h.calls[0].payload.handle,'synthetic_new');await h.answer(0,null);assert.match(h.text(),/could not be confirmed|entries are still here/);assert.equal(h.input('LeetCode username').props.value,'synthetic_new');assert.equal(h.closed(),0);h.click('Save & verify');assert.equal(h.calls.length,2);assert.equal(h.calls[1].payload.handle,'synthetic_new');await h.answer(1,success(h));assert.equal(h.closed(),1);h.dispose();
});
test('successful earlier save cannot close or clear newer username and secret entries',async()=>{
 const h=harness('codeforces');h.type('Codeforces username','synthetic_first');h.type('Codeforces API key (your account)','synthetic-key-one');h.click('Save & verify');h.type('Codeforces username','synthetic_later');h.type('Codeforces API key (your account)','synthetic-key-two');await h.answer(0,success(h));assert.equal(h.closed(),0);assert.equal(h.input('Codeforces username').props.value,'synthetic_later');assert.equal(h.input('Codeforces API key (your account)').props.value,'synthetic-key-two');assert.match(h.text(),/Earlier values saved|latest changes have not been saved/);assert.deepEqual(h.calls[0].payload.credentials,{CODEFORCES_API_KEY:'synthetic-key-one'});h.dispose();
});
test('a closed form ignores its late completion without affecting a newly opened provider',async()=>{
 const old=harness('codeforces');old.click('Save & verify');old.dispose();const fresh=harness('gemini');fresh.type('Gemini API key','synthetic-new-draft');await old.answer(0,success(old));assert.equal(old.closed(),0);assert.equal(fresh.closed(),0);assert.equal(fresh.input('Gemini API key').props.value,'synthetic-new-draft');fresh.dispose();
});
test('session verification sends a separate request and clears the verified input',async()=>{
 const h=harness('gemini');h.type('Gemini API key','synthetic-key');
 const verify=h.button('Verify for this session').props.onClick!;verify();verify();h.render();
 assert.equal(h.verifies.length,1);assert.equal(h.verifies[0].key,'synthetic-key');assert.equal(h.calls.length,0);
 assert.equal(h.button('Checking…').props.disabled,true);
 assert.equal(h.input('Enable coaching under this provider policy').props.disabled,true);
 await h.activate();
 assert.match(h.text(),/Key active for this session/);assert.equal(h.input('Gemini API key').props.value,'');
 h.click('Forget key');assert.match(h.text(),/No session key/);h.dispose();
});
test('provider verification errors stay visible and leave the entered key available for retry',async()=>{
 const h=harness('gemini');h.type('Gemini API key','synthetic-key');h.click('Verify for this session');
 h.verifies[0].ready.reject(Error('Gemini could not verify this key.'));await h.settle();
 assert.equal(h.closed(),0);assert.match(h.text(),/Gemini could not verify this key/);
 assert.equal(h.input('Gemini API key').props.value,'synthetic-key');assert.match(h.text(),/No session key/);h.dispose();
});
test('connection status failure and timeout offer a scoped retry; unrelated revisions do not reread it',async()=>{
 const h=harness();await h.health(0,{},false);assert.match(h.text(),/Connection status could not load/);h.click('Retry status');assert.equal(h.reads.length,2);await h.health(1);assert.match(h.text(),/Encrypted storage ready/);h.props.s={...h.props.s,revision:100};h.render();assert.equal(h.reads.length,2);h.dispose();const timed=harness();timed.tick();assert.match(timed.text(),/Connection status could not load/);assert.equal(timed.reads[0].signal.aborted,true);await timed.health(0);assert.doesNotMatch(timed.text(),/Encrypted storage ready/);timed.dispose();
});
test('edited and dismissed verification requests cannot activate an old key',async()=>{
 const h=harness('gemini');h.type('Gemini API key','first-key');h.click('Verify for this session');h.type('Gemini API key','newer-key');
 await h.activate();assert.match(h.text(),/No session key/);assert.equal(h.input('Gemini API key').props.value,'newer-key');
 h.click('Verify for this session');h.dispose();assert.equal(h.verifies[1].signal.aborted,true);
 h.verifies[1].ready.resolve(()=>{throw new Error('Activation after unmount');});await Promise.resolve();
 const fresh=harness('gemini');assert.equal(fresh.input('Gemini API key').props.value,'');fresh.dispose();
});
test('calendar selection and coaching consent retain their existing payloads',async()=>{
 const calendar=harness('icloud');calendar.props.s.connections.find(c=>c.id==='icloud')!.data={calendars:[{name:'Synthetic calendar',url:'https://calendar.invalid/example'}]};calendar.render();calendar.input('Synthetic calendar').props.onChange!({target:{value:'',checked:true}});assert.deepEqual(calendar.calls[0].payload,{settings:{calendars:['https://calendar.invalid/example']}});assert.equal(calendar.calls[0].method,'PATCH');calendar.dispose();
 const gemini=harness('gemini');gemini.input('Enable coaching under this provider policy').props.onChange!({target:{value:'',checked:true}});assert.deepEqual(gemini.calls[0].payload,{settings:{aiConsent:true}});assert.equal(gemini.calls[0].path,'workspace');gemini.dispose();
});
test('invalid usernames and blank new secrets are not accidentally submitted',()=>{
 const h=harness();h.type('LeetCode username','https://not-a-username.invalid/');assert.equal(h.button('Save & verify').props.disabled,true);assert.match(h.text(),/without a profile URL/);h.dispose();const key=harness('gemini');assert.equal(key.button('Verify for this session').props.disabled,true);assert.equal(key.reads.length,0);key.dispose();
});
