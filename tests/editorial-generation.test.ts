import * as sessionGemini from '../lib/server/session-gemini.ts';
import * as generation from '../lib/domain/editorial-generation.ts';
import * as grounding from '../lib/domain/review-grounding.ts';
import {attemptTarget} from '../lib/domain/attempt-target.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as quality from '../lib/domain/editorial-quality.ts';
import * as evidence from '../lib/domain/learning-evidence.ts';
import * as budget from '../lib/domain/ai-budget.mjs';
import * as queue from '../lib/domain/ai-queue.ts';
import * as schema from '../lib/domain/attempt-review.ts';
import {submissionReviewPrompt} from '../lib/domain/editorial-prompt.ts';
import * as references from '../lib/domain/editorial-references.ts';
import {problemIdentity} from '../lib/domain/problem-history.ts';
import {today} from '../lib/domain/planning.ts';
import type {Workspace,AttemptReview} from '../lib/domain/types.ts';
const code='#include <vector>\nclass Solution {public: int sum(std::vector<int>& nums){int out=0;for(int n:nums)out+=n;return out;}};';
const generated=()=>({classification:'baseline',summary:'You accumulate all elements.',changes:[],editorial:['Brute','Better','Optimal'].map(level=>({level,approach:'Linear accumulation',intuition:'Every element contributes to the sum.',explanation:'Add each element to the accumulator.',cpp:code,walkthrough:'For [2,3], out is 0, then 2, then 5; return 5. Empty input returns 0.',time:'O(n)',space:'O(1)',relationship:level==='Optimal'?'submitted':'alternative'})),uncertainty:'Reference code is unexecuted. Distinct intermediate complexity is not claimed.',recallPrompt:'Trace an empty input.'});
const state=()=>({settings:{aiConsent:true},connections:[],aiUsage:{date:today(),count:0},tasks:[],sessions:[],messages:[],insights:[],jobs:[],problems:[{id:'p',url:'https://leetcode.com/problems/sum/',statement:'Return the sum of elements.'}],attempts:[{id:'a',provider:'leetcode',providerId:'1',title:'Sum',problemUrl:'https://leetcode.com/problems/sum/',language:'cpp',codeKey:'owner/a.cpp',timestamp:'2026-10-14T00:00:00Z',verdict:'Accepted',assistance:'Unknown'}]}) as unknown as Workspace;
function reviewer(response:unknown,status=200,source:string|Record<string,string>=code,metadata:Record<string,unknown>={}){
 const calls:Record<string,unknown>[]=[];
 const modules:Record<string,unknown>={
  '../domain/editorial-generation':generation,'../domain/learning-evidence':evidence,'./gemini':{coachingModel:()=> 'fixture',requestGeminiContent:async(_state:unknown,_configured:unknown,_key:string,send:(model:string)=>Promise<Response>)=>({model:'fixture',response:await send('fixture')})},'./credentials':{config:async()=>({GEMINI_API_KEY:'isolated-test-key'})},
  './session-gemini':sessionGemini,'./store':{environment:()=>({}),readCode:async(owner:string,key:string)=>{assert.equal(owner,'owner');assert(key.startsWith('owner/'));if(typeof source==='string'){assert.equal(key,'owner/a.cpp');return source;}assert(Object.hasOwn(source,key));return source[key];}},
  './capture':{canonical:problemIdentity},'./coach':{redact:(text:string)=>text},'../domain/planning':{today},
  '../domain/attempt-review':schema,'../domain/ai-queue':queue,'../domain/ai-budget.mjs':budget,
  '../domain/editorial-quality':quality,'../domain/editorial-prompt':{submissionReviewPrompt},'../domain/review-grounding':grounding,'../domain/attempt-target':{attemptTarget},'../domain/editorial-references':references,
 };
 const output=ts.transpileModule(readFileSync('lib/server/submission-review.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const context=vm.createContext({exports:{},require:(name:string)=>{if(!(name in modules))throw new Error('Unexpected dependency '+name);return modules[name];},AbortSignal,Date,JSON,crypto,fetch:async(url:string,options:{body:string})=>{assert.match(url,/generativelanguage.googleapis.com/);calls.push(JSON.parse(options.body));return {ok:status===200,status,json:async()=>({...metadata,candidates:[{content:{parts:[{text:JSON.stringify(response)}]}}]})};}});
 vm.runInContext(output,context);const review=context.exports.reviewSubmission as typeof import('../lib/server/submission-review.ts').reviewSubmission;return {review:(state:Workspace,owner:string,id:string,lifecycle?:Parameters<typeof review>[4])=>review(state,owner,id,'fixture-session-key-no-external-use',lifecycle),calls};
}
test('provider output with reference stubs never replaces an existing review or personal edition',async()=>{
 const s=state(),old={...generated(),generatedAt:'old',evidenceIds:['a']} as AttemptReview;s.attempts[0].review=old;s.problems[0].editorialEdits={a:{text:'My explanation',version:2,updatedAt:'before'}};
 const result=generated();result.editorial[0].cpp='int sum(std::vector<int>& nums){return 0;}';const f=reviewer(result);
 await assert.rejects(f.review(s,'owner','a'),/constant-return.*stub/);assert.equal(s.attempts[0].review,old);assert.equal(s.insights.length,0);assert.equal(s.problems[0].editorialEdits.a.text,'My explanation');assert.equal(s.aiUsage.operations?.analysis,1);
});
test('complete output preserves actual submitted code and writes a quality-versioned evidence review',async()=>{
 const s=state(),result=generated();result.editorial[2].cpp='int invented(){return 999;}';const f=reviewer(result);
 await f.review(s,'owner','a');assert.equal(s.attempts[0].review?.schemaVersion,4);assert.equal(s.attempts[0].review?.editorial[2].cpp,code);assert.equal(s.insights.length,1);
 const contents=f.calls[0].contents as {parts:{text:string}[]}[];assert.equal(JSON.parse(contents[0].parts[0].text).attempt.code,code);assert.equal(s.aiUsage.operations?.analysis,1);
});
test('wrong reference signatures and blank explanations fail before publication',async()=>{
 for(const kind of ['signature','blank']){const s=state(),result=generated();if(kind==='signature')result.editorial[0].cpp='int other(int n){return n*2;}';else result.uncertainty='';const f=reviewer(result);await assert.rejects(f.review(s,'owner','a'),/incomplete/);assert.equal(s.attempts[0].review,undefined);assert.equal(s.insights.length,0);}
});
test('exhausted analysis budget stops before a provider request and keeps existing evidence',async()=>{
 const s=state();s.aiUsage={date:today(),count:30,operations:{analysis:30}};const f=reviewer(generated());await assert.rejects(f.review(s,'owner','a'),/allowance/);assert.equal(f.calls.length,0);assert.equal(s.aiUsage.count,30);
});
test('quota exhaustion remains a deferred condition rather than publishing a partial editorial',async()=>{
 const s=state(),f=reviewer({},429);await assert.rejects(f.review(s,'owner','a'),queue.DeferredAiError);assert.equal(s.attempts[0].review,undefined);assert.equal(s.insights.length,0);
});
test('the recognised baseline works without AI consent or quota and preserves personal editions',async()=>{
 const source='class Solution{public:string maxSumOfSquares(int num,int sum){if(sum>num*9)return "";int slots=num;string out="";int rest=sum;while(rest>=10){out+=to_string(9);rest-=9;slots--;}if(rest<10)out+=to_string(rest);slots--;while(slots--){out+="0";}return out;}};';
 const s=state();s.settings.aiConsent=false;s.aiUsage={date:today(),count:30,operations:{analysis:30}};s.attempts[0].problemUrl=references.digitSquaresSource;s.problems[0].url=references.digitSquaresSource;s.problems[0].editorialEdits={a:{text:'My own notes',version:1,updatedAt:'before'}};
 const f=reviewer({},429,source);await f.review(s,'owner','a');assert.equal(f.calls.length,0);assert.equal(s.aiUsage.count,30);assert.equal(s.attempts[0].review?.referenceSource,references.digitSquaresSource);assert.equal(s.attempts[0].review?.editorial[2].cpp,source);assert.equal(s.problems[0].editorialEdits.a.text,'My own notes');assert.match(s.attempts[0].review!.editorial[2].walkthrough!,/rest=8,slots=1/);
});

test('actual analysis keeps an identical revision as unchanged and supplies saved feedback to its next generation',async()=>{const s=state(),a=s.attempts[0];s.attempts.push({...a,id:'previous',providerId:'older',timestamp:'2026-10-13T00:00:00Z'});a.practice='revision';s.reviewFeedback={'analysis-a':{version:1,sourceVersion:'old-source',rating:'not_useful',dismissed:false,correction:'Runtime alone is not evidence of an improved method.',updatedAt:'2026-10-14T00:00:00Z'}};const result={...generated(),classification:'pivot',changes:[{category:'Approach',observation:'Changed the algorithm',evidence:'`unordered_map<int,int> seen;`',nextStep:'Use a map'}]};const f=reviewer(result);await f.review(s,'owner','a');assert.equal(a.review?.classification,'unchanged');assert.equal(a.review?.changes.length,0);assert.equal(a.practice,'revision');assert.equal(a.review?.comparedTo,'previous');const payload=JSON.parse((f.calls[0].contents as {parts:{text:string}[]}[])[0].parts[0].text);assert.match(payload.previousCorrection,/Runtime alone/);assert.equal(s.reviewFeedback['analysis-a'].correction,payload.previousCorrection);});
test('actual analysis withholds invented code claims while preserving the submitted C++ and saved personal editorial',async()=>{const s=state(),a=s.attempts[0];s.attempts.push({...a,id:'previous',providerId:'older',timestamp:'2026-10-13T00:00:00Z',codeKey:'owner/previous.cpp'});s.problems[0].editorialEdits={a:{text:'Keep this personal explanation.',version:1,updatedAt:'before'}};const result={...generated(),classification:'fix',changes:[{category:'Correctness',observation:'A nonexistent map fixed the algorithm.',evidence:'`unordered_map<int,int> seen;`',nextStep:'Test the map.'}]};const f=reviewer(result,200,{'owner/a.cpp':code,'owner/previous.cpp':'class Solution{public:int sum(std::vector<int>& nums){return 0;}};'});await f.review(s,'owner','a');assert.equal(a.review?.classification,'uncertain');assert.equal(a.review?.grounding?.withheldChanges,1);assert.equal(a.review?.editorial[2].cpp,code);assert.equal(s.problems[0].editorialEdits.a.text,'Keep this personal explanation.');assert.doesNotMatch(s.insights[0].body,/map fixed/);});
test('source-association conflicts stop before requesting AI or consuming budget',async()=>{const s=state(),a=s.attempts[0];a.provider='manual';a.problemUrl='https://leetcode.com/problems/other/';s.attempts.push({...a,id:'platform',provider:'leetcode',problemUrl:'https://leetcode.com/problems/sum/'});const f=reviewer(generated());await assert.rejects(f.review(s,'owner','a'),/association conflict/);assert.equal(f.calls.length,0);assert.equal(s.aiUsage.count,0);});

test('inconsistent complexity ordering never publishes or overwrites the personal edition',async()=>{
 const s=state();s.problems[0].editorialEdits={a:{text:'Keep this edition',version:2,updatedAt:'before'}};const result=generated();result.editorial[0].time='O(n)';result.editorial[2].time='O(n log n)';const f=reviewer(result);
 await assert.rejects(f.review(s,'owner','a'),/worse stated time/);assert.equal(s.attempts[0].review,undefined);assert.equal(s.problems[0].editorialEdits.a.text,'Keep this edition');
});
test('first-attempt generation retains the submitted-method explanation without claiming an improvement',async()=>{
 const s=state(),f=reviewer(generated());await f.review(s,'owner','a');assert.match(s.attempts[0].review!.summary,/accumulate all elements/);assert.equal(s.attempts[0].review!.classification,'baseline');
});

test('published and rejected drafts retain actual response metadata without replacing a saved edition',async()=>{
 const metadata={modelVersion:'provider-model-version',responseId:'response-123',usageMetadata:{promptTokenCount:123,candidatesTokenCount:456,thoughtsTokenCount:7,totalTokenCount:586}};
 const s=state(),f=reviewer(generated(),200,code,metadata);await f.review(s,'owner','a');
 const published=s.attempts[0].review!,receipt=published.generation!;assert.equal(receipt.source,'gemini');assert.equal(receipt.model,'fixture');assert.equal(receipt.modelVersion,'provider-model-version');assert.equal(receipt.responseId,'response-123');assert.equal(receipt.usage?.totalTokens,586);assert.equal(receipt.outcome,'published');assert.equal(s.attempts[0].editorialGenerations?.length,1);
 s.problems[0].editorialEdits={a:{text:'My saved edition',version:3,updatedAt:'before'}};
 const broken=generated();broken.editorial[0].cpp='int sum(std::vector<int>& nums){return 0;}';await assert.rejects(reviewer(broken,200,code,metadata).review(s,'owner','a'));
 assert.equal(s.attempts[0].review,published);assert.equal(published.generation?.outcome,'published');assert.equal(s.attempts[0].editorialGenerations?.at(-1)?.outcome,'rejected');assert.equal(s.attempts[0].editorialGenerations?.at(-1)?.usage?.totalTokens,586);assert.equal(s.problems[0].editorialEdits.a.text,'My saved edition');
});
test('provider quota failures have a receipt but never invent token counts',async()=>{
 const s=state();await assert.rejects(reviewer({},429).review(s,'owner','a'));const receipt=s.attempts[0].editorialGenerations![0];assert.equal(receipt.outcome,'rate_limited');assert.equal(receipt.httpStatus,429);assert.equal(receipt.usage,undefined);assert.equal(s.attempts[0].review,undefined);
});

test('failed reservation rolls back the unsent receipt and allowance',async()=>{
 const s=state(),f=reviewer(generated());const run=f.review;
 await assert.rejects(run(s,'owner','a',{beforeRequest:async()=>{assert.equal(s.attempts[0].editorialGenerations?.[0].outcome,'requesting');throw new Error('Reservation rejected');}}),/Reservation rejected/);
 assert.equal(f.calls.length,0);assert.equal(s.aiUsage.count,0);assert.equal(s.attempts[0].editorialGenerations,undefined);
});
