import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleAt} from './fixtures/module-at.ts';
import * as replay from '../shared/replay.mjs';
type Props=Record<string,unknown>&{children?:unknown;onClick?:()=>unknown;onChange?:(e:{target:{value:string}})=>void};
type Element={type:unknown;props:Props};
function deferred<T>(){let resolve!:(value:T)=>void,reject!:(reason:Error)=>void;const promise=new Promise<T>((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function harness(){
 const slots:unknown[]=[],effects:{deps:unknown[];cleanup?:()=>void}[]=[],pending:(()=>void)[]=[],reads:{url:URL;signal:AbortSignal;reply:ReturnType<typeof deferred<{ok:boolean;json:()=>Promise<unknown>}>>}[]=[];
 let cursor=0,dirty=false,tree:Element;
 const react={useState:(initial:unknown)=>{const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],(value:unknown)=>{const next=typeof value==='function'?value(slots[i]):value;if(!Object.is(next,slots[i])){slots[i]=next;dirty=true;}}];},useRef:(initial:unknown)=>{const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i];},useEffect:(effect:()=>void|(()=>void),deps:unknown[])=>{const i=cursor++,old=effects[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j]))){old?.cleanup?.();effects[i]={deps};pending.push(()=>{effects[i].cleanup=effect()||undefined;});}},useMemo:(fn:()=>unknown)=>{cursor++;return fn();},useCallback:(fn:unknown,deps:unknown[])=>{const i=cursor++,old=slots[i] as {deps:unknown[];fn:unknown}|undefined;if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j])))slots[i]={deps,fn};return (slots[i] as {fn:unknown}).fn;}};
 const element=(type:unknown,props:Props)=>({type,props});
 const component=moduleAt<{default:(p:Record<string,unknown>)=>Element}>('components/ProblemReplay.tsx',{react,'react/jsx-runtime':{jsx:element,jsxs:element},'@/shared/replay.mjs':replay,'./OrbitSelect':{default:'select'},'lucide-react':{Code2:'Code2',Play:'Play',Pause:'Pause'}},{AbortController,URLSearchParams,setTimeout:()=>1,clearTimeout:()=>{},fetch:(url:string,{signal}:{signal:AbortSignal})=>{const reply=deferred<{ok:boolean;json:()=>Promise<unknown>}>();reads.push({url:new URL(url,'https://orbit.test'),signal,reply});return reply.promise;}}).default;
 const render=()=>{let cycles=0;do{dirty=false;cursor=0;tree=component({url:'https://leetcode.com/problems/two-sum/',initialEpisodeId:'period',through:'2026-11-07T10:00:00Z'});if(++cycles>15)throw Error('Render did not settle');while(pending.length)pending.shift()!();}while(dirty);};
 const nodes=(v:unknown=tree):Element[]=>Array.isArray(v)?v.flatMap(x=>nodes(x??null)):v&&typeof v==='object'&&'props' in v?[v as Element,...nodes((v as Element).props.children??null)]:[];
 const text=(v:unknown=tree):string=>Array.isArray(v)?v.map(x=>text(x??null)).join(' '):v&&typeof v==='object'&&'props' in v?text((v as Element).props.children??null):typeof v==='string'||typeof v==='number'?String(v):'';
 const find=(f:(e:Element)=>boolean)=>{const e=nodes().find(f);assert.ok(e,'Expected control');return e;};
 const click=(label:string)=>{find(e=>e.type==='button'&&(text(e).trim()===label||e.props['aria-label']===label)).props.onClick!();render();};
 const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve();render();};
 const answer=async(index:number,value:unknown)=>{reads[index].reply.resolve({ok:true,json:async()=>value});await settle();};
 render();return {reads,answer,settle,click,find,render,text,dispose:()=>effects.forEach(e=>e?.cleanup?.())};
}
const event=(sequence:number):{sequence:number;occurredAt:string;kind:string;payload:{code?:string}}=>({sequence,occurredAt:'2026-11-07T09:00:00Z',kind:'checkpoint',payload:{code:'state_'+sequence}});
const page=(events=[event(1),event(2)],next:number|null=3)=>({periods:[{id:'period',startedAt:'2026-11-07T09:00:00Z',lastAt:'2026-11-07T09:30:00Z',events:4,sourceEvents:4}],episodeId:'period',events,next});
test('failed replay append retries the same cursor and preserves loaded frames and selection',async()=>{
 const h=harness();await h.answer(0,page());h.find(e=>e.type==='input').props.onChange!({target:{value:'1'}});h.render();h.click('Load the rest of this period');h.reads[1].reply.reject(Error('Offline'));await h.settle();h.click('Retry');assert.equal(h.reads[2].url.searchParams.get('from'),'3');assert.equal(h.reads[2].url.searchParams.get('through'),'2026-11-07T10:00:00Z');await h.answer(2,page([event(3),event(4)],null));assert.match(h.text(),/2\s*\/\s*4/);assert.match(h.text(),/state_2/);h.dispose();
});
test('loading more events pauses replay until explicitly restarted',async()=>{
 const h=harness();await h.answer(0,page());h.click('Play replay at four events per second');h.click('Load the rest of this period');await h.answer(1,page([event(3)],null));assert.equal(h.find(e=>e.type==='button').props['aria-label'],'Play replay at four events per second');h.dispose();
});
test('timing-only recording exposes no invented playable source',async()=>{
 const h=harness();await h.answer(0,page([{...event(1),kind:'activity',payload:{code:undefined}}],null));assert.match(h.text(),/Timing was captured. Editor replay was not/);assert.equal(h.reads.length,1);h.dispose();
});
