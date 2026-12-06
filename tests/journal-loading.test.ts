import * as diffs from '../lib/domain/diff.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as workspaceDrafts from '../lib/client/workspace-drafts.ts';
import {moduleAt} from './fixtures/module-at.ts';
import type {Problem,Workspace} from '../lib/domain/types.ts';
type Props=Record<string,unknown>&{children?:unknown;onClick?:()=>unknown;onChange?:(e:{target:{value:string}})=>void};
type Element={type:unknown;props:Props};
function deferred<T>(){let resolve!:(value:T)=>void,reject!:(reason:Error)=>void;const promise=new Promise<T>((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function harness(draftStore?:workspaceDrafts.WorkspaceDraftStore,initialAttemptId?:string){
 const slots:unknown[]=[],effects:{deps:unknown[];cleanup?:()=>void}[]=[],pending:(()=>void)[]=[],unload=new Set<(e:{preventDefault:()=>void;returnValue:string})=>void>(),mutations:{payload:Record<string,unknown>;reply:ReturnType<typeof deferred<Workspace|null>>}[]=[];
 const reads:{url:URL;signal?:AbortSignal;reply:ReturnType<typeof deferred<{ok:boolean;json:()=>Promise<unknown>}>>}[]=[];let refresh=()=>{};let cursor=0,dirty=false,tree:Element;
 const react={useState:(initial:unknown)=>{const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],(value:unknown)=>{const next=typeof value==='function'?value(slots[i]):value;if(!Object.is(next,slots[i])){slots[i]=next;dirty=true;}}];},useRef:(initial:unknown)=>{const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i];},useEffect:(effect:()=>void|(()=>void),deps:unknown[])=>{const i=cursor++,old=effects[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j]))){old?.cleanup?.();effects[i]={deps};pending.push(()=>{effects[i].cleanup=effect()||undefined;});}}};
 const element=(type:unknown,props:Props)=>({type,props});
 const dependencies:Record<string,unknown>={'@/lib/client/workspace-drafts':workspaceDrafts,react,'react/jsx-runtime':{jsx:element,jsxs:element},'@/lib/domain/problem-metadata':{problemTopics:()=>[]},'@/lib/domain/personal-difficulty':{personalDifficulty:()=> 'Unrated'},'@/lib/domain/diff':diffs,'lucide-react':Object.fromEntries(['ArrowUpRight','Check','Code2','FileText','History','RefreshCw','Sparkles'].map(k=>[k,k]))};
 for(const name of ['PracticeReviewControls','ProblemTopics','ProblemBookmarks','ReviewFeedback','OrbitSelect','PersonalEditorial','SelectionIndicator','Dialog','ProblemReplay','LearningResponse','PlatformIcon'])dependencies['./'+name]={default:name};
 const component=moduleAt<{default:(p:Record<string,unknown>)=>Element}>('components/ProblemWorkspace.tsx',dependencies,{AbortController,encodeURIComponent,fetch:(input:string,options?:{signal?:AbortSignal})=>{const reply=deferred<{ok:boolean;json:()=>Promise<unknown>}>();reads.push({url:new URL(input,'https://orbit.test'),signal:options?.signal,reply});return reply.promise;},setInterval:(fn:()=>void)=>{refresh=fn;return 1;},clearInterval:()=>{},window:{addEventListener:(name:string,fn:(e:{preventDefault:()=>void;returnValue:string})=>void)=>{if(name==='beforeunload')unload.add(fn);},removeEventListener:(name:string,fn:(e:{preventDefault:()=>void;returnValue:string})=>void)=>{if(name==='beforeunload')unload.delete(fn);}},document:{addEventListener:()=>{},removeEventListener:()=>{}}}).default;
 const problem={id:'p',title:'Two Sum',notes:'Saved baseline',url:'https://leetcode.com/problems/two-sum/'} as Problem;
 const opened:Problem[]=[];
 const props={problem,continueConversation:(target:Problem)=>opened.push(target),draftStore,initialAttemptId,busy:false,close:()=>{},mutate:async(_path:string,payload:Record<string,unknown>)=>{const reply=deferred<Workspace|null>();mutations.push({payload,reply});return reply.promise;}};
 const render=()=>{let cycles=0;do{dirty=false;cursor=0;tree=component(props);if(++cycles>15)throw Error('Render did not settle');while(pending.length)pending.shift()!();}while(dirty);return tree;};
 const nodes=(v:unknown=tree):Element[]=>Array.isArray(v)?v.flatMap(x=>nodes(x??null)):v&&typeof v==='object'&&'props' in v?[v as Element,...nodes((v as Element).props.children??null)]:[];
 const text=(v:unknown=tree):string=>Array.isArray(v)?v.map(x=>text(x??null)).join(' '):v&&typeof v==='object'&&'props' in v?text((v as Element).props.children??null):typeof v==='string'||typeof v==='number'?String(v):'';
 const find=(f:(e:Element)=>boolean)=>{const e=nodes().find(f);assert.ok(e,'Expected control');return e;};
 const button=(label:string)=>find(e=>e.type==='button'&&text(e).trim()===label);
 const edit=(value:string)=>{find(e=>e.type==='textarea').props.onChange!({target:{value}});render();};
 const incoming=(notes:string)=>{props.problem={...props.problem,notes};render();};
 const click=(name:string)=>{const result=button(name).props.onClick!();render();return result;};
 const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve();render();};
 const saved=async(index=0)=>{const notes=mutations[index].payload.notes as string;props.problem={...props.problem,notes};mutations[index].reply.resolve({problems:[props.problem]} as Workspace);await settle();};
 const answer=async(index:number,value:unknown,ok=true)=>{reads[index].reply.resolve({ok,json:async()=>value});await settle();};render();return {opened,renderBeforeEffects:()=>{cursor=0;tree=component(props);},answer,reads,refresh:()=>{refresh();render();},props,render,nodes,text,find,button,edit,incoming,click,settle,saved,mutations,unload,draft:()=>find(e=>e.type==='textarea').props.value,closeAllowed:()=>tree.props.beforeClose as ()=>boolean,dispose:()=>effects.forEach(e=>e?.cleanup?.())};
}

