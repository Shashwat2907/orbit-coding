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
function reviewer(response:unknown,status=200,source=code){
 const calls:Record<string,unknown>[]=[];
 const modules:Record<string,unknown>={
  '../domain/learning-evidence':evidence,'./gemini':{coachingModel:()=> 'fixture'},'./credentials':{config:async()=>({GEMINI_API_KEY:'isolated-test-key'})},
  './store':{readCode:async(owner:string,key:string)=>{assert.equal(owner,'owner');assert.equal(key,'owner/a.cpp');return source;}},
  './capture':{canonical:problemIdentity},'./coach':{redact:(text:string)=>text},'../domain/planning':{today},
  '../domain/attempt-review':schema,'../domain/ai-queue':queue,'../domain/ai-budget.mjs':budget,
  '../domain/editorial-quality':quality,'../domain/editorial-prompt':{submissionReviewPrompt},'../domain/editorial-references':references,
 };
 const output=ts.transpileModule(readFileSync('lib/server/submission-review.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const context=vm.createContext({exports:{},require:(name:string)=>{if(!(name in modules))throw new Error('Unexpected dependency '+name);return modules[name];},AbortSignal,Date,JSON,fetch:async(url:string,options:{body:string})=>{assert.match(url,/generativelanguage.googleapis.com/);calls.push(JSON.parse(options.body));return {ok:status===200,status,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(response)}]}}]})};}});
 vm.runInContext(output,context);return {review:context.exports.reviewSubmission as (s:Workspace,owner:string,id:string)=>Promise<void>,calls};
}
test('provider output with reference stubs never replaces an existing review or personal edition',async()=>{
 const s=state(),old={...generated(),generatedAt:'old',evidenceIds:['a']} as AttemptReview;s.attempts[0].review=old;s.problems[0].editorialEdits={a:{text:'My explanation',version:2,updatedAt:'before'}};
 const result=generated();result.editorial[0].cpp='int sum(std::vector<int>& nums){return 0;}';const f=reviewer(result);
 await assert.rejects(f.review(s,'owner','a'),/constant-return.*stub/);assert.equal(s.attempts[0].review,old);assert.equal(s.insights.length,0);assert.equal(s.problems[0].editorialEdits.a.text,'My explanation');assert.equal(s.aiUsage.operations?.analysis,1);
});
test('complete output preserves actual submitted code and writes a quality-versioned evidence review',async()=>{
 const s=state(),result=generated();result.editorial[2].cpp='int invented(){return 999;}';const f=reviewer(result);
 await f.review(s,'owner','a');assert.equal(s.attempts[0].review?.schemaVersion,3);assert.equal(s.attempts[0].review?.editorial[2].cpp,code);assert.equal(s.insights.length,1);
 const contents=f.calls[0].contents as {parts:{text:string}[]}[];assert.equal(JSON.parse(contents[0].parts[0].text).attempt.code,code);assert.equal(s.aiUsage.operations?.analysis,1);
});
test('wrong reference signatures and blank explanations fail before publication',async()=>{
 for(const kind of ['signature','blank']){const s=state(),result=generated();if(kind==='signature')result.editorial[0].cpp='int other(int n){return n*2;}';else result.uncertainty='';const f=reviewer(result);await assert.rejects(f.review(s,'owner','a'),/incomplete/);assert.equal(s.attempts[0].review,undefined);assert.equal(s.insights.length,0);}
});
test('exhausted analysis budget stops before a provider request and keeps existing evidence',async()=>{
 const s=state();s.aiUsage={date:today(),count:30,operations:{analysis:30}};const f=reviewer(generated());await assert.rejects(f.review(s,'owner','a'),/budget/);assert.equal(f.calls.length,0);assert.equal(s.aiUsage.count,30);
});
test('quota exhaustion remains a deferred condition rather than publishing a partial editorial',async()=>{
 const s=state(),f=reviewer({},429);await assert.rejects(f.review(s,'owner','a'),queue.DeferredAiError);assert.equal(s.attempts[0].review,undefined);assert.equal(s.insights.length,0);
});
test('the recognised baseline works without AI consent or quota and preserves personal editions',async()=>{
 const source='class Solution{public:string maxSumOfSquares(int num,int sum){if(sum>num*9)return "";int slots=num;string out="";int rest=sum;while(rest>=10){out+=to_string(9);rest-=9;slots--;}if(rest<10)out+=to_string(rest);slots--;while(slots--){out+="0";}return out;}};';
 const s=state();s.settings.aiConsent=false;s.aiUsage={date:today(),count:30,operations:{analysis:30}};s.attempts[0].problemUrl=references.digitSquaresSource;s.problems[0].url=references.digitSquaresSource;s.problems[0].editorialEdits={a:{text:'My own notes',version:1,updatedAt:'before'}};
 const f=reviewer({},429,source);await f.review(s,'owner','a');assert.equal(f.calls.length,0);assert.equal(s.aiUsage.count,30);assert.equal(s.attempts[0].review?.referenceSource,references.digitSquaresSource);assert.equal(s.attempts[0].review?.editorial[2].cpp,source);assert.equal(s.problems[0].editorialEdits.a.text,'My own notes');assert.match(s.attempts[0].review!.editorial[2].walkthrough!,/rest=8,slots=1/);
});
