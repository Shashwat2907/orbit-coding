import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleAt} from './fixtures/module-at.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {profileActivityVersion} from '../lib/client/profile-activity.ts';
import * as profile from '../lib/domain/profile.ts';
import {today,addDays} from '../lib/domain/planning.ts';
type Element={type:unknown;props:Record<string,unknown>&{children?:unknown;onChange?:(value:string)=>void;onClick?:()=>void;disabled?:boolean}};
type Reply={ok:boolean;json:()=>Promise<unknown>};
function deferred<T>(){let resolve!:(value:T)=>void,reject!:(reason:Error)=>void;const promise=new Promise<T>((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function harness(){
 const states:unknown[]=[],effects:{deps:unknown[];cleanup?:()=>void}[]=[],pending:(()=>void)[]=[],timers=new Map<number,()=>void>(),requests:{url:string;signal:AbortSignal;reply:ReturnType<typeof deferred<Reply>>}[]=[],opened:unknown[]=[];let cursor=0,timerId=0,tree:Element;
 const effect=(fn:()=>void|(()=>void),deps:unknown[])=>{const i=cursor++,old=effects[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j]))){old?.cleanup?.();effects[i]={deps};pending.push(()=>{effects[i].cleanup=fn()||undefined;});}};
 const react={useState:(value:unknown)=>{const i=cursor++;if(!(i in states))states[i]=value;return [states[i],(v:unknown)=>{states[i]=typeof v==='function'?v(states[i]):v;}];},useRef:(value:unknown)=>{const i=cursor++;if(!(i in states))states[i]={current:value};return states[i];},useEffect:effect,useLayoutEffect:effect};
 const jsx=(type:unknown,props:Element['props'])=>({type,props});
 const component=moduleAt<{default:(props:Record<string,unknown>)=>Element}>('components/ProfileActivity.tsx',{
  react,'react/jsx-runtime':{jsx,jsxs:jsx},'lucide-react':{ArrowUpRight:'arrow'},'./PlatformFilter':{default:'platform-filter'},'./ProfileSolves':{default:'solves'},'./ProfileContests':{default:'contests'},'@/lib/domain/planning':{today,addDays},'@/lib/domain/profile':profile,'@/lib/client/profile-activity':{profileActivityVersion},
 },{AbortController,fetch:(url:string,{signal}:{signal:AbortSignal})=>{const reply=deferred<Reply>();requests.push({url,signal,reply});return reply.promise;},setTimeout:(fn:()=>void)=>{timers.set(++timerId,fn);return timerId;},clearTimeout:(id:number)=>timers.delete(id)}).default;
 const props={s:initialWorkspace(),open:(...args:unknown[])=>opened.push(args)};
 const render=()=>{cursor=0;tree=component(props);while(pending.length)pending.shift()!();return tree;};
 const nodes=(node:unknown=tree):Element[]=>Array.isArray(node)?node.flatMap(value=>nodes(value??null)):node&&typeof node==='object'&&'props' in node?[node as Element,...nodes((node as Element).props.children??null)]:[];
 const text=(node:unknown=tree):string=>Array.isArray(node)?node.map(value=>text(value??null)).join(' '):node&&typeof node==='object'&&'props' in node?text((node as Element).props.children??null):typeof node==='string'||typeof node==='number'?String(node):'';
 const find=(predicate:(node:Element)=>boolean)=>{const result=nodes().find(predicate);assert.ok(result);return result;};
 const settle=async()=>{for(let i=0;i<10;i++)await Promise.resolve();render();};
 const answer=async(index:number,data:unknown,ok=true)=>{requests[index].reply.resolve({ok,json:async()=>data});await settle();};
 const filter=(value:string)=>{find(n=>n.type==='platform-filter').props.onChange!(value);render();};
 const refresh=()=>{const button=find(n=>n.type==='button'&&/^(Refresh|Retry) activity$/.test(text(n)));assert.equal(button.props.disabled,false);button.props.onClick!();render();};
 render();return {props,render,find,text,requests,answer,settle,filter,refresh,opened,tick:()=>{[...timers.values()].forEach(fn=>fn());timers.clear();render();},dispose:()=>effects.forEach(e=>e?.cleanup?.())};
}
function data(title='Saved problem'){return {platformSolves:{leetcode:1,codeforces:0},activity:{[today()]:3},submissions:3,solved:1,observedAcceptance:100,recent:[{id:'attempt-a',provider:'leetcode',problemUrl:'https://leetcode.com/problems/two-sum/',title,timestamp:new Date().toISOString(),verdict:'Accepted'}],coverage:'Captured records only.'};}
test('Profile rejects a stale parsed response after changing platform',async()=>{
 const h=harness(),json=deferred<unknown>();h.requests[0].reply.resolve({ok:true,json:()=>json.promise});await h.settle();h.filter('leetcode');await h.answer(1,data('Current result'));json.resolve(data('Obsolete result'));await h.settle();assert.match(h.text(),/Current result/);assert.doesNotMatch(h.text(),/Obsolete result/);assert.equal(h.requests[0].signal.aborted,true);h.dispose();
});
test('Profile rejects old failures, including a return to the original platform',async()=>{
 const h=harness();h.filter('leetcode');h.filter('all');await h.answer(2,data('Newest all'));h.requests[0].reply.reject(Error('Old all failed'));h.requests[1].reply.reject(Error('Old platform failed'));await h.settle();assert.match(h.text(),/Newest all/);assert.doesNotMatch(h.text(),/could not load|Old platform|Old all/);h.dispose();
});
test('returning to a cached platform while another is pending still marks its new read as loading',async()=>{
 const h=harness();await h.answer(0,data('Cached together'));h.filter('leetcode');h.filter('all');assert.match(h.text(),/Cached together|Updating activity/);assert.equal(h.find(n=>n.type==='button'&&h.text(n)==='Refresh activity').props.disabled,true);await h.answer(2,data('Current together'));assert.equal(h.find(n=>n.type==='button'&&h.text(n)==='Refresh activity').props.disabled,false);h.dispose();
});
test('failed Profile refresh retains loaded data, coverage and the journal link',async()=>{
 const h=harness();await h.answer(0,data());h.refresh();assert.match(h.text(),/Saved problem|Updating activity/);await h.answer(1,{error:'Unavailable'},false);assert.match(h.text(),/Previously loaded activity is still shown|Saved problem|Captured records only/);h.find(n=>n.type==='button'&&h.text(n).includes('Saved problem')).props.onClick!();assert.deepEqual(h.opened,[['attempt-view','attempt-a']]);h.refresh();assert.equal(h.requests[2].url,'/api/profile?provider=all');await h.answer(2,data('Refreshed'));assert.match(h.text(),/Refreshed/);assert.doesNotMatch(h.text(),/could not load/);h.dispose();
});
test('initial Profile errors are not reported as zero activity; retry keeps the platform',async()=>{
 const h=harness();h.filter('codeforces');await h.answer(1,{},false);assert.match(h.text(),/Activity could not load/);assert.doesNotMatch(h.text(),/recorded submissions this year|No captured attempt/);h.refresh();assert.equal(h.requests[2].url,'/api/profile?provider=codeforces');await h.answer(2,{...data(),recent:[]});assert.match(h.text(),/No captured attempt records for this filter/);h.dispose();
});
test('new captures and verdict changes refresh Profile, unrelated revisions and review drafts do not',async()=>{
 const h=harness();await h.answer(0,data());h.props.s={...h.props.s,revision:9};h.render();assert.equal(h.requests.length,1);
 h.props.s.attempts=[{...data().recent[0],provider:'leetcode',providerId:'1',language:'cpp',assistance:'Unknown'}];h.render();assert.equal(h.requests.length,2);await h.answer(1,data());
 h.props.s.attempts[0].verdict='Wrong Answer';h.render();assert.equal(h.requests.length,3);await h.answer(2,data());
 h.props.s.attempts[0].codeKey='new-source';h.render();assert.equal(h.requests.length,3);
 h.props.s.totals={attempts:1001,messages:0,sessions:0,development:0,sessionSeconds:0};h.render();assert.equal(h.requests.length,4);h.dispose();
});
test('provider calendar refreshes invalidate Profile without polling',async()=>{
 const h=harness();await h.answer(0,data());h.props.s.connections.find(c=>c.id==='leetcode')!.lastSync='2026-11-07T12:00:00Z';h.render();assert.equal(h.requests.length,2);await h.answer(1,data());h.render();assert.equal(h.requests.length,2);h.dispose();
});
test('Profile request timeout releases retry and ignores a late response',async()=>{
 const h=harness();h.tick();assert.match(h.text(),/taking too long/);assert.equal(h.requests[0].signal.aborted,true);h.refresh();await h.answer(1,data('Recovered'));await h.answer(0,data('Late timed out'));assert.match(h.text(),/Recovered/);assert.doesNotMatch(h.text(),/Late timed out|taking too long/);h.dispose();
});
test('Profile ignores a response after unmount and keeps platform caches separate',async()=>{
 const h=harness();await h.answer(0,data('Together result'));h.filter('leetcode');assert.doesNotMatch(h.text(),/Together result/);await h.answer(1,data('LeetCode result'));h.filter('all');assert.match(h.text(),/Together result/);assert.doesNotMatch(h.text(),/LeetCode result/);h.dispose();await h.answer(2,data('Unmounted'));assert.doesNotMatch(h.text(),/Unmounted/);
});