function attempt(id:string){return {id,verdict:'Accepted',timestamp:'2026-11-07T10:00:00Z',language:'cpp',provider:'leetcode',codeKey:id};}
function page(ids=['a','b'],extra:Record<string,unknown>={}){return {problem:{id:'p',companies:[],revision:'No'},attempts:ids.map(attempt),total:ids.length,next:null,messages:[],findings:[],insights:[],periods:[],editingPeriods:0,coverage:{code:ids.length,accepted:ids.length},comparison:null,...extra};}
function paginated(){return labelled(['a',...Array.from({length:99},(_,i)=>'filler'+i)],{total:103,next:100});}
function comparison(id:string){return {...page(),comparison:{attempt:attempt(id),code:'source_'+id,previous:null,previousCode:null}};}
function code(h:ReturnType<typeof harness>){return h.nodes().filter(e=>e.type==='pre').map(e=>h.text(e)).join(' ');}
function choose(h:ReturnType<typeof harness>,id:string){h.find(e=>e.type==='button'&&e.props['aria-pressed']!==undefined&&h.text(e).includes('7 Nov')&&h.text(e).includes(id)).props.onClick!();h.render();}
// Fixtures label verdicts with IDs so the test selects the same visible timeline controls as a user.
function labelled(ids=['a','b'],extra:Record<string,unknown>={}){const result=page(ids,extra);result.attempts=result.attempts.map(a=>({...a,verdict:'Accepted '+a.id}));return result;}
test('a delayed previous comparison cannot replace the currently selected source',async()=>{
 const h=harness();await h.answer(0,labelled());assert.equal(h.reads[1].url.searchParams.get('attempt'),'a');
 const json=deferred<unknown>();h.reads[1].reply.resolve({ok:true,json:()=>json.promise});await h.settle();choose(h,'b');
 await h.answer(2,comparison('b'));assert.match(code(h),/source_b/);json.resolve(comparison('a'));await h.settle();assert.match(code(h),/source_b/);assert.doesNotMatch(code(h),/source_a/);h.dispose();
});
test('an aborted comparison error cannot overwrite the current successful selection',async()=>{
 const h=harness();await h.answer(0,labelled());choose(h,'b');await h.answer(2,comparison('b'));h.reads[1].reply.reject(Error('Obsolete error'));await h.settle();assert.doesNotMatch(h.text(),/Obsolete error/);assert.match(code(h),/source_b/);h.dispose();
});
test('a mismatched comparison response never supplies code or timing for the selection',async()=>{
 const h=harness();await h.answer(0,labelled());await h.answer(1,comparison('other'));assert.doesNotMatch(code(h),/source_other/);assert.match(h.text(),/selected submission/);h.dispose();
});
test('earlier history ignores repeated clicks and appends each attempt once',async()=>{
 const h=harness();await h.answer(0,paginated());const button=h.button('Earlier attempts');button.props.onClick!();button.props.onClick!();h.render();assert.equal(h.reads.length,3);await h.answer(2,labelled(['b','c'],{total:3}));assert.equal(h.nodes().filter(e=>e.type==='button'&&h.text(e).includes('Accepted b')).length,1);h.dispose();
});
test('a refreshed history wins over an older pending earlier-page response',async()=>{
 const h=harness();await h.answer(0,paginated());h.click('Earlier attempts');h.refresh();await h.answer(3,labelled(['new','a']));await h.answer(2,labelled(['obsolete'],{total:3}));assert.match(h.text(),/Accepted new/);assert.doesNotMatch(h.text(),/Accepted obsolete/);assert.equal(h.nodes().some(e=>e.type==='button'&&h.text(e).trim()==='Refreshing…'),false);h.dispose();
});
test('a canceled initial-history error cannot cover a refreshed history',async()=>{
 const h=harness();h.refresh();await h.answer(1,labelled());h.reads[0].reply.reject(Error('Stale history failure'));await h.settle();assert.doesNotMatch(h.text(),/Stale history failure/);h.dispose();
});
test('an old deep-linked attempt loads independently of the first history page',async()=>{
 const h=harness(undefined,'old');assert.equal(h.reads[1].url.searchParams.get('attempt'),'old');await h.answer(0,labelled(['a']));await h.answer(1,comparison('old'));assert.match(code(h),/source_old/);h.dispose();
});
test('failed pagination keeps loaded attempts and can retry the same offset',async()=>{
 const h=harness();await h.answer(0,paginated());h.click('Earlier attempts');h.reads[2].reply.reject(Error('Offline'));await h.settle();assert.match(h.text(),/Accepted a/);h.click('Retry earlier attempts');assert.equal(h.reads[3].url.searchParams.get('offset'),'100');await h.answer(3,labelled(['b'],{total:103,next:101}));assert.match(h.text(),/Accepted b/);h.dispose();
});

