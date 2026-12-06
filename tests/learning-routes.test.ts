import * as metadata from '../lib/domain/problem-metadata.ts';
import {test} from 'node:test';
import {moduleAt} from './fixtures/module-at.ts';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import * as history from '../lib/domain/problem-history.ts';
import * as companies from '../lib/domain/company-tags.ts';
import * as editorial from '../lib/domain/editorial.ts';
import * as evidence from '../lib/domain/learning-evidence.ts';
import * as queue from '../lib/domain/learning-queue.ts';
import * as targets from '../lib/domain/attempt-target.ts';
import * as difficulty from '../lib/domain/personal-difficulty.ts';
import * as tracker from '../lib/domain/tracker-query.ts';
import * as profile from '../lib/domain/profile.ts';
import * as timing from '../lib/domain/solve-timing.ts';
import {activeMilliseconds,mergeIntervals} from '../shared/replay.mjs';
import {editorEvent} from '../lib/domain/editor-event.ts';
import * as replay from '../lib/server/postgres-replay.ts';
import type {Workspace,Problem,Attempt,Task} from '../lib/domain/types';

class HttpError extends Error {status:number;constructor(status:number,text:string){super(text);this.status=status;}}

const now=Date.now(),url='https://leetcode.com/problems/two-sum/',otherUrl='https://leetcode.com/problems/maximum-average-subarray-i/';
const episode='e0000000-0000-4000-8000-000000000001',device='d0000000-0000-4000-8000-000000000001';
function state() {
  const s=initialWorkspace(),at=(seconds:number)=>new Date(now-seconds*1000).toISOString();
  const problem=(id:string,title:string,url:string):Problem=>({id,title,url,difficulty:'Easy',topic:'Arrays',pattern:'',assistance:'Unknown',notes:'My original notes',lastSolved:'',submissionUrl:'',timeReported:'',source:'captured',revision:'No',sourceRow:0});
  s.problems=[problem('p1','Two Sum',url),problem('p2','Maximum Average Subarray I',otherUrl)];
  s.problems[0].editorialEdits={a2:{text:'My own edited explanation',version:1,updatedAt:at(1)}};
  const attempt=(id:string,title:string,problemUrl:string,seconds:number,verdict='Accepted'):Attempt=>({id,title,problemUrl,provider:'leetcode',providerId:id,timestamp:at(seconds),verdict,language:'cpp',assistance:'Unknown',codeKey:alice+'/attempts/'+id+'.txt'});
  s.attempts=[attempt('a1','Two Sum',url,20,'Wrong Answer'),{...attempt('a2','Two Sum',url,15),editorEpisodeId:episode},attempt('a3','Maximum Average Subarray I',otherUrl,10),
    {...attempt('manual','Maximum Average Subarray I',url,10),provider:'manual',providerId:'a3'},
    {...attempt('cf','A', 'https://codeforces.com/problemset/problem/1/A',5,'OK'),provider:'codeforces'}];
  s.tasks=[{id:'revision',title:'Recall Two Sum',resource:url,type:'Revision',status:'not_started',scope:'Core',date:at(0).slice(0,10),track:'dsa',minutes:30,logged:0} as Task];
  s.messages=[{id:'m1',role:'user',text:'Keep our earlier reasoning',timestamp:at(25),intent:'debug',evidenceIds:[],conversationId:'problem:leetcode:two-sum'},
    {id:'m2',role:'assistant',text:'A saved reply',timestamp:at(24),intent:'debug',evidenceIds:[],conversationId:'problem:leetcode:two-sum'},
    {id:'other-message',role:'user',text:'Another problem',timestamp:at(2),intent:'hint',evidenceIds:[],conversationId:'problem:leetcode:maximum-average-subarray-i'}];
  s.insights=[{id:'analysis-a2',kind:'win',title:'Boundary fixed',body:'Compared source',action:'Trace a case',evidenceIds:['a2'],uncertainty:'Observed only'},
    {id:'analysis-manual',kind:'focus',title:'Wrongly associated source',body:'Do not attach this here',action:'Check',evidenceIds:['manual'],uncertainty:'Conflict'}];
  s.jobs=[{id:'job',kind:'analysis',payload:{attemptId:'a2'},status:'pending',attempts:0,nextAt:at(0)},
    {id:'wrong-job',kind:'analysis',payload:{attemptId:'manual'},status:'pending',attempts:0,nextAt:at(0)}];
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
  s.connections.find(c=>c.id==='leetcode')!.data={calendar:{[day]:10}};
  return s;
}

