import * as geminiModel from '../lib/domain/gemini-model.ts';
import * as learningProfile from '../lib/domain/learning-profile.ts';
import * as sessionGemini from '../lib/server/session-gemini.ts';
import * as contexts from '../lib/domain/conversation-context.ts';
import * as dsaWorkspace from '../lib/domain/dsa-workspace.ts';
import * as attemptsLookup from '../lib/domain/coaching-attempts.ts';
import * as unavailable from '../lib/server/code-unavailable.ts';
import type {Attempt} from '../lib/domain/types.ts';
import * as streaming from '../lib/server/coaching-stream.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moduleAt} from './fixtures/module-at.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import * as threads from '../lib/domain/coaching-thread.ts';
import * as changes from '../lib/domain/coaching-changes.ts';
import * as history from '../lib/domain/problem-history.ts';
import * as editor from '../lib/domain/editor-context.ts';
import * as queue from '../lib/domain/ai-queue.ts';
import * as budget from '../lib/domain/ai-budget.mjs';
test('coaching follow-ups carry the current source, saved statement and prior conversation with causal limits',async()=>{
 const s=initialWorkspace(),url='https://leetcode.com/problems/sum/',key='problem:leetcode:sum';s.settings.aiConsent=true;
 s.messages=[{id:'first',role:'user',text:'Give a hint, not a solution.',timestamp:'2026-10-19T00:00:00Z',conversationId:key,intent:'hint',evidenceIds:[],context:{problemUrl:url,statement:'Return the sum.',codeKey:'owner/first.cpp'}},{id:'reply',role:'assistant',text:'Check the accumulator width.',timestamp:'2026-10-19T00:01:00Z',conversationId:key,intent:'hint',evidenceIds:[]},{id:'pending',role:'user',text:'Is this better?',timestamp:'2026-10-19T00:02:00Z',conversationId:key,intent:'review',evidenceIds:[],pending:true}];
 const payloads:Record<string,unknown>[]=[];
 const coach=moduleAt<typeof import('../lib/server/coach.ts')>('lib/server/coach.ts',{
  '../domain/conversation-context':contexts,'./coaching-stream':streaming,'../domain/dsa-workspace':dsaWorkspace,'../domain/coaching-attempts':attemptsLookup,'./code-unavailable':unavailable,'../domain/coaching-thread':threads,'../domain/coaching-changes':changes,'../domain/problem-history':history,'../domain/editor-context':editor,'../domain/ai-queue':queue,'../domain/ai-budget.mjs':budget,
  '../domain/learning-profile':learningProfile,'./session-gemini':sessionGemini,'./gemini':{coachingModel:()=> 'test-model',requestGeminiContent:async(_state:unknown,_configured:unknown,_key:string,send:(model:string)=>Promise<Response>)=>({model:'test-model',response:await send('test-model')})},'./credentials':{config:async()=>({GEMINI_API_KEY:'fixture-key'})},'./store':{environment:()=>({}),readCode:async(owner:string,key:string)=>{assert.equal(owner,'owner');assert.equal(key,'owner/first.cpp');return 'int total=0;';}},
 },{AbortSignal,fetch:async(_url:string,options:RequestInit)=>{payloads.push(JSON.parse(String(options.body)));return Response.json({candidates:[{content:{parts:[{text:'Check the return type too.'}]}}]});}});
 await coachingReply(coach,s,{text:'Is this better?',intent:'review',context:{problemUrl:url,code:'long long total=0;',line:1,language:'cpp'},fullSolution:false,userMessageId:'pending',interactionMode:'voice'});
 const p=payloads[0] as {systemInstruction:{parts:{text:string}[]};contents:{role:string;parts:{text:string}[]}[]};
 assert.deepEqual(p.contents.slice(0,2).map(m=>m.role),['user','model']);assert.match(p.contents[0].parts[0].text,/hint, not a solution/);
 const current=JSON.parse(p.contents.at(-1)!.parts[0].text.split('Current context (data): ')[1].split('\n\nLatest question: ')[0]);
 assert.match(current.problem.source,/1: long long total=0;/);assert.equal(current.problem.statement,'Return the sum.');assert.equal(current.problem.statementSource,'previous captured statement');assert.equal(current.fullSolutionConfirmed,false);assert.equal(current.editorChange.changed,true);
 assert.match(p.systemInstruction.parts[0].text,/judge runtime as one sample/);assert.match(p.systemInstruction.parts[0].text,/spoken conversation/);assert.equal(s.messages.find(m=>m.id==='pending')?.pending,false);
});