test('unavailable saved source is explained instead of rendered as an empty program',async()=>{
 const h=harness();await h.answer(0,labelled());const result=comparison('a');Object.assign(result.comparison,{code:'',codeUnavailable:true});await h.answer(1,result);assert.match(h.text(),/saved source is currently unavailable/);assert.equal(h.nodes().filter(e=>e.type==='pre').length,0);h.dispose();
});

test('background refresh prevents mixing an earlier page from the prior snapshot',async()=>{
 const h=harness();await h.answer(0,paginated());h.refresh();assert.equal(h.button('Refreshing…').props.disabled,true);h.button('Refreshing…').props.onClick!();assert.equal(h.reads.filter(r=>r.url.searchParams.get('offset')==='100').length,0);h.dispose();
});

test('switching selection hides prior code before the next effect runs',async()=>{
 const h=harness();await h.answer(0,labelled());await h.answer(1,comparison('a'));
 h.find(e=>e.type==='button'&&h.text(e).includes('Accepted b')).props.onClick!();h.renderBeforeEffects();assert.doesNotMatch(code(h),/source_a/);h.render();h.dispose();
});

test('journal hands off the problem directly and protects unsaved notes',async()=>{
 const h=harness();
 await h.answer(0,page([]));
 h.click('With Orby');h.click('Ask Orby about this problem');
 assert.equal(h.opened.length,1);assert.equal(h.opened[0].url,'https://leetcode.com/problems/two-sum/');
 h.click('My notes');h.edit('Unsaved next approach');h.click('With Orby');h.click('Ask Orby about this problem');
 assert.equal(h.opened.length,1);assert.match(h.text(),/You have unsaved notes/);
 h.dispose();
});

test('initial history failure replaces loading and retry only requests the timeline',async()=>{
 const h=harness();
 await h.answer(0,{error:'Read temporarily unavailable'},false);
 assert.match(h.text(),/Attempt history could not load/);
 assert.doesNotMatch(h.text(),/Loading your saved attempts|Your next attempt starts the timeline/);
 h.click('Retry history');
 assert.equal(h.reads.length,2);
 assert.equal(h.reads[1].url.searchParams.get('offset'),'0');
 await h.answer(1,page([]));
 assert.match(h.text(),/Your next attempt starts the timeline/);
 assert.doesNotMatch(h.text(),/Retry history/);
 h.dispose();
});

