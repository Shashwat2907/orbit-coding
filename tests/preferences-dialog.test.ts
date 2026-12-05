import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleAt} from './fixtures/module-at.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import * as preferences from '../lib/domain/preference-edit.ts';
import {defaultWindows} from '../lib/domain/planning.ts';
import type {Workspace} from '../lib/domain/types';
type Element={type:unknown;props:Record<string,unknown>&{beforeClose?:()=>boolean;children?:unknown;onClick?:()=>unknown;onChange?:(event:{target:{value:string;checked:boolean}})=>unknown;disabled?:boolean;value?:string}};
type Reply={ok:boolean;json:()=>Promise<unknown>};
function deferred<T>(){let resolve!:(value:T)=>void,reject!:(reason:Error)=>void;const promise=new Promise<T>((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function harness(configure?:(s:Workspace)=>void){
 const states:unknown[]=[],effects:{deps:unknown[];cleanup?:()=>void}[]=[],pending:(()=>void)[]=[],timers=new Map<number,()=>void>(),reads:{signal:AbortSignal;reply:ReturnType<typeof deferred<Reply>>}[]=[],calls:{path:string;payload:Record<string,unknown>;method?:string;result:ReturnType<typeof deferred<Workspace|null>>}[]=[];
 let cursor=0,timerId=0,closed=0,previews=0,tree:Element;
 const effect=(fn:()=>void|(()=>void),deps:unknown[])=>{const i=cursor++,old=effects[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j]))){old?.cleanup?.();effects[i]={deps};pending.push(()=>{effects[i].cleanup=fn()||undefined;});}};
 const react={useState:(value:unknown)=>{const i=cursor++;if(!(i in states))states[i]=value;return [states[i],(v:unknown)=>{states[i]=typeof v==='function'?v(states[i]):v;}];},useRef:(value:unknown)=>{const i=cursor++;if(!(i in states))states[i]={current:value};return states[i];},useEffect:effect,useLayoutEffect:effect};
 const jsx=(type:unknown,props:Element['props'])=>({type,props});
 const component=moduleAt<{default:(props:Record<string,unknown>)=>Element}>('components/PreferencesDialog.tsx',{
  react,'react/jsx-runtime':{jsx,jsxs:jsx},'lucide-react':{Clock3:'clock',Download:'download',Upload:'upload',Plus:'plus',X:'x'},'./Dialog':{default:'dialog'},'@/lib/domain/preference-edit':preferences,'@/lib/domain/planning':{defaultWindows},
 },{AbortController,fetch:(_url:string,{signal}:{signal:AbortSignal})=>{const reply=deferred<Reply>();reads.push({signal,reply});return reply.promise;},setTimeout:(fn:()=>void)=>{timers.set(++timerId,fn);return timerId;},clearTimeout:(id:number)=>timers.delete(id)}).default;
 const props={day:'2026-11-07',error:'',s:initialWorkspace(),busy:false,preview:()=>{previews++;},notifications:()=>{},exportData:()=>{},restore:()=>{},mutate:(path:string,payload:Record<string,unknown>,method?:string)=>{const result=deferred<Workspace|null>();calls.push({path,payload:structuredClone(payload),method,result});return result.promise;},onClose:()=>{closed++;}};
 Object.assign(props.s.settings,{weekdayMinutes:120,weekendMinutes:180,maintenanceMinutes:30,windows:structuredClone(defaultWindows)});configure?.(props.s);props.s.identity={name:'Synthetic learner',username:'preview',handles:{leetcode:'preview',codeforces:'preview',github:'preview'}};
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
 render();return {props,render,text,find,nodes,button,input,type,click,calls,reads,answer,health,settle,closed:()=>closed,previews:()=>previews,dispose:()=>effects.forEach(e=>e?.cleanup?.()),tick:()=>{[...timers.values()].forEach(fn=>fn());timers.clear();render();}};
}
async function complete(h:ReturnType<typeof harness>,index=0){const s=structuredClone(h.props.s);preferences.applyPreferenceEdit(s.settings,h.calls[index].payload.preferenceEdit);s.revision++;await h.answer(index,s);return s;}
test('minute changes require explicit save and an empty field is not converted into zero',async()=>{
 const h=harness();h.type('Normal weekday target (minutes)','');assert.equal(h.calls.length,0);assert.equal(h.button('Save normal week').props.disabled,true);assert.match(h.text(),/Empty fields are not saved as zero/);h.type('Normal weekday target (minutes)','90');assert.equal(h.calls.length,0);h.click('Save normal week');assert.equal(h.calls.length,1);assert.equal((h.calls[0].payload.preferenceEdit as preferences.PreferenceEdit&{kind:'defaults'}).values.weekdayMinutes,90);await complete(h);assert.match(h.text(),/Saved to your workspace/);h.dispose();
});
test('failed saves retain entries and the original precondition for explicit retry',async()=>{
 const h=harness();h.type('Normal weekday target (minutes)','150');h.click('Save normal week');await h.answer(0,null);assert.match(h.text(),/edits are kept/);assert.equal(h.input('Normal weekday target (minutes)').props.value,'150');h.click('Save normal week');assert.deepEqual(h.calls[0].payload,h.calls[1].payload);await complete(h,1);assert.equal(h.props.s.settings.weekdayMinutes,150);h.dispose();
});
test('a slow save keeps newer typing and blocks recovery until the unsaved change is resolved',async()=>{
 const h=harness();h.type('Normal weekday target (minutes)','150');h.click('Save normal week');h.type('Normal weekday target (minutes)','180');await complete(h);assert.equal(h.input('Normal weekday target (minutes)').props.value,'180');assert.match(h.text(),/newer edits are still unsaved/);assert.equal(h.button('Preview recovery').props.disabled,true);h.click('Save normal week');await complete(h,1);assert.equal(h.button('Preview recovery').props.disabled,false);h.dispose();
});
test('switching dates keeps each draft and a delayed reply does not replace the selected date',async()=>{
 const h=harness();h.props.s.settings.availability={'2026-11-08':{collegeMinutes:10,homeworkMinutes:5,availableMinutes:240}};h.type('Available between classes · minutes','30');h.click('Save this day');h.type('Date','2026-11-08');h.type('Unfinished college work · minutes','20');await complete(h);assert.equal(h.input('Date').props.value,'2026-11-08');assert.equal(h.input('Unfinished college work · minutes').props.value,'20');h.type('Date','2026-11-07');assert.equal(h.input('Available between classes · minutes').props.value,'30');h.type('Date','2026-11-08');h.click('Save this day');await complete(h,1);assert.equal(h.props.s.settings.availability?.['2026-11-08'].availableMinutes,240);assert(h.props.s.settings.availability?.['2026-11-07']);h.dispose();
});
test('conflicting saved values remain available for an explicit reset without discarding the draft automatically',async()=>{
 const h=harness();h.type('Normal weekday target (minutes)','150');h.props.s.settings.weekdayMinutes=210;h.props.error='These preferences changed on another device.';h.render();assert.equal(h.input('Normal weekday target (minutes)').props.value,'150');h.click('Save normal week');await h.answer(0,null);assert.match(h.text(),/changed on another device/);h.click('Reset normal week to saved values');assert.equal(h.input('Normal weekday target (minutes)').props.value,'210');h.type('Normal weekday target (minutes)','180');h.click('Save normal week');assert.equal((h.calls[1].payload.preferenceEdit as preferences.PreferenceEdit&{kind:'defaults'}).expected.weekdayMinutes,210);h.dispose();
});
test('overlapping windows are invalid and the only block cannot be removed',()=>{
 const h=harness();const weekday=h.find(n=>n.type==='section'&&n.props['aria-label']==='Weekday windows'),inputs=h.nodes(weekday).filter(n=>n.type==='input');inputs[2].props.onChange!({target:{value:'07:30',checked:false}});h.render();assert.equal(h.button('Save recurring windows').props.disabled,true);assert.match(h.text(),/cannot overlap/);h.dispose();
 const one=harness(s=>{s.settings.windows={weekday:[{time:'07:00',minutes:60,label:'Study'}],weekend:[{time:'07:00',minutes:60,label:'Study'}]};});assert.equal(one.find(n=>n.type==='button'&&n.props['aria-label']==='Remove weekday window 1').props.disabled,true);one.dispose();
});
test('reminders save as a group, and invalid times are kept for correction rather than sent',()=>{
 const h=harness();h.type('Morning check-in','');assert.equal(h.calls.length,0);assert.equal(h.button('Save reminder preferences').props.disabled,true);h.type('Morning check-in','08:15');h.click('Save reminder preferences');const edit=h.calls[0].payload.preferenceEdit as preferences.PreferenceEdit&{kind:'reminders'};assert.equal(edit.kind,'reminders');assert.equal(edit.values.startReminder,'08:15');assert.equal(edit.expected.startReminder,'07:00');h.dispose();
});
test('absence additions and removals send one dated operation, retaining other saved absences',async()=>{
 const h=harness();h.props.s.settings.absences=['2026-11-09'];h.render();h.type('Planned absence','2026-11-08');h.click('Add absence');await complete(h);assert.deepEqual(h.props.s.settings.absences,['2026-11-08','2026-11-09']);h.find(n=>n.type==='button'&&n.props['aria-label']==='Remove absence on 2026-11-08').props.onClick!();h.render();await complete(h,1);assert.deepEqual(h.props.s.settings.absences,['2026-11-09']);h.dispose();
});
test('unsaved close is explicit, reset releases recovery, and completion after unmount is ignored',async()=>{
 const h=harness();h.type('Normal weekday target (minutes)','150');assert.equal(h.find(n=>n.type==='dialog').props.beforeClose!(),false);h.render();assert.match(h.text(),/unsaved preferences/);h.click('Keep editing');h.click('Reset normal week to saved values');assert.equal(h.find(n=>n.type==='dialog').props.beforeClose!(),true);h.click('Preview recovery');assert.equal(h.previews(),1);h.type('Normal weekday target (minutes)','180');h.click('Save normal week');h.dispose();await complete(h);assert.doesNotMatch(h.text(),/Saved to your workspace/);
});