async function fixture(backend:'d1'|'postgres') {
  const f=await learningStorage(backend,state(),initialWorkspace());
  for(const attempt of state().attempts)f.values.set(attempt.codeKey!,new TextEncoder().encode(attempt.id==='manual'?'unrelated manual code':'int '+attempt.id+' = 1;'));
  const http={HttpError,owner:async(r:Request)=>r.headers.get('x-test-owner')||alice,version:z.number(),body:(r:Request)=>r.json(),json:(value:unknown)=>Response.json(value),
    endpoint:async(run:()=>Promise<Response>)=>{try{return await run();}catch(error){return Response.json({error:String(error)},{status:error instanceof HttpError?error.status:400});}}};
  const learning={'@/lib/server/learning-reads':{readTracker:f.reader.tracker.bind(f.reader),readAttempt:f.reader.attempt.bind(f.reader),readJournal:f.reader.journal.bind(f.reader),readJournalSource:f.reader.journalSource.bind(f.reader),readProfile:f.reader.profile.bind(f.reader)}};
  const sourceReads:string[]=[];
  const store={environment:()=>({DB:f.d1,BUCKET:f.bucket}),readCode:async(owner:string,key?:string)=>{if(!key)return '';sourceReads.push(key);if(!key.startsWith(owner+'/'))throw new Error('Denied');if(!f.values.has(key))throw new Error('Source unavailable');return new TextDecoder().decode(f.values.get(key));},load:()=>{throw new Error('Full workspace read not expected.');},save:()=>{throw new Error('Write not expected.');}};
  const common={'@/lib/domain/problem-metadata':metadata,'@/lib/server/problem-metadata':{fetchProblemMetadata:()=>{throw Error('No metadata network in read checks');},refreshMetadata:()=>{throw Error('No metadata write in read checks');}},...learning,'@/lib/server/http':http,'@/lib/server/store':store,'@/lib/domain/problem-history':history,
    '@/lib/domain/attempt-target':targets,'@/lib/domain/learning-queue':queue,'@/lib/domain/learning-evidence':evidence,
    '@/lib/domain/company-tags':companies,'@/lib/domain/solve-timing':timing,'zod':{z}};
  type Route={GET(r:Request):Promise<Response>};
  const journal=moduleAt<Route>('app/api/problems/route.ts',common);
  const trackerRoute=moduleAt<Route>('app/api/tracker/route.ts',{...common,'@/lib/server/credentials':{publicState:(s:Workspace)=>s},'@/lib/domain/editorial':editorial,'@/lib/domain/tracker-query':tracker,'@/lib/domain/personal-difficulty':difficulty});
  const profileRoute=moduleAt<Route>('app/api/profile/route.ts',{...common,'@/lib/domain/profile':profile});
  const editor=backend==='postgres'?moduleAt<typeof import('../lib/server/editor-evidence-node.ts')>('lib/server/editor-evidence-node.ts',{
    './storage-services-node.ts':{postgresConnection:()=>f.sql!,privateObjects:()=>f.objects},'./postgres-replay.ts':replay,'../domain/editor-event.ts':{editorEvent},'../domain/problem-history.ts':history,'../domain/solve-timing.ts':timing,'./http-error':http,
  }):moduleAt<typeof import('../lib/server/editor-evidence.ts')>('lib/server/editor-evidence.ts',{'./store':store,'./http':http,'../domain/problem-history':history,'../../shared/replay.mjs':{activeMilliseconds,mergeIntervals},'../domain/editor-event.ts':{editorEvent},'../domain/solve-timing':timing});
  const editorRoute=moduleAt<typeof import('../app/api/editor/route.ts')>('app/api/editor/route.ts',{'@/lib/server/http':http,'@/lib/server/editor-evidence':editor,'zod':{z}});
  const events=[0,1].map(sequence=>editorEvent.parse({eventId:crypto.randomUUID(),deviceId:device,episodeId:episode,sequence,provider:'leetcode',problemUrl:url,title:'Two Sum',language:'cpp',occurredAt:new Date(now-18000+sequence*2000).toISOString(),activeMs:5000,engagedMs:5000,kind:'checkpoint',payload:{code:'int source = '+sequence+';'}}));
  const capture=await editorRoute.POST(new Request('http://orbit.invalid/api/editor',{method:'POST',headers:{'content-type':'application/json','X-Orbit-Owner':alice},body:JSON.stringify({events})}));
  assert.equal(capture.status,200,await capture.text());
  const request=(path:string,owner=alice)=>{
    const route=path.startsWith('/api/profile')?profileRoute:path.startsWith('/api/problems')?journal:path.startsWith('/api/editor')?editorRoute:trackerRoute;
    return route.GET(new Request('http://orbit.invalid'+path,{headers:{'x-test-owner':owner}}));
  };
  return {...f,request,editorRoute,editor,events,sourceReads};
}