test('a typed coding follow-up after a voice check remains text in the prompt, saved question and reply',async()=>{
 const s=initialWorkspace(),key='problem:leetcode:count-good-numbers';s.settings.aiConsent=true;
 s.messages=[{id:'check',role:'user',text:'Am I audible?',inputSource:'voice',interactionMode:'voice',timestamp:'2026-10-20T00:00:00Z',conversationId:key,intent:'discuss',evidenceIds:[]},{id:'ack',role:'assistant',text:'Loud and clear on the voice check!',inputSource:'voice',interactionMode:'voice',timestamp:'2026-10-20T00:00:01Z',conversationId:key,intent:'discuss',evidenceIds:[]}];
 const payloads:{systemInstruction:{parts:{text:string}[]};contents:{parts:{text:string}[]}[]}[]=[];
 const coach=moduleAt<typeof import('../lib/server/coach.ts')>('lib/server/coach.ts',{
  '../domain/conversation-context':contexts,'./coaching-stream':streaming,'../domain/dsa-workspace':dsaWorkspace,'../domain/coaching-attempts':attemptsLookup,'./code-unavailable':unavailable,'../domain/coaching-thread':threads,'../domain/coaching-changes':changes,'../domain/problem-history':history,'../domain/editor-context':editor,'../domain/ai-queue':queue,'../domain/ai-budget.mjs':budget,
  '../domain/learning-profile':learningProfile,'./session-gemini':sessionGemini,'./gemini':{coachingModel:()=> 'test-model',requestGeminiContent:async(_state:unknown,_configured:unknown,_key:string,send:(model:string)=>Promise<Response>)=>({model:'test-model',response:await send('test-model')})},'./credentials':{config:async()=>({GEMINI_API_KEY:'fixture-key'})},'./store':{environment:()=>({}),readCode:async()=>''},
 },{AbortSignal,fetch:async(_url:string,options:RequestInit)=>{payloads.push(JSON.parse(String(options.body)));return Response.json({candidates:[{content:{parts:[{text:'Floating-point pow cannot preserve these large modular results exactly.'}]}}]});}});
 await coachingReply(coach,s,{text:'Why is pow unsuitable here?',intent:'reasoning',conversationId:key,context:{problemUrl:'https://leetcode.com/problems/count-good-numbers/',statement:'Compute the count modulo 1,000,000,007.'},fullSolution:false,inputSource:'typed',interactionMode:'voice'});
 const p=payloads[0],system=p.systemInstruction.parts[0].text;
 assert.match(system,/typed text-chat turn/);assert.doesNotMatch(system,/This is a spoken conversation/);assert.doesNotMatch(system,/You receive transcribed text, not audio/);assert.match(system,/Older voice calls/);
 const data=JSON.parse(p.contents.at(-1)!.parts[0].text.split('Current context (data): ')[1].split('\n\nLatest question: ')[0]);assert.deepEqual(data.interaction,{inputSource:'typed',interactionMode:'text'});
 assert.equal(s.messages.at(-2)?.inputSource,'typed');assert.equal(s.messages.at(-1)?.interactionMode,'text');assert.equal(s.messages.at(-1)?.inputSource,'typed');
});

