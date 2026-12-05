import test from 'node:test';
import assert from 'node:assert/strict';
import * as workspaceDrafts from '../lib/client/workspace-drafts.ts';
import {moduleAt} from './fixtures/module-at.ts';
import type {Problem,Workspace} from '../lib/domain/types.ts';
type Props=Record<string,unknown>&{children?:unknown;onClick?:()=>unknown;onChange?:(e:{target:{value:string}})=>void};
type Element={type:unknown;props:Props};
function deferred<T>(){let resolve!:(value:T)=>void,reject!:(reason:Error)=>void;const promise=new Promise<T>((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function harness(draftStore?:workspaceDrafts.WorkspaceDraftStore){
 const slots:unknown[]=[],effects:{deps:unknown[];cleanup?:()=>void}[]=[],pending:(()=>void)[]=[],unload=new Set<(e:{preventDefault:()=>void;returnValue:string})=>void>(),requests:{payload:Record<string,unknown>;reply:ReturnType<typeof deferred<Workspace|null>>}[]=[];
 let cursor=0,dirty=false,tree:Element;
 const react={useState:(initial:unknown)=>{const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],(value:unknown)=>{const next=typeof value==='function'?value(slots[i]):value;if(!Object.is(next,slots[i])){slots[i]=next;dirty=true;}}];},useRef:(initial:unknown)=>{const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i];},useEffect:(effect:()=>void|(()=>void),deps:unknown[])=>{const i=cursor++,old=effects[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j]))){old?.cleanup?.();effects[i]={deps};pending.push(()=>{effects[i].cleanup=effect()||undefined;});}}};
 const element=(type:unknown,props:Props)=>({type,props});
 const dependencies:Record<string,unknown>={'@/lib/client/workspace-drafts':workspaceDrafts,react,'react/jsx-runtime':{jsx:element,jsxs:element},'@/lib/domain/problem-metadata':{problemTopics:()=>[]},'@/lib/domain/personal-difficulty':{personalDifficulty:()=> 'Unrated'},'@/lib/domain/diff':{diffLines:()=>[]},'lucide-react':Object.fromEntries(['ArrowUpRight','Check','Code2','FileText','History','RefreshCw','Sparkles'].map(k=>[k,k]))};
 for(const name of ['PracticeReviewControls','ProblemTopics','ProblemBookmarks','ReviewFeedback','OrbitSelect','PersonalEditorial','SelectionIndicator','Dialog','ProblemReplay','LearningResponse','PlatformIcon'])dependencies['./'+name]={default:name};
 const component=moduleAt<{default:(p:Record<string,unknown>)=>Element}>('components/ProblemWorkspace.tsx',dependencies,{AbortController,encodeURIComponent,fetch:()=>new Promise(()=>{}),setInterval:()=>1,clearInterval:()=>{},window:{addEventListener:(name:string,fn:(e:{preventDefault:()=>void;returnValue:string})=>void)=>{if(name==='beforeunload')unload.add(fn);},removeEventListener:(name:string,fn:(e:{preventDefault:()=>void;returnValue:string})=>void)=>{if(name==='beforeunload')unload.delete(fn);}},document:{addEventListener:()=>{},removeEventListener:()=>{}}}).default;
 const problem={id:'p',title:'Two Sum',notes:'Saved baseline',url:'https://leetcode.com/problems/two-sum/'} as Problem;
 const props={problem,draftStore,busy:false,close:()=>{},mutate:async(_path:string,payload:Record<string,unknown>)=>{const reply=deferred<Workspace|null>();requests.push({payload,reply});return reply.promise;}};
 const render=()=>{let cycles=0;do{dirty=false;cursor=0;tree=component(props);if(++cycles>15)throw Error('Render did not settle');}while(dirty);while(pending.length)pending.shift()!();return tree;};
 const nodes=(v:unknown=tree):Element[]=>Array.isArray(v)?v.flatMap(x=>nodes(x??null)):v&&typeof v==='object'&&'props' in v?[v as Element,...nodes((v as Element).props.children??null)]:[];
 const text=(v:unknown=tree):string=>Array.isArray(v)?v.map(x=>text(x??null)).join(' '):v&&typeof v==='object'&&'props' in v?text((v as Element).props.children??null):typeof v==='string'||typeof v==='number'?String(v):'';
 const find=(f:(e:Element)=>boolean)=>{const e=nodes().find(f);assert.ok(e,'Expected control');return e;};
 const button=(label:string)=>find(e=>e.type==='button'&&text(e).trim()===label);
 const edit=(value:string)=>{find(e=>e.type==='textarea').props.onChange!({target:{value}});render();};
 const incoming=(notes:string)=>{props.problem={...props.problem,notes};render();};
 const click=(name:string)=>{const result=button(name).props.onClick!();render();return result;};
 const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve();render();};
 const saved=async(index=0)=>{const notes=requests[index].payload.notes as string;props.problem={...props.problem,notes};requests[index].reply.resolve({problems:[props.problem]} as Workspace);await settle();};
 render();click('My notes');return {props,render,nodes,text,find,button,edit,incoming,click,settle,saved,requests,unload,draft:()=>find(e=>e.type==='textarea').props.value,closeAllowed:()=>tree.props.beforeClose as ()=>boolean,dispose:()=>effects.forEach(e=>e?.cleanup?.())};
}
test('clean notes adopt external updates, dirty drafts keep their original baseline',()=>{
 const h=harness();h.incoming('New remote');assert.equal(h.draft(),'New remote');h.edit('My draft');h.incoming('Another remote');assert.equal(h.draft(),'My draft');assert.match(h.text(),/A newer note was saved elsewhere/);assert.equal(h.button('Save notes').props.disabled,true);h.click('Replace saved note with my draft');assert.deepEqual(h.requests.map(r=>JSON.parse(JSON.stringify(r.payload))),[{id:'p',notes:'My draft',expectedNotes:'Another remote'}]);h.dispose();
});
test('failed saves preserve the draft, retry baseline and close/refresh protection',async()=>{
 const h=harness();h.edit('Keep this');h.click('Save notes');h.requests[0].reply.resolve(null);await h.settle();assert.equal(h.draft(),'Keep this');assert.match(h.text(),/Notes could not save/);assert.equal(h.unload.size,1);assert.equal(h.closeAllowed()(),false);h.click('Save notes');assert.equal(h.requests[1].payload.expectedNotes,'Saved baseline');await h.saved(1);assert.equal(h.draft(),'Keep this');assert.match(h.text(),/All note edits saved/);assert.equal(h.unload.size,0);assert.equal(h.closeAllowed()(),true);h.dispose();
});
test('typing during an in-flight save keeps the later edit unsaved and guards duplicate submissions',async()=>{
 const h=harness();h.edit('First edit');h.click('Save notes');h.click('Save notes');assert.equal(h.requests.length,1);h.edit('Later edit');await h.saved();assert.equal(h.draft(),'Later edit');assert.match(h.text(),/Unsaved note edits/);assert.equal(h.unload.size,1);h.click('Save notes');assert.equal(h.requests[1].payload.expectedNotes,'First edit');assert.equal(h.requests[1].payload.notes,'Later edit');h.dispose();
});
test('a rejected save promise restores controls and keeps the draft',async()=>{
 const h=harness();h.edit('Unsent note');h.click('Save notes');h.requests[0].reply.reject(Error('Offline'));await h.settle();assert.equal(h.draft(),'Unsent note');assert.equal(h.button('Save notes').props.disabled,false);assert.match(h.text(),/Please retry/);h.dispose();
});
test('conflicting saved version can be explicitly chosen, including an empty note',()=>{
 const h=harness();h.edit('My draft');h.incoming('');assert.equal(h.draft(),'My draft');h.click('Use saved note');assert.equal(h.draft(),'');assert.match(h.text(),/All note edits saved/);assert.equal(h.unload.size,0);h.dispose();
});
test('an external save identical to the draft confirms it without a conflict',()=>{
 const h=harness();h.edit('Same note');h.incoming('Same note');assert.equal(h.draft(),'Same note');assert.match(h.text(),/All note edits saved/);assert.doesNotMatch(h.text(),/newer note was saved/);assert.equal(h.unload.size,0);h.dispose();
});
test('unsaved notes register a standard browser-leave warning and remove it on unmount',()=>{
 const h=harness();assert.equal(h.unload.size,0);h.edit('Unfinished');let prevented=false;const event={preventDefault:()=>{prevented=true;},returnValue:'unchanged'};h.unload.forEach(fn=>fn(event));assert.equal(prevented,true);assert.equal(event.returnValue,'');h.dispose();assert.equal(h.unload.size,0);
});
test('over-limit notes are retained with an explanation and cannot be sent',()=>{
 const h=harness();h.edit('a'.repeat(10001));assert.equal(String(h.draft()).length,10001);assert.equal(h.button('Save notes').props.disabled,true);assert.match(h.text(),/Shorten your draft/);h.dispose();
});
test('reverting the draft while a save is pending still prevents closing mid-save',async()=>{
 const h=harness();h.edit('Being saved');h.click('Save notes');h.edit('Saved baseline');assert.equal(h.closeAllowed()(),false);h.render();assert.equal(h.button('Discard edits & close').props.disabled,true);assert.match(h.text(),/Wait for the save to finish/);assert.equal(h.unload.size,1);await h.saved();assert.equal(h.draft(),'Saved baseline');assert.match(h.text(),/Unsaved note edits/);h.dispose();
});

test('note drafts survive journal unmount and remount with the same workspace store',()=>{
 const store=workspaceDrafts.createWorkspaceDraftStore(),a=harness(store);a.edit('Back-navigation draft');a.dispose();const b=harness(store);assert.equal(b.draft(),'Back-navigation draft');assert.match(b.text(),/Unsaved note edits/);b.closeAllowed()();b.render();b.click('Discard edits & close');assert.equal(store.note('p'),undefined);b.dispose();
});
