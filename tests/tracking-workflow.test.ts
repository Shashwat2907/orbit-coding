import {test} from 'node:test';
import assert from 'node:assert/strict';
import {solveTiming} from '../lib/domain/solve-timing.ts';
import {trackerPage} from '../lib/domain/tracker-query.ts';
import {repairProblemLink,companyTags} from '../lib/domain/company-tags.ts';
import {practiceKind,learningQueue} from '../lib/domain/learning-queue.ts';
import {attemptReview} from '../lib/domain/attempt-review.ts';
import {reconcile} from '../lib/domain/reconcile.ts';
import type {Workspace,Attempt,Problem} from '../lib/domain/types.ts';
const problem={id:'p',title:'Two Sum',url:'https://leetcode.com/problems/two-sum/',difficulty:'Hard',notes:'My invariant',revision:'No'} as Problem;
const attempt=(id:string,at:string,verdict='Accepted')=>({id,provider:'leetcode',providerId:id,problemUrl:problem.url,title:problem.title,timestamp:at,verdict,editorEpisodeId:'episode',language:'cpp',assistance:'Unknown'}) as Attempt;
test('automatic time unions overlapping device intervals and separates attempt effort from wall clock',()=>{
 const first=attempt('1','2026-10-11T07:00:10Z','Wrong Answer'),second=attempt('2','2026-10-11T07:01:00Z');
 const events=[{episodeId:'episode',occurredAt:'2026-10-11T07:00:05Z',activeMs:5000},{episodeId:'episode',occurredAt:'2026-10-11T07:00:05Z',activeMs:5000},{episodeId:'episode',occurredAt:'2026-10-11T07:00:15Z',activeMs:5000},{episodeId:'episode',occurredAt:'2026-10-11T07:01:05Z',activeMs:5000}];
 const result=solveTiming(second,[first,second],events)!;assert.equal(result.observedSeconds,10);assert.equal(result.attemptSeconds,5);assert.equal(result.elapsedSeconds,60);assert.equal(result.coverage,'partial');
 assert.equal(solveTiming({...second,editorEpisodeId:undefined},[first,second],events),undefined);
});
test('latest-solved filters use full attempt history, personal difficulty and sourced company identity',()=>{
 const old=attempt('old','2026-01-01T00:00:00Z'),newer=attempt('new','2026-10-11T00:00:00Z','Wrong Answer');
 const f={kind:'problems' as const,query:'',platform:'leetcode',status:'solved',difficulty:'Hard',company:'Amazon',sort:'solved',offset:0,limit:40};
 const result=trackerPage([problem],[old,newer],f);assert.equal(result.total,1);assert.equal(result.records[0].latestSolve.id,'old');assert.equal(result.records[0].latest.id,'new');assert.equal(result.records[0].notes,'My invariant');
 assert.equal(trackerPage([problem],[old,newer],{...f,difficulty:'Easy'}).total,0);
 assert.equal(trackerPage([problem],[old,newer],{...f,kind:'attempts',status:'unsolved',company:''}).records[0].id,'new');
});
test('company sources are exact canonical matches with pinned historical provenance',()=>{const tags=companyTags(problem.url+'description/');assert.ok(tags.length>0);assert.ok(tags.every(t=>t.sourceUrl.includes('/blob/')&&t.window?.includes('2026')));assert.deepEqual(companyTags('https://codeforces.com/problemset/problem/1/A'),[]);assert.deepEqual(companyTags('https://leetcode.com/problems/not-a-real-problem/'),[]);});
test('revisions require a task or explicit evidence, never just a gap after acceptance',()=>{
 const old=attempt('old','2026-10-09T00:00:00Z'),next=attempt('new','2026-10-11T00:00:00Z');assert.equal(practiceKind(next,[old,next],[]),'resubmission');
 const task={id:'revision',track:'dsa',type:'Revision',instructions:'Recall from a blank editor',resource:problem.url,date:'2026-10-11',status:'not_started',scope:'Core'} as any;
 assert.equal(practiceKind({...next,taskId:task.id},[old,next],[task]),'revision');
 const state={tasks:[task],problems:[problem],attempts:[old],messages:[],setupAcknowledged:true,settings:{startDate:'2026-10-01'}} as unknown as Workspace;
 const queue=learningQueue(state,'2026-10-11');assert.equal(queue.revisions[0].state,'due');assert.equal(queue.revisions[0].taskId,'revision');assert.equal(state.tasks[0].date,'2026-10-11');
 state.tasks[0].status='solved';assert.equal(learningQueue(state,'2026-10-12').checks.length,1);assert.equal(learningQueue(state,'2026-10-12').missed.length,0);
});
test('semantic review persists through background merge while user corrections win',()=>{
 const base={tasks:[],attempts:[],jobs:[],connections:[],messages:[],insights:[{id:'analysis-a',body:'old',correction:undefined}],sheetBaselines:{},aiUsage:{date:'2026-10-11',count:0}} as unknown as Workspace;
 const observed=structuredClone(base),current=structuredClone(base);observed.insights[0].body='Specific code improvement';current.insights[0].correction='This was an assisted solve';
 const merged=reconcile(base,observed,current);assert.equal(merged.insights[0].body,'Specific code improvement');assert.equal(merged.insights[0].correction,'This was an assisted solve');
});
test('editorial validation rejects missing approaches and unsupported categories',()=>{assert.equal(attemptReview.safeParse({classification:'pivot',summary:'A different method',changes:[],editorial:[],uncertainty:'Missing statement',recallPrompt:'Trace your invariant'}).success,false);});
test('explicit validation evidence never becomes practice but later real conversation remains',async()=>{const {learningAttempt,learningMessages}=await import('../lib/domain/learning-evidence.ts');assert.equal(learningAttempt({...attempt('a','2026-10-11T00:00:00Z'),providerId:'local-test-123'}),false);const messages=[{id:'q',role:'user',conversationId:'problem',text:'Validation only, not a learning solve: check memory'},{id:'a',role:'assistant',conversationId:'problem',text:'Test answer'},{id:'r',role:'user',conversationId:'problem',text:'Now explain my real invariant'},{id:'s',role:'assistant',conversationId:'problem',text:'Real answer'}] as any;assert.deepEqual(learningMessages(messages).map(m=>m.id),['r','s']);});
test('solving effort includes page reloads and pauses but separates a later accepted revision',()=>{const a=attempt('a','2026-10-11T07:02:00Z');const events=[{episodeId:'first-page',occurredAt:'2026-10-11T07:00:05Z',activeMs:5000},{episodeId:'episode',occurredAt:'2026-10-11T07:01:05Z',activeMs:5000},{episodeId:'episode',occurredAt:'2026-10-11T07:03:05Z',activeMs:5000}];assert.equal(solveTiming(a,[a],events)?.observedSeconds,10);const revision=attempt('r','2026-10-11T07:04:00Z');assert.equal(solveTiming(revision,[a,revision],events)?.observedSeconds,5);});
test('network submission keeps its source and matching editor period through the verdict',async()=>{
 const {readFile}=await import('node:fs/promises'),vm=await import('node:vm');
 const listeners:((e:any)=>unknown)[]=[],captured:any[]=[];
 const window={addEventListener:(_type:string,handler:(e:any)=>unknown)=>listeners.push(handler),postMessage:()=>{}};
 const origin='https://leetcode.com';
 const sandbox=vm.createContext({window,location:{hostname:'leetcode.com',origin,pathname:'/problems/two-sum/',href:origin+'/problems/two-sum/'},document:{title:'Two Sum - LeetCode',querySelector:(selector:string)=>selector.includes('data-track-load')?{innerText:'Two Sum: find indices of a pair with the target sum.'}:null,querySelectorAll:()=>[],addEventListener:()=>{},body:{}},chrome:{runtime:{sendMessage:async(m:any)=>{captured.push(m);return {ok:true};},onMessage:{addListener:()=>{}}},storage:{local:{get:async()=>({pendingLC:[]}),set:async()=>{},remove:async()=>{}}}},MutationObserver:class{observe(){}},Date,crypto,URL,setTimeout,clearTimeout,setInterval,clearInterval});
 vm.runInContext(await readFile(new URL('../extension/problem-context.js',import.meta.url),'utf8'),sandbox);
 vm.runInContext(await readFile(new URL('../extension/capture.js',import.meta.url),'utf8'),sandbox);
 const emit=async(data:any)=>{for(const listener of listeners)await listener({source:window,origin,data});};
 await emit({channel:'orbit-replay-state',episodeId:'captured-period',problemUrl:problem.url});
 const input={provider:'leetcode',providerId:'1234',problemUrl:problem.url,title:'Two Sum',timestamp:'2026-10-11T10:00:00Z',language:'cpp',code:'return result;'};
 await emit({channel:'orbit-platform',type:'submitted',payload:input});
 await emit({channel:'orbit-platform',type:'verdict',payload:{providerId:'1234',verdict:'Accepted'}});
 assert.equal(captured[0].payload.editorEpisodeId,'captured-period');assert.equal(captured[0].payload.code,'return result;');assert.equal(captured[0].payload.verdict,'Accepted');assert.equal(captured[0].payload.statement,'Two Sum: find indices of a pair with the target sum.');
 await emit({channel:'orbit-platform',type:'submitted',payload:{...input,providerId:'1235',problemUrl:'https://leetcode.com/problems/three-sum/'}});
 await emit({channel:'orbit-platform',type:'verdict',payload:{providerId:'1235',verdict:'Wrong Answer'}});
 assert.equal(captured[1].payload.editorEpisodeId,undefined);assert.equal(captured[1].payload.statement,undefined);
});