test('coaching starts independent source reads together, deduplicates keys and preserves chronological evidence',async()=>{
 const s=initialWorkspace(),url='https://leetcode.com/problems/sum/',key='problem:leetcode:sum';s.settings.aiConsent=true;
 s.messages=[{id:'previous',role:'user',text:'A hint.',timestamp:'2026-10-19T00:00:00Z',conversationId:key,intent:'hint',evidenceIds:[],context:{codeKey:'owner/shared.cpp'}}];
 s.attempts=['third','first','second'].map(id=>({id,provider:'leetcode',providerId:id,title:'Sum',problemUrl:url,language:'cpp',codeKey:id==='second'?'owner/shared.cpp':'owner/'+id+'.cpp',timestamp:'2026-10-19T00:0'+({first:1,second:2,third:3}[id])+':00Z',verdict:'Accepted',assistance:'Unknown'}));
 const waiting=new Map<string,(value:string)=>void>(),calls:string[]=[];let requested=false;
 const coach=moduleAt<typeof import('../lib/server/coach.ts')>('lib/server/coach.ts',{
  '../domain/conversation-context':contexts,'./coaching-stream':streaming,'../domain/dsa-workspace':dsaWorkspace,'../domain/coaching-attempts':attemptsLookup,'./code-unavailable':unavailable,'../domain/coaching-thread':threads,'../domain/coaching-changes':changes,'../domain/problem-history':history,'../domain/editor-context':editor,'../domain/ai-queue':queue,'../domain/ai-budget.mjs':budget,
  '../domain/learning-profile':learningProfile,'./session-gemini':sessionGemini,'./gemini':{coachingModel:()=> 'test-model',requestGeminiContent:async(_state:unknown,_configured:unknown,_key:string,send:(model:string)=>Promise<Response>)=>({model:'test-model',response:await send('test-model')})},'./credentials':{config:async()=>({GEMINI_API_KEY:'fixture-key'})},'./store':{environment:()=>({}),readCode:async(owner:string,key:string)=>{assert.equal(owner,'owner');calls.push(key);return new Promise<string>(resolve=>waiting.set(key,resolve));}},
 },{AbortSignal,fetch:async(_url:string,options:RequestInit)=>{requested=true;const p=JSON.parse(String(options.body)),data=JSON.parse(p.contents.at(-1).parts[0].text.split('Current context (data): ')[1].split('\n\nLatest question: ')[0]);assert.deepEqual(data.codes.map((a:{id:string})=>a.id),['first','second','third']);assert.equal(data.codes[1].code,'int shared=0;');assert.equal(data.editorChange.changed,true);return Response.json({candidates:[{content:{parts:[{text:'Check the boundary.'}]}}]});}});
 const pending=coachingReply(coach,s,{text:'What changed?',intent:'review',context:{problemUrl:url,code:'long long shared=0;'},fullSolution:false});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls.length,3);assert.equal(new Set(calls).size,3);assert.equal(requested,false);
 // Complete out of order; the prompt must still use attempt chronology.
 waiting.get('owner/third.cpp')!('int third=0;');waiting.get('owner/shared.cpp')!('int shared=0;');waiting.get('owner/first.cpp')!('int first=0;');await pending;assert.equal(requested,true);
});

