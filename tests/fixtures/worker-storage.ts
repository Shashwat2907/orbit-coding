import * as contexts from '../../lib/domain/conversation-context.ts';
import * as dsaWorkspace from '../../lib/domain/dsa-workspace.ts';
import * as attemptsLookup from '../../lib/domain/coaching-attempts.ts';
import * as unavailable from '../../lib/server/code-unavailable.ts';
import * as streaming from '../../lib/server/coaching-stream.ts';
import * as preflight from '../../lib/server/postgres-sync-preflight.ts';
import type {DatabaseUsage} from '../../lib/domain/database-usage.ts';
import {databaseUsage} from '../../lib/domain/database-usage.ts';
import {retireSheets} from '../../lib/domain/retired-integrations.ts';
import * as generation from '../../lib/domain/editorial-generation.ts';
import * as grounding from '../../lib/domain/review-grounding.ts';
import {attemptTarget} from '../../lib/domain/attempt-target.ts';
import assert from 'node:assert/strict';
import {moduleAt} from './module-at.ts';
import {learningStorage,alice} from './learning-storage.ts';
import {initialWorkspace} from '../../lib/server/initial-workspace-node.ts';
import {PostgresSyncLeases} from '../../lib/server/postgres-sync-leases.ts';
import {PostgresRuntimeValues} from '../../lib/server/postgres-runtime-values.ts';
import * as fence from '../../lib/server/sync-fence.ts';
import * as runner from '../../lib/server/sync-runner.ts';
import * as planning from '../../lib/domain/planning.ts';
import * as history from '../../lib/domain/problem-history.ts';
import * as evidence from '../../lib/domain/learning-evidence.ts';
import * as quality from '../../lib/domain/editorial-quality.ts';
import * as queue from '../../lib/domain/ai-queue.ts';
import * as budget from '../../lib/domain/ai-budget.mjs';
import * as threads from '../../lib/domain/coaching-thread.ts';
import * as changes from '../../lib/domain/coaching-changes.ts';
import * as editor from '../../lib/domain/editor-context.ts';
import * as schema from '../../lib/domain/attempt-review.ts';
import * as references from '../../lib/domain/editorial-references.ts';
import {submissionReviewPrompt} from '../../lib/domain/editorial-prompt.ts';
import {reconcile} from '../../lib/domain/reconcile.ts';
import {indexWorkspace} from '../../lib/domain/search.ts';
import {deriveInsights} from '../../lib/domain/review.ts';
import {enrichCompanies} from '../../lib/domain/company-tags.ts';
import type {Workspace,Attempt,Problem} from '../../lib/domain/types';
import type {WorkerDependencies} from '../../lib/server/worker-loop.ts';
export const source='#include <vector>\nclass Solution {public: int sum(std::vector<int>& nums){int out=0;for(int n:nums)out+=n;return out;}};';
export const generated=()=>({classification:'baseline',summary:'You accumulate all elements.',changes:[],editorial:['Brute','Better','Optimal'].map(level=>({level,approach:'Linear accumulation',intuition:'Every element contributes to the sum.',explanation:'Add each element to the accumulator.',cpp:source,walkthrough:'For [2,3], out is 0, then 2, then 5; return 5. Empty input returns 0.',time:'O(n)',space:'O(1)',relationship:level==='Optimal'?'submitted':'alternative'})),uncertainty:'Reference code is unexecuted. Distinct intermediate complexity is not claimed.',recallPrompt:'Trace an empty input.'});
export function workerState(withAnalysis=true) {
 const s=initialWorkspace();s.identity!.handles={leetcode:'fixture',codeforces:'fixture',github:'fixture'};s.settings.aiConsent=true;s._credentials={GEMINI_API_KEY:'sealed-fixture-only'};
 s.messages=[{id:'question',role:'user',text:'Explain the boundary case.',timestamp:new Date().toISOString(),conversationId:'general',intent:'hint',evidenceIds:[],pending:true}];
 s.jobs=[{id:'coaching',kind:'coaching',status:'pending',attempts:0,nextAt:new Date(0).toISOString(),payload:{text:'Explain the boundary case.',intent:'hint',conversationId:'general',fullSolution:false,userMessageId:'question'}}];
 if(withAnalysis) {
  s.attempts=[{id:'submission',provider:'leetcode',providerId:'777',title:'Sum',problemUrl:'https://leetcode.com/problems/sum/',language:'cpp',codeKey:alice+'/attempts/source.txt',timestamp:new Date().toISOString(),verdict:'Accepted',assistance:'Unknown'} as Attempt];
  s.problems=[{id:'problem',url:s.attempts[0].problemUrl,title:'Sum',difficulty:'Easy',topic:'Arrays',pattern:'Accumulation',assistance:'Unknown',lastSolved:'',submissionUrl:'',timeReported:'',source:'Observed leetcode submission',revision:'No',sourceRow:0,statement:'Return the sum of elements.',notes:'My notes',editorialEdits:{submission:{text:'My personal edition',version:1,updatedAt:'before'}}} as Problem];
 }
 return s;
}
export async function workerStorage(state=workerState()) {
 const f=await learningStorage('postgres',state,initialWorkspace()),leases=new PostgresSyncLeases(f.sql!),values=new PostgresRuntimeValues(f.sql!);
 const storage={workspaceRepository:()=>f.repository};
 const store=moduleAt<typeof import('../../lib/server/store.ts')>('lib/server/store.ts',{'@/lib/server/runtime':{environment:()=>({})},'@/lib/server/storage-services':storage,'../domain/retired-integrations':{retireSheets},'./sync-fence':fence,
  '../domain/search':{indexWorkspace},'../domain/review':{deriveInsights},'@/lib/server/initial-workspace':{initialWorkspace},'../domain/company-tags':{enrichCompanies}});
 const requests:string[]=[],providers:string[]=[];let requestStatus=200,failTiming=false;
 const stateControl:{preflight?:boolean;usage?:DatabaseUsage;retentionRuns?:number;onRequest?:(kind:string,signal?:AbortSignal,body?:{contents:{parts:unknown[]}[]})=>Promise<void>;response?:()=>Response;onProvider?:(provider:string,signal:AbortSignal|undefined,state:Workspace)=>Promise<void>;onCalendar?:(signal?:AbortSignal)=>Promise<void>}={};
 const readCode=async()=>source;
 const fetch=async(url:string,options:RequestInit)=>{
  assert.match(url,/generativelanguage.googleapis.com/);
  const body=JSON.parse(String(options.body));const kind=body.generationConfig.responseMimeType?'analysis':'coaching';
  const saved=(await f.repository.load(alice))!,job=saved.jobs.find(j=>j.kind===kind&&j.status==='running');
  assert(job,'Request claim must be committed before inference');assert(saved.activeCoachRequest);assert.equal(saved.activeCoachRequest.id,job.id);
  assert((saved.aiUsage.operations?.[kind as 'analysis'|'coaching']||0)>0,'Request allowance must be durable before inference');
  requests.push(kind);await stateControl.onRequest?.(kind,options.signal||undefined,body);
  if(stateControl.response)return stateControl.response();
  return Response.json({modelVersion:'fixture-returned-model',responseId:'fixture-response',usageMetadata:{promptTokenCount:42,candidatesTokenCount:58,totalTokenCount:100},candidates:[{content:{parts:[{text:kind==='analysis'?JSON.stringify(generated()):'Try the empty input first.'}]}}]},{status:requestStatus});
 };
 const common={'../domain/conversation-context':contexts,'./coaching-stream':streaming,'./gemini':{coachingModel:()=> 'fixture-model'},'./credentials':{config:async()=>({GEMINI_API_KEY:'fixture-key-no-external-use'})},'./store':{readCode,Conflict:store.Conflict},'../domain/ai-queue':queue,'../domain/ai-budget.mjs':budget};
 const coach=moduleAt<typeof import('../../lib/server/coach.ts')>('lib/server/coach.ts',{...common,'../domain/dsa-workspace':dsaWorkspace,'../domain/coaching-attempts':attemptsLookup,'./code-unavailable':unavailable,'../domain/coaching-thread':threads,'../domain/coaching-changes':changes,'../domain/problem-history':history,'../domain/editor-context':editor},{fetch,AbortSignal});
 const review=moduleAt<typeof import('../../lib/server/submission-review.ts')>('lib/server/submission-review.ts',{...common,'../domain/editorial-generation':generation,'../domain/learning-evidence':evidence,'./capture':{canonical:history.problemIdentity},'./coach':coach,'../domain/planning':planning,'../domain/attempt-review':schema,'../domain/editorial-quality':quality,'../domain/editorial-prompt':{submissionReviewPrompt},'../domain/review-grounding':grounding,'../domain/attempt-target':{attemptTarget},'../domain/editorial-references':references},{fetch,AbortSignal});
 const analysis=moduleAt<typeof import('../../lib/server/analysis-jobs.ts')>('lib/server/analysis-jobs.ts',{'../domain/conversation-context':contexts,'../domain/learning-evidence':evidence,'../domain/ai-queue':queue,'./submission-review':review,'./coach':coach});
 const sync=moduleAt<typeof import('../../lib/server/synchronization.ts')>('lib/server/synchronization.ts',{
  '../domain/conversation-context':contexts,'./postgres-sync-preflight':preflight,'./problem-metadata':{refreshWorkspaceMetadata:async()=>({updated:0,remaining:0})},'../domain/problem-history':history,'../domain/learning-evidence':evidence,'../domain/editorial-quality':quality,'./store':store,
  '@/lib/server/storage-services':{syncPreflight:async(owner:string,options?:preflight.SyncPreflightOptions)=>stateControl.preflight?preflight.postgresSyncPreflight(f.sql!,owner,undefined,options):null,recordSyncCheckpoint:(owner:string,value:Record<string,unknown>,token:string)=>values.write(owner,'last-sync',value,token),databaseTransferStatus:async()=>stateControl.usage||databaseUsage({enabled:false,budgetBytes:1_000_000_000},null),acquireLease:leases.acquire.bind(leases),renewLease:leases.renew.bind(leases),releaseLease:leases.release.bind(leases)},'./sync-runner':runner,'../domain/ai-queue':queue,'../domain/ai-budget.mjs':budget,
  './editor-evidence':{settleAttemptTiming:async()=>{if(failTiming)throw new Error('Timing storage unavailable');},expireReplay:async()=>{stateControl.retentionRuns=(stateControl.retentionRuns||0)+1;}},'../domain/reconcile':{reconcile},
  './providers':{refreshProvider:async(s:Workspace,_owner:string,provider:string,signal?:AbortSignal)=>{providers.push(provider);await stateControl.onProvider?.(provider,signal,s);s.connections.find(c=>c.id===provider)!.lastSync=new Date().toISOString();}},
  './calendar':{refreshCalendar:async(_state:Workspace,signal?:AbortSignal)=>{if(!stateControl.onCalendar)throw new Error('No calendar expected.');await stateControl.onCalendar(signal);}},'./analysis-jobs':analysis,
  './notifications':{sendNotifications:()=>{throw new Error('No notification expected.');}},'../domain/planning':planning,
 });
 const deps:WorkerDependencies={revision:f.repository.readRevision.bind(f.repository),read:owner=>values.read(owner,'worker-status'),write:values.write.bind(values),synchronize:sync.synchronize};
 return {...f,store,leases,values,sync,coach,deps,requests,providers,stateControl,failTiming(){failTiming=true;},quota(){requestStatus=429;}};
}