for(const backend of ['d1','postgres'] as const) {
  test(backend+' Profile reads only displayed recent fields and the calendar, retaining full journal source',async()=>{
    const f=await fixture(backend);try{
      const s=(await f.repository.load(alice))!,heavy='unused-profile-payload-'.repeat(10000),a=s.attempts.find(a=>a.id==='a2')!;
      a.review={classification:'baseline',summary:heavy,changes:[],editorial:[],uncertainty:'Observed only',recallPrompt:'Trace',evidenceIds:['a2'],generatedAt:new Date().toISOString()};
      const lc=s.connections.find(c=>c.id==='leetcode')!;lc.data={...lc.data as object,contests:[{unused:heavy}]};s.connections.find(c=>c.id==='github')!.data={unused:heavy};
      for(let i=0;i<12;i++)s.attempts.push({...a,id:'extra-'+String(i).padStart(2,'0'),providerId:String(i),timestamp:new Date(now-i).toISOString()});
      s.revision++;assert(await f.repository.commit(alice,s,s.revision-1));
      const result=await f.reader.profile(alice,'all');assert.equal(result.recent.length,8);assert.deepEqual(result.recent.map(a=>a.id),Array.from({length:8},(_,i)=>'extra-'+String(i).padStart(2,'0')));
      for(const row of result.recent)assert.deepEqual(Object.keys(row).sort(),['id','title','provider','problemUrl','timestamp','verdict'].sort());
      assert.equal(result.connections.length,1);assert.deepEqual(result.connections[0],{id:'leetcode',data:{calendar:(lc.data as profile.ProviderProfile).calendar}});
      assert.equal((await f.reader.profile(alice,'codeforces')).recent[0].id,'cf');assert.equal((await f.reader.profile(bob,'all')).recent.length,0);
      const oldRecent=s.attempts.filter(a=>a.provider!=='manual').sort((a,b)=>b.timestamp.localeCompare(a.timestamp)||b.id.localeCompare(a.id)).slice(0,8);
      const before=Buffer.byteLength(JSON.stringify({recent:oldRecent,connections:s.connections})),after=Buffer.byteLength(JSON.stringify({recent:result.recent,connections:result.connections}));
      assert(after<before/100,'Unused review/provider data is excluded by the SQL projection, not discarded later');
      const response=await f.request('/api/profile'),body=z.object({recent:z.array(z.unknown())}).parse(await response.json());assert(!JSON.stringify(body).includes('unused-profile-payload'));assert.deepEqual(body.recent,result.recent);
      const journal=z.object({comparison:z.object({code:z.string()}),attempts:z.array(z.object({id:z.string(),review:z.object({summary:z.string()}).optional()}))}).parse(await (await f.request('/api/problems?id=p1&attempt=a2')).json());assert.equal(journal.comparison.code,'int a2 = 1;');assert.equal(journal.attempts.find(row=>row.id==='a2')?.review?.summary,heavy);
      console.log(backend+' synthetic Profile recent/calendar bytes: '+before+' → '+after);
    }finally{await f.close();}
  });
  test(backend+' learning routes preserve journals, filters, profile totals and scoped replay',async()=>{
    const f=await fixture(backend);try {
      const journal=z.object({total:z.number(),associationConflicts:z.number(),analysis:z.array(z.object({id:z.string()})),messages:z.array(z.object({id:z.string()})),
        attempts:z.array(z.object({id:z.string(),timing:z.object({observedSeconds:z.number()}).optional()})),editingPeriods:z.number(),
        comparison:z.object({code:z.string(),previousCode:z.string()}),problem:z.object({editorialEdits:z.record(z.string(),z.unknown())}),insights:z.array(z.object({id:z.string()}))})
        .parse(await (await f.request('/api/problems?id=p1&attempt=a2')).json());
      assert.equal(journal.total,2);assert.equal(journal.associationConflicts,1);assert.equal(journal.editingPeriods,1);
      assert.equal(journal.attempts[0].timing?.observedSeconds,7);assert.equal(journal.comparison.code,'int a2 = 1;');assert.equal(journal.comparison.previousCode,'int a1 = 1;');
      assert.deepEqual(journal.analysis.map(row=>row.id),['job']);assert.deepEqual(journal.insights.map(row=>row.id),['analysis-a2']);
      assert.deepEqual(journal.messages.map(row=>row.id),['m1','m2']);assert(journal.problem.editorialEdits.a2);
      assert.equal((await f.request('/api/problems?id=p1&attempt=a3')).status,404);assert.equal((await f.request('/api/problems?id=p1',bob)).status,404);
      const mapped=z.object({associationWarning:z.string(),problem:z.object({id:z.string()}),attempt:z.object({id:z.string()})}).parse(await (await f.request('/api/tracker?attempt=manual')).json());
      assert.equal(mapped.problem.id,'p2');assert.equal(mapped.attempt.id,'a3');assert.equal((await f.request('/api/tracker?attempt=a2',bob)).status,404);
      const filtered=z.object({total:z.number(),records:z.array(z.object({id:z.string()}))}).parse(await (await f.request('/api/tracker?status=revision&platform=leetcode')).json());
      assert.equal(filtered.total,1);assert.equal(filtered.records[0].id,'p1');
      assert.equal(z.object({total:z.number()}).parse(await (await f.request('/api/tracker',bob)).json()).total,0);
      const result=z.object({submissions:z.number(),accepted:z.number(),solved:z.number(),observedAcceptance:z.number(),activity:z.record(z.string(),z.number()),platformSolves:z.object({leetcode:z.number(),codeforces:z.number()})})
        .parse(await (await f.request('/api/profile')).json());
      assert.equal(result.submissions,4);assert.equal(result.accepted,3);assert.equal(result.solved,3);assert.equal(result.observedAcceptance,75);
      assert.deepEqual(result.platformSolves,{leetcode:2,codeforces:1});assert.equal(Object.values(result.activity).reduce((a,b)=>a+b,0),11);
      const lc=z.object({submissions:z.number(),solved:z.number()}).parse(await (await f.request('/api/profile?provider=leetcode')).json());assert.deepEqual(lc,{submissions:3,solved:2});
      const cf=z.object({submissions:z.number(),solved:z.number()}).parse(await (await f.request('/api/profile?provider=codeforces')).json());assert.deepEqual(cf,{submissions:1,solved:1});
      const recording=z.object({events:z.array(z.object({sequence:z.number()})),periods:z.array(z.object({sourceEvents:z.number()}))}).parse(await (await f.request('/api/editor?problem='+encodeURIComponent(url)+'&episode='+episode+'&through='+encodeURIComponent(f.events[0].occurredAt))).json());
      assert.deepEqual(recording.events.map(e=>e.sequence),[0]);assert.equal(recording.periods[0].sourceEvents,2);
      assert.deepEqual(z.object({events:z.array(z.unknown())}).parse(await (await f.request('/api/editor?problem='+encodeURIComponent(url)+'&episode='+episode,bob)).json()).events,[]);
      const removed=await f.editorRoute.DELETE(new Request('http://orbit.invalid/api/editor?episode='+episode+'&removeActivity=true',{method:'DELETE'}));assert.equal(removed.status,200);
      assert.equal((await f.editor.editorActivity(alice,new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now)))).seconds,0);
    } finally {await f.close();}
  });
}

