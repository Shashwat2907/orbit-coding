import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleAt} from './fixtures/module-at.ts';
type ElementProps=Record<string,unknown>&{children?:unknown;onClick?:()=>unknown;onChange?:(event:{target:{value:string}})=>void};
type Element={type:unknown;props:ElementProps};
type Reply={ok:boolean;json:()=>Promise<unknown>};
function deferred<T>(){let resolve!:(value:T)=>void,reject!:(reason:Error)=>void;const promise=new Promise<T>((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function harness(){
 const states:unknown[]=[],effects:{deps:unknown[];cleanup?:()=>void}[]=[],timers=new Map<number,()=>void>(),pending:(()=>void)[]=[],requests:{url:URL;signal:AbortSignal;response:ReturnType<typeof deferred<Reply>>}[]=[],opened:unknown[]=[],mutation=deferred<unknown>();let cursor=0,id=0,tree:Element;
 const element=(type:unknown,props:Element['props'])=>({type,props});
 const react={useRef:(value:unknown)=>({current:value}),useState:(initial:unknown)=>{const i=cursor++;if(!(i in states))states[i]=initial;return [states[i],(v:unknown)=>{states[i]=typeof v==='function'?v(states[i]):v;}];},useEffect:(effect:()=>void|(()=>void),deps:unknown[])=>{const i=cursor++,old=effects[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j]))){old?.cleanup?.();effects[i]={deps};pending.push(()=>{effects[i].cleanup=effect()||undefined;});}}};
 const component=moduleAt<{default:(p:Record<string,unknown>)=>Element}>('components/TrackerBrowser.tsx',{
  react,'react/jsx-runtime':{jsx:element,jsxs:element},'./OrbitSelect':{default:'select'},'lucide-react':Object.fromEntries(['ArrowUpRight','Search','SlidersHorizontal','RefreshCw','Bookmark'].map(k=>[k,k])),
  '@/lib/domain/problem-metadata':{problemTopics:()=>['Array'],platformProblem:()=>true},'@/lib/domain/revision-lists':{listMembership:()=>[]},'./PlatformIcon':{default:'icon'},'@/lib/domain/personal-difficulty':{personalDifficulty:()=> 'Medium'},
 },{URLSearchParams,AbortController,setTimeout:(fn:()=>void)=>{timers.set(++id,fn);return id;},clearTimeout:(key:number)=>timers.delete(key),fetch:(url:string,{signal}:{signal:AbortSignal})=>{const response=deferred<Reply>();requests.push({url:new URL(url,'https://orbit.invalid'),signal,response});return response.promise;}}).default;
 const props={kind:'problems',revision:1,busy:false,open:(...args:unknown[])=>opened.push(args),bookmark:(id:string)=>opened.push(['bookmark',id]),mutate:()=>mutation.promise};
 const render=()=>{cursor=0;tree=component(props);while(pending.length)pending.shift()!();return tree;};
 const nodes=(node:unknown=tree):Element[]=>Array.isArray(node)?node.flatMap(value=>nodes(value??null)):node&&typeof node==='object'&&'props' in node?[node as Element,...nodes((node as Element).props.children??null)]:[];
 const text=(node:unknown=tree):string=>Array.isArray(node)?node.map(value=>text(value??null)).join(' '):node&&typeof node==='object'&&'props' in node?text((node as Element).props.children??null):typeof node==='string'||typeof node==='number'?String(node):'';
 const find=(predicate:(e:Element)=>boolean)=>{const node=nodes().find(predicate);assert.ok(node,'Expected control');return node;};
 const button=(name:string)=>find(e=>e.type==='button'&&text(e).trim()===name);
 const change=(label:string,value:string)=>{find(e=>e.props['aria-label']===label).props.onChange!({target:{value}});render();};
 const tick=()=>{const active=[...timers.values()];timers.clear();active.forEach(fn=>fn());render();};
 const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve();render();};
 const answer=async(index:number,value:unknown,ok=true)=>{requests[index].response.resolve({ok,json:async()=>value});await settle();};
 render();return {props,render,nodes,text,button,change,tick,requests,answer,settle,find,opened,mutation,dispose:()=>effects.forEach(e=>e?.cleanup?.())};
}
function page(title='Old problem',extra:Record<string,unknown>={}){return {kind:'problems',records:[{id:title,title,url:'https://leetcode.com/problems/two-sum/',attemptCount:1}],total:41,next:40,companies:['Amazon'],topics:['Array'],difficulties:['Medium'],metadataPending:0,...extra};}
test('changing filters hides stale rows and pagination immediately, while retaining global facet options',async()=>{
 const h=harness();h.tick();await h.answer(0,page());assert.match(h.text(),/Old problem/);h.change('Search tracker','new');
 assert.doesNotMatch(h.text(),/Old problem|1–1 of 41|41 problems match|No matching records/);assert.match(h.text(),/Updating your record/);assert.match(h.text(),/Amazon/);
 assert.equal(h.requests.length,1,'No request before debounce');h.tick();assert.equal(h.requests[1].url.searchParams.get('query'),'new');await h.answer(1,page('New problem'));assert.match(h.text(),/New problem/);h.dispose();
});
test('aborted slow JSON cannot replace a newer result or its facets',async()=>{
 const h=harness(),json=deferred<unknown>();h.tick();h.requests[0].response.resolve({ok:true,json:()=>json.promise});await h.settle();h.change('Search tracker','new');h.tick();await h.answer(1,page('New result',{companies:['New company']}));json.resolve(page('Obsolete result'));await h.settle();
 assert.match(h.text(),/New result|New company/);assert.doesNotMatch(h.text(),/Obsolete result|Amazon/);assert.equal(h.requests[0].signal.aborted,true);h.dispose();
});
test('aborted failures do not replace a newer success with an error',async()=>{
 const h=harness();h.tick();h.change('Platform','leetcode');h.tick();await h.answer(1,page('Current'));h.requests[0].response.reject(Error('Old failure'));await h.settle();assert.match(h.text(),/Current/);assert.doesNotMatch(h.text(),/Old failure/);h.dispose();
});
test('pagination remains associated with its result and changing filters resets to the first page',async()=>{
 const h=harness();h.tick();await h.answer(0,page());h.button('Next').props.onClick!();h.render();assert.doesNotMatch(h.text(),/Old problem/);h.tick();assert.equal(h.requests[1].url.searchParams.get('offset'),'40');await h.answer(1,page('Last result',{next:null}));assert.match(h.text(),/41–41 of 41/);
 h.button('Solved').props.onClick!();h.render();h.tick();assert.equal(h.requests[2].url.searchParams.get('offset'),'0');assert.equal(h.requests[2].url.searchParams.get('status'),'solved');await h.answer(2,page('Solved result',{total:1,next:null}));assert.match(h.text(),/1–1 of 1/);h.dispose();
});
test('failed reads stay distinguishable from empty results and retry preserves filters',async()=>{
 const h=harness();h.change('Search tracker','retained');h.tick();await h.answer(0,{error:'Read unavailable'},false);assert.match(h.text(),/Read unavailable|Your record could not load/);assert.doesNotMatch(h.text(),/0 problems match|No matching records|0 results/);h.button('Retry').props.onClick!();h.render();h.tick();assert.equal(h.requests[1].url.searchParams.get('query'),'retained');await h.answer(1,page('',{records:[],total:0,next:null}));assert.match(h.text(),/No matching records|0 problems match/);h.dispose();
});
test('same-filter background updates retain current rows and existing journal/bookmark links',async()=>{
 const h=harness();h.tick();await h.answer(0,page());h.props.revision++;h.render();h.tick();assert.match(h.text(),/Old problem/);h.find(e=>e.type==='button'&&e.props.className==='tracker-result').props.onClick!();h.find(e=>String(e.props['aria-label']).startsWith('Save Old problem')).props.onClick!();assert.deepEqual(h.opened,[['problem','Old problem'],['bookmark','Old problem']]);await h.answer(1,page('Updated'));assert.match(h.text(),/Updated/);h.dispose();
});
test('attempt kind hides problem results immediately and retains the attempt journal target',async()=>{
 const h=harness();h.tick();await h.answer(0,page());h.props.kind='attempts';h.render();assert.doesNotMatch(h.text(),/Old problem/);h.tick();await h.answer(1,page('',{kind:'attempts',records:[{id:'attempt-id',title:'Attempt result',timestamp:'2026-11-05T05:00:00Z',provider:'leetcode',verdict:'Accepted'}],total:1,next:null}));h.find(e=>e.type==='button'&&e.props.className==='tracker-result').props.onClick!();assert.deepEqual(h.opened,[['attempt-view','attempt-id']]);h.dispose();
});
test('metadata refresh errors from an old filter are not shown under a new search',async()=>{
 const h=harness();h.tick();await h.answer(0,page());const operation=h.find(e=>e.type==='button'&&h.text(e).includes('Refresh topics')).props.onClick!();h.change('Search tracker','new');h.tick();await h.answer(1,page('Current'));h.mutation.resolve(null);await operation;await h.settle();assert.doesNotMatch(h.text(),/Topics could not refresh/);assert.match(h.text(),/Current/);assert.doesNotMatch(h.text(),/Updating your record/);h.dispose();
});