test('a fresh chat answers the recent Codeforces solve from recorded verdicts when source is absent',async()=>{
 const s=initialWorkspace();
 const attempt=(id:string,provider:Attempt['provider'],problemUrl:string,verdict:string,day:number):Attempt=>({id,provider,providerId:id,title:problemUrl.includes('/200/')?'Bad Boy':'Another problem',problemUrl,verdict,timestamp:`2026-12-0${day}T08:00:00Z`,language:'cpp',assistance:'Unknown'});
 const url='https://codeforces.com/contest/200/problem/A';
 s.attempts=[
  attempt('old','codeforces',url,'OK',1),
  {...attempt('failed','codeforces',url,'WRONG_ANSWER',3),codeKey:'owner/missing.cpp'},
  attempt('next','codeforces','https://codeforces.com/problemset/problem/200/A','OK',4),
  attempt('after','codeforces',url,'TIME_LIMIT_EXCEEDED',5),
  attempt('irrelevant','leetcode','https://leetcode.com/problems/two-sum/','Accepted',6),
  attempt('local-test-hidden','codeforces',url,'OK',6),
 ];
 const coach=moduleAt<typeof import('../lib/server/coach.ts')>('lib/server/coach.ts',{
  '../domain/conversation-context':contexts,'./coaching-stream':streaming,'../domain/dsa-workspace':dsaWorkspace,'../domain/coaching-attempts':attemptsLookup,'./code-unavailable':unavailable,
  '../domain/coaching-thread':threads,'../domain/coaching-changes':changes,'../domain/problem-history':history,
  '../domain/editor-context':editor,'../domain/ai-queue':queue,'../domain/ai-budget.mjs':budget,
  '../domain/learning-profile':learningProfile,'./session-gemini':sessionGemini,'./gemini':{},'./credentials':{config:()=>{throw Error('No provider configuration is needed for recorded facts');}},
  './store':{environment:()=>({}),readCode:async(_owner:string,key?:string)=>{if(key)throw new unavailable.MissingCodeError();return '';}},
 },{AbortSignal,fetch:()=>{throw Error('No provider call expected');}});
 const text=await coachingReply(coach,s,{text:'Help me understand what changed between my attempts.in my recent codeforces solve',intent:'reasoning',fullSolution:false});
 assert.match(text,/Bad Boy/);assert.match(text,/wrong answer → accepted/);
 assert.match(text,/too little saved code/);assert.doesNotMatch(text,/time limit/);
 assert.deepEqual(Array.from(s.messages.at(-1)!.evidenceIds),['failed','next']);
 assert.equal(s.messages.at(-1)!.conversationId,'general');
 assert.equal(attemptsLookup.recentCoachingSolve(s,'Can you explain Codeforces?'),undefined);
});

test('recent-solve comparison sends only the resolved problem and its available snapshots to coaching',async()=>{
 const s=initialWorkspace();s.settings.aiConsent=true;
 const url='https://leetcode.com/problems/example-window/';
 s.attempts=['earlier','accepted'].map((id,index)=>({id,provider:'leetcode',providerId:id,title:'Example Window',problemUrl:url,language:'cpp',codeKey:'owner/'+id,timestamp:`2026-12-0${index+1}T08:00:00Z`,verdict:index?'Accepted':'Wrong Answer',assistance:'Unknown'}));
 const reads:string[]=[];
 const coach=moduleAt<typeof import('../lib/server/coach.ts')>('lib/server/coach.ts',{
  '../domain/conversation-context':contexts,'./coaching-stream':streaming,'../domain/dsa-workspace':dsaWorkspace,'../domain/coaching-attempts':attemptsLookup,'./code-unavailable':unavailable,
  '../domain/coaching-thread':threads,'../domain/coaching-changes':changes,'../domain/problem-history':history,
  '../domain/editor-context':editor,'../domain/ai-queue':queue,'../domain/ai-budget.mjs':budget,
  '../domain/learning-profile':learningProfile,'./session-gemini':sessionGemini,'./gemini':{coachingModel:()=> 'test-model',requestGeminiContent:async(_state:unknown,_configured:unknown,_key:string,send:(model:string)=>Promise<Response>)=>({model:'test-model',response:await send('test-model')})},'./credentials':{config:async()=>({GEMINI_API_KEY:'fixture-key'})},
  './store':{environment:()=>({}),readCode:async(_owner:string,key:string)=>{reads.push(key);return key.endsWith('accepted')?'return 1;':'return 0;';}},
 },{AbortSignal,fetch:async(_url:string,options:RequestInit)=>{
  const request=JSON.parse(String(options.body)),data=JSON.parse(request.contents.at(-1).parts[0].text.split('Current context (data): ')[1].split('\n\nLatest question: ')[0]);
  assert.equal(data.problem.title,'Example Window');assert.equal(data.problem.sourceOfProblem,'latest saved accepted submission');
  assert.deepEqual(data.codes.map((a:{code:string})=>a.code),['return 0;','return 1;']);
  return Response.json({candidates:[{content:{parts:[{text:'The return value changed.'}]}}]});
 }});
 assert.equal(await coachingReply(coach,s,{text:'Compare the attempts on my latest LeetCode solve',intent:'review',fullSolution:false}),'The return value changed.');
 assert.deepEqual(reads,['owner/earlier','owner/accepted']);
});