test('imported display text is repaired only by a matching published ID and title, preserving its original cell',()=>{const p={...problem,url:'121. Best Time to Buy and Sell Stock',title:'121. Best Time To Buy And Sell Stock'};repairProblemLink(p);assert.equal(p.url,'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/');assert.equal(p.importedUrl,'121. Best Time to Buy and Sell Stock');const other={...problem,url:'121. A different problem'};repairProblemLink(other);assert.equal(other.url,'121. A different problem');});

test('canonical discovery joins repaired imports to every attempt while retaining original notes and records',()=>{const original={...problem,id:'sheet',sourceRow:2,title:'Best Time to Buy and Sell Stock',url:'121. Best Time to Buy and Sell Stock',notes:'My original trace'};const captured={...original,id:'capture',sourceRow:0,url:'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/',notes:''};const a={...attempt('latest','2026-10-11T00:00:00Z'),problemUrl:captured.url};const filters={kind:'problems' as const,query:'',platform:'all',status:'all',difficulty:'',company:'',sort:'recent',offset:0,limit:40};const result=trackerPage([captured,original],[a],filters);assert.equal(result.total,1);assert.equal(result.records[0].id,'sheet');assert.equal(result.records[0].notes,'My original trace');assert.equal(result.records[0].attemptCount,1);assert.equal(original.url,'121. Best Time to Buy and Sell Stock');assert.equal(trackerPage([captured,original],[a],{...filters,kind:'attempts'}).records[0].problemId,'sheet');});