test('returning to an earlier filter cannot resurrect its previous page offset',async()=>{
 const h=harness();h.tick();await h.answer(0,page());h.button('Next').props.onClick!();h.render();h.tick();await h.answer(1,page('Last page',{next:null}));
 h.change('Search tracker','other');h.tick();await h.answer(2,page('Other'));h.change('Search tracker','');h.tick();assert.equal(h.requests[3].url.searchParams.get('offset'),'0');await h.answer(3,page());assert.match(h.text(),/1–1 of 41/);h.dispose();
});

test('active filters can be removed separately or cleared without resetting search and sort',async()=>{
 const h=harness();
 assert.equal(h.nodes().some(e=>e.props['aria-label']==='Active filters'),false);
 h.change('Search tracker','two sum');
 h.change('Order','title');
 h.change('Platform','leetcode');
 h.change('Topic','Array');
 h.button('Solved').props.onClick!();h.render();h.tick();
 await h.answer(0,page());
 h.button('Next').props.onClick!();h.render();h.tick();
 await h.answer(1,page('Later result',{next:null}));
 const removeTopic=h.find(e=>e.props['aria-label']==='Remove topic filter: Array');
 let focused=false;
 const summary=h.find(e=>e.type==='summary');
 (summary.props.ref as {current:unknown}).current={focus:()=>{focused=true;}};
 removeTopic.props.onClick!();h.render();h.tick();
 assert.equal(focused,true);
 assert.equal(h.nodes().some(e=>e.props['aria-label']==='Remove topic filter: Array'),false);
 assert.equal(h.find(e=>e.props['aria-label']==='Remove platform filter: LeetCode').type,'button');
 assert.equal(h.requests[2].url.searchParams.get('offset'),'0');
 assert.equal(h.requests[2].url.searchParams.get('topic'),'');
 assert.equal(h.requests[2].url.searchParams.get('status'),'solved');
 h.button('Clear filters').props.onClick!();h.render();h.tick();
 const params=h.requests[3].url.searchParams;
 assert.equal(params.get('platform'),'all');
 assert.equal(params.get('status'),'all');
 assert.equal(params.get('query'),'two sum');
 assert.equal(params.get('sort'),'title');
 assert.equal(h.nodes().some(e=>e.props['aria-label']==='Active filters'),false);
 h.dispose();
});