test('a topic comparison reports the learner’s saved verdicts per problem without calling a model',async()=>{
 const s=initialWorkspace();
 const first='https://leetcode.com/problems/example-window/',second='https://leetcode.com/problems/another-window/';
 const third='https://codeforces.com/contest/200/problem/A',unrelated='https://leetcode.com/problems/unrelated/';
 const add=(url:string,title:string,tags:string[])=>s.problems.push({
  id:title.replaceAll(' ','-').toLowerCase(),url,title,platformTags:tags,difficulty:'',topic:'',pattern:'',assistance:'',notes:'',
  lastSolved:'',submissionUrl:'',timeReported:'',source:'fixture',revision:'',sourceRow:0,
 });
 add(first,'Example Window',['Sliding Window']);
 add(second,'Another Window',['sliding-window']);
 add(third,'Third Window',['sliding window']);
 add(unrelated,'Unrelated',['Two Pointers']);
 add('https://leetcode.com/problems/saved-only/','Saved without attempts',['Sliding Window']);
 const attempt=(id:string,url:string,verdict:string,day:number):Attempt=>({
  id,provider:url.includes('codeforces')?'codeforces':'leetcode',providerId:id,title:id,problemUrl:url,verdict,
  timestamp:`2026-12-0${day}T08:00:00Z`,language:'cpp',assistance:'Unknown',codeKey:'owner/unused',
 });
 s.attempts=[
  attempt('failed',first,'Wrong Answer',3),attempt('passed',first,'Accepted',5),
  attempt('more',second,'Accepted',2),attempt('third',third,'WRONG_ANSWER',4),
  attempt('not-a-window',unrelated,'Accepted',5),attempt('pending',first,'Testing',6),
  attempt('local-test-a',second,'Accepted',6),
 ];
 const coach=moduleAt<typeof import('../lib/server/coach.ts')>('lib/server/coach.ts',{
  '../domain/conversation-context':contexts,'./coaching-stream':streaming,'../domain/dsa-workspace':dsaWorkspace,'../domain/coaching-attempts':attemptsLookup,'./code-unavailable':unavailable,
  '../domain/coaching-thread':threads,'../domain/coaching-changes':changes,'../domain/problem-history':history,
  '../domain/editor-context':editor,'../domain/ai-queue':queue,'../domain/ai-budget.mjs':budget,
  '../domain/learning-profile':learningProfile,'./session-gemini':sessionGemini,'./gemini':{},'./credentials':{config:()=>{throw Error('No model configuration expected');}},
  './store':{environment:()=>({}),readCode:()=>{throw Error('No code read expected for topic lookup');}},
 },{AbortSignal,fetch:()=>{throw Error('No model call expected');}});
 const conversationId='chat:00000000-0000-4000-8000-000000000001';
 const ask=(text:string)=>coachingReply(coach,s,{text,intent:'reasoning',fullSolution:false,conversationId});
 const text=await ask('Help me understand what changed between my attempts. in sliding window questions');
 assert.match(text,/\[Example Window\]\(\/\?view=tracker&kind=problem&record=example-window\) · saved verdicts wrong answer → accepted/);
 assert.match(text,/Another Window/);
 assert.match(text,/Third Window/);
 assert.doesNotMatch(text,/Unrelated|Saved without attempts|testing/);
 assert.deepEqual(Array.from(s.messages.at(-2)!.evidenceIds),['failed','passed','third','more']);
 assert.equal(s.messages.at(-1)?.conversationId,conversationId);
 assert.match(await ask('Compare my attempts on dynamic programming problems'),/I couldn’t match “dynamic programming”/);
 assert.deepEqual(Array.from(s.messages.at(-1)!.evidenceIds),[]);
 assert.equal(attemptsLookup.topicCoachingAttempts(s,'What changed in the sliding window algorithm?'),undefined);
});