test('journal comparison stays bound to its saved review source; missing references never substitute another attempt',async()=>{const f=await fixture('postgres');try{const state=(await f.repository.load(alice))!,a=state.attempts.find(a=>a.id==='a2')!;a.review={classification:'uncertain',summary:'Saved review',changes:[],editorial:[],uncertainty:'Needs comparison',recallPrompt:'Trace',generatedAt:new Date().toISOString(),comparedTo:'unavailable',evidenceIds:['a2','unavailable']};state.revision++;assert(await f.repository.commit(alice,state,state.revision-1));const response=await f.request('/api/problems?id=p1&attempt=a2'),body=z.object({comparison:z.object({referenceMissing:z.boolean(),previous:z.null(),previousCode:z.null()})}).parse(await response.json());assert.equal(response.status,200);assert.equal(body.comparison.referenceMissing,true);assert.equal(body.comparison.previous,null);assert.equal(body.comparison.previousCode,null);}finally{await f.close();}});

for(const backend of ['d1','postgres'] as const)test(backend+' journal keeps notes/editorials readable when current or previous source cannot be loaded',async()=>{
 const f=await fixture(backend);try{
  f.values.delete(alice+'/attempts/a1.txt');
  const result=z.object({comparison:z.object({previous:z.unknown(),referenceMissing:z.boolean(),code:z.string(),codeUnavailable:z.boolean().optional()}),problem:z.object({notes:z.string(),editorialEdits:z.object({a2:z.object({text:z.string()})})}),attempts:z.array(z.unknown())});
  let response=await f.request('/api/problems?id=p1&attempt=a2');let body=result.parse(await response.json());
  assert.equal(response.status,200);assert.equal(body.comparison.previous,null);assert.equal(body.comparison.referenceMissing,true);assert.equal(body.comparison.code,'int a2 = 1;');assert.equal(body.problem.notes,'My original notes');
  f.values.delete(alice+'/attempts/a2.txt');response=await f.request('/api/problems?id=p1&attempt=a2');body=result.parse(await response.json());
  assert.equal(response.status,200);assert.equal(body.comparison.codeUnavailable,true);assert.equal(body.comparison.code,'');assert.equal(body.problem.editorialEdits.a2.text,'My own edited explanation');assert(body.attempts.length>0);
 }finally{await f.close();}
});

for(const backend of ['d1','postgres'] as const)test(backend+' journal source-only reads one owned associated snapshot and never includes review or history',async()=>{
 const f=await fixture(backend);try{
  const response=await f.request('/api/problems?id=p1&attempt=a2&source=only');
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{attemptId:'a2',code:'int a2 = 1;',codeUnavailable:false});
  assert.deepEqual(f.sourceReads,[alice+'/attempts/a2.txt']);
  for(const [id,owner] of [['a3',alice],['manual',alice],['a2',bob]]){
   const denied=await f.request('/api/problems?id=p1&attempt='+id+'&source=only',owner);
   assert.equal(denied.status,404);
   assert.doesNotMatch(await denied.text(),/int |unrelated manual code/);
  }
  assert.deepEqual(f.sourceReads,[alice+'/attempts/a2.txt']);
  f.values.delete(alice+'/attempts/a2.txt');
  const unavailable=await f.request('/api/problems?id=p1&attempt=a2&source=only');
  assert.deepEqual(await unavailable.json(),{attemptId:'a2',code:'',codeUnavailable:true});
 }finally{await f.close();}
});