test('problem-work timing includes reading, unions duplicates, and keeps revisions separate without inventing old coverage',()=>{
 const first=attempt('first','2026-10-11T07:00:10Z','Wrong Answer'), solved=attempt('solved','2026-10-11T07:00:20Z');
 const events=[{episodeId:'episode',occurredAt:'2026-10-11T07:00:05Z',activeMs:0,engagedMs:5000},{episodeId:'episode',occurredAt:'2026-10-11T07:00:10Z',activeMs:3000,engagedMs:5000},{episodeId:'episode',occurredAt:'2026-10-11T07:00:10Z',activeMs:3000,engagedMs:5000},{episodeId:'episode',occurredAt:'2026-10-11T07:00:20Z',activeMs:5000,engagedMs:5000},{episodeId:'revision-page',occurredAt:'2026-10-11T07:01:05Z',activeMs:1000,engagedMs:5000}];
 const time=solveTiming(solved,[first,solved],events)!;assert.equal(time.observedSeconds,8);assert.equal(time.engagedSeconds,15);assert.equal(time.engagedAttemptSeconds,5);assert.equal(time.elapsedSeconds,20);
 const revision={...attempt('revision','2026-10-11T07:01:10Z'),editorEpisodeId:'revision-page'};const later=solveTiming(revision,[first,solved,revision],events)!;assert.equal(later.observedSeconds,1);assert.equal(later.engagedSeconds,5);assert.equal(later.elapsedSeconds,10);
 const legacy=events.map(({engagedMs,...event})=>event);assert.equal(solveTiming(solved,[first,solved],legacy)?.engagedSeconds,undefined);
});

test('markers without observed work never fabricate zero-second solve timing',()=>{
 const a=attempt('empty','2026-10-11T07:00:10Z');assert.equal(solveTiming(a,[a],[{episodeId:'episode',occurredAt:'2026-10-11T07:00:05Z',activeMs:0,engagedMs:0}]),undefined);
});