test('a saved coaching style travels to fresh threads and gives priority to the current request',async()=>{
 const s=initialWorkspace();s.settings.aiConsent=true;
 const requests:{systemInstruction:{parts:{text:string}[]};contents:{parts:{text:string}[]}[]}[]=[];
 const coach=moduleAt<typeof import('../lib/server/coach.ts')>('lib/server/coach.ts',{
  '../domain/conversation-context':contexts,'./coaching-stream':streaming,'../domain/dsa-workspace':dsaWorkspace,'../domain/coaching-attempts':attemptsLookup,'./code-unavailable':unavailable,
  '../domain/coaching-thread':threads,'../domain/coaching-changes':changes,'../domain/problem-history':history,
  '../domain/editor-context':editor,'../domain/ai-queue':queue,'../domain/ai-budget.mjs':budget,
  '../domain/learning-profile':learningProfile,'./session-gemini':sessionGemini,'./gemini':{coachingModel:()=> 'test-model',requestGeminiContent:async(_state:unknown,_configured:unknown,_key:string,send:(model:string)=>Promise<Response>)=>({model:'test-model',response:await send('test-model')})},'./credentials':{config:async()=>({GEMINI_API_KEY:'fixture-key'})},
  './store':{environment:()=>({}),readCode:async()=>''},
 },{AbortSignal,fetch:async(_url:string,options:RequestInit)=>{
  requests.push(JSON.parse(String(options.body)));
  return Response.json({candidates:[{content:{parts:[{text:'Trace one input.'}]}}]});
 }});
 const ask=(index:number,text:string)=>coachingReply(coach,s,{text,intent:'hint',fullSolution:false,conversationId:'chat:00000000-0000-4000-8000-00000000000'+index});
 const prompt=(index:number)=>requests[index].systemInstruction.parts[0].text;
 await ask(1,'Give me a hint.');
 s.settings.coachingStyle='example';
 await ask(2,'Give me one guiding question only.');
 assert.equal(s.settings.coachingStyle,'example');
 s.settings.coachingStyle='question';
 await ask(3,'Help me with this invariant.');
 delete s.settings.coachingStyle;
 await ask(4,'Help me with the next step.');
 assert.doesNotMatch(prompt(0),/saved this default coaching style/);
 assert.match(prompt(1),/start with a tiny worked example/);
 assert.match(prompt(1),/latest question takes precedence for this reply/);
 assert.match(prompt(1),/Respect the requested help level and the full-solution confirmation/);
 assert.match(requests[1].contents.at(-1)!.parts[0].text,/Give me one guiding question only/);
 assert.match(prompt(2),/start with one focused question/);
 assert.equal(prompt(3),prompt(0));
});