test('retrying failed code only fetches that submission and preserves notes and timeline',async()=>{
 const h=harness();
 await h.answer(0,labelled());
 await h.answer(1,{error:'Code read temporarily unavailable'},false);
 assert.match(h.text(),/Submitted code could not load/);
 assert.match(h.text(),/Accepted a|Accepted b/);
 h.click('My notes');h.edit('A note to keep');
 assert.doesNotMatch(h.text(),/Retry submitted code/);
 h.click('Attempts');h.click('Retry submitted code');
 assert.equal(h.reads.length,3);
 assert.equal(h.reads[2].url.searchParams.get('attempt'),'a');
 await h.answer(2,comparison('a'));
 assert.match(code(h),/source_a/);
 assert.doesNotMatch(h.text(),/Retry submitted code/);
 h.click('My notes');assert.equal(h.draft(),'A note to keep');
 h.dispose();
});

test('a failed background timeline refresh keeps selected code and retries history alone',async()=>{
 const h=harness();
 await h.answer(0,labelled());await h.answer(1,comparison('a'));
 h.refresh();
 await h.answer(2,{error:'History read temporarily unavailable'},false);
 await h.answer(3,comparison('a'));
 assert.match(h.text(),/Attempt history could not refresh/);
 assert.match(code(h),/source_a/);
 h.click('Retry history');
 assert.equal(h.reads.length,5);
 assert.equal(h.reads[4].url.searchParams.get('offset'),'0');
 await h.answer(4,labelled(['b','a']));
 assert.match(code(h),/source_a/);
 assert.doesNotMatch(h.text(),/Retry history/);
 h.dispose();
});

test('manual comparison reads only the chosen earlier source and exits to full code without changing the saved reference',async()=>{
 const h=harness(undefined,'c');
 const older={...attempt('a'),timestamp:'2026-11-06T10:00:00Z',verdict:'Wrong Answer'};
 const prior={...attempt('b'),verdict:'Time Limit Exceeded'};
 const current={...attempt('c'),timestamp:'2026-11-08T10:00:00Z'};
 await h.answer(0,page([],{attempts:[current,prior,older],total:3}));
 await h.answer(1,{comparison:{attempt:current,code:'int c;',previous:prior,previousCode:'int b;'}});
 assert.match(code(h),/int b;/);
 h.click('Compare attempts');
 assert.equal(h.reads.length,2);
 h.find(e=>e.type==='select').props.onChange!({target:{value:'a'}});h.render();
 assert.equal(h.reads.length,2);
 h.click('Compare');
 assert.equal(h.reads.length,3);
 assert.equal(h.reads[2].url.searchParams.get('attempt'),'a');
 assert.equal(h.reads[2].url.searchParams.get('source'),'only');
 await h.answer(2,{attemptId:'a',code:'int a;',codeUnavailable:false});
 assert.match(code(h),/Added:[\s\S]*int c;[\s\S]*Removed:[\s\S]*int a;/);
 assert.doesNotMatch(code(h),/int b;/);
 h.click('Show full code');
 assert.equal(code(h).trim(),'int c;');
 h.click('Compare previous');
 assert.match(code(h),/int b;/);
 h.dispose();
});

test('switching comparison baselines discards stale responses and retry preserves full After source',async()=>{
 const h=harness(undefined,'c');
 const attempts=['c','b','a'].map((id,index)=>({...attempt(id),timestamp:`2026-11-0${8-index}T10:00:00Z`}));
 const [current]=attempts;
 await h.answer(0,page([],{attempts,total:3}));
 await h.answer(1,{comparison:{attempt:current,code:'int current;',previous:null,previousCode:null}});
 h.click('Compare attempts');
 const chooseBefore=(value:string)=>{h.find(e=>e.type==='select').props.onChange!({target:{value}});h.render();};
 chooseBefore('b');h.click('Compare');
 chooseBefore('a');h.click('Compare');
 assert.equal(h.reads[2].signal?.aborted,true);
 await h.answer(3,{attemptId:'a',code:'',codeUnavailable:true});
 assert.match(code(h),/int current;/);
 assert.match(h.text(),/Retry comparison/);
 await h.answer(2,{attemptId:'b',code:'int obsolete;',codeUnavailable:false});
 assert.doesNotMatch(code(h),/obsolete/);
 h.click('Retry comparison');
 assert.equal(h.reads[4].url.searchParams.get('attempt'),'a');
 await h.answer(4,{attemptId:'a',code:'int earlier;',codeUnavailable:false});
 assert.match(code(h),/Removed:[\s\S]*int earlier;/);
 h.dispose();
});