test('the model receives the attached excerpt for that turn without automatic attempt or editor code',async()=>{
 const s=initialWorkspace();s.settings.aiConsent=true;
 const url='https://leetcode.com/problems/two-sum/';
 s.attempts=[{id:'saved-attempt',provider:'leetcode',providerId:'1',problemUrl:url,title:'Two Sum',verdict:'Accepted',timestamp:'2026-12-01T00:00:00Z',language:'cpp',assistance:'Unknown',codeKey:'unselected'}];
 const requests:{systemInstruction:{parts:{text:string}[]};contents:{parts:{text:string}[]}[]}[]=[];
 const coach=moduleAt<typeof import('../lib/server/coach.ts')>('lib/server/coach.ts',{
  '../domain/conversation-context':contexts,'./coaching-stream':streaming,'../domain/dsa-workspace':dsaWorkspace,'../domain/coaching-attempts':attemptsLookup,'./code-unavailable':unavailable,
  '../domain/coaching-thread':threads,'../domain/coaching-changes':changes,'../domain/problem-history':history,
  '../domain/editor-context':editor,'../domain/ai-queue':queue,'../domain/ai-budget.mjs':budget,
  '../domain/learning-profile':learningProfile,'./session-gemini':sessionGemini,'./gemini':{coachingModel:()=> 'test-model',requestGeminiContent:async(_state:unknown,_configured:unknown,_key:string,send:(model:string)=>Promise<Response>)=>({model:'test-model',response:await send('test-model')})},'./credentials':{config:async()=>({GEMINI_API_KEY:'fixture-key'})},
  './store':{environment:()=>({}),readCode:async()=>{throw new Error('No saved source should be read');}},
 },{AbortSignal,fetch:async(_url:string,options:RequestInit)=>{
  requests.push(JSON.parse(String(options.body)));
  return Response.json({candidates:[{content:{parts:[{text:'Trace one input.'}]}}]});
 }});
 const conversationId='chat:00000000-0000-4000-8000-000000000001';
 const question={text:'Explain this step',intent:'reasoning',conversationId,fullSolution:false};
 await coachingReply(coach,s,{...question,excerpt:'left += 1;',context:{problemUrl:url,title:'Two Sum',code:'unselected source'}});
 const first=requests[0].contents.at(-1)!.parts[0].text;
 assert.match(first,/"excerpt":"left \+= 1;"/);
 assert.match(first,/"title":"Two Sum"/);
 assert.match(first,/"evidence":\[\],"codes":\[\]/);
 assert.doesNotMatch(first,/unselected source/);
 assert.deepEqual(Array.from(s.messages.at(-1)!.evidenceIds),[]);
 await coachingReply(coach,s,{...question,text:'Give me a general hint.'});
 assert.doesNotMatch(JSON.stringify(requests[1]),/left \+= 1;/);
});

function coachingReply(coach:typeof import('../lib/server/coach.ts'),state:Parameters<typeof coach.reply>[0],input:Parameters<typeof coach.reply>[2]){return coach.reply(state,'owner',input,'fixture-session-key-no-external-use');}

test('Gemini verifies the available fallback model and only retries a missing unpinned model',async()=>{
 const key='fixture-session-key-no-external-use';
 let discoveries=0;
 const gemini=moduleAt<typeof import('../lib/server/gemini.ts')>('lib/server/gemini.ts',{'../domain/gemini-model':geminiModel},{AbortSignal,URLSearchParams,fetch:async(url:string,options:RequestInit)=>{
  assert.equal(new URL(url).origin,'https://generativelanguage.googleapis.com');
  assert.equal(new Headers(options.headers).get('x-goog-api-key'),key);
  assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store');discoveries++;
  return Response.json({models:[{name:'models/gemini-3.1-flash-lite',supportedGenerationMethods:['generateContent']}]});
 }});
 const state={connections:[]} as unknown as Parameters<typeof gemini.requestGeminiContent>[0];
 const models:string[]=[];
 const verified=await gemini.verifyGemini(key);
 const fallback=await gemini.requestGeminiContent(state,undefined,key,async model=>{
  models.push(model);return new Response(null,{status:model===verified?200:404});
 });
 assert.deepEqual(models,[geminiModel.liteModels[0],verified]);assert.equal(fallback.model,verified);assert.equal(discoveries,2);
 await gemini.requestGeminiContent(state,undefined,key,async()=>new Response(null,{status:403}));
 await gemini.requestGeminiContent(state,'operator-selected-model',key,async()=>new Response(null,{status:404}));
 assert.equal(discoveries,2);
});
