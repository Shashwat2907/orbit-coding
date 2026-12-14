import {groundReview} from '../domain/review-grounding';
import {attemptTarget} from '../domain/attempt-target';
import type {AiRequestLifecycle} from './ai-request';
import {learningAttempt,learningMessages} from '../domain/learning-evidence';
import {coachingModel,requestGeminiContent} from './gemini';
import {omitGeminiKey} from './session-gemini';
import {appendEditorialGeneration,providerGenerationMetadata} from '../domain/editorial-generation';
import type {EditorialGeneration,Workspace} from '../domain/types';
import {readCode,environment} from './store';
import {canonical} from './capture';
import {redact} from './coach';
import {today} from '../domain/planning';
import {attemptReview,attemptReviewResponseSchema} from '../domain/attempt-review';
import {DeferredAiError} from '../domain/ai-queue';
import {aiAvailable,useAi as reserveAiAllowance} from '../domain/ai-budget.mjs';
import {editorialIssues,editorialVersion} from '../domain/editorial-quality';
import {submissionReviewPrompt} from '../domain/editorial-prompt';
import {reviewedDigitSquares} from '../domain/editorial-references';
export async function reviewSubmission(s:Workspace,owner:string,attemptId:string,geminiKey:string,lifecycle:AiRequestLifecycle={}){
 const localAttempt=s.attempts.find(a=>a.id===attemptId);
 if(localAttempt&&attemptTarget(localAttempt,s.attempts).associationWarning)throw new Error('Source association conflict: inspect the matching platform submission before generating a comparison.');
 if(localAttempt?.codeKey&&learningAttempt(localAttempt)&&!s.attempts.some(a=>learningAttempt(a)&&a.codeKey&&canonical(a.problemUrl)===canonical(localAttempt.problemUrl)&&a.timestamp<localAttempt.timestamp)){
  const reference=reviewedDigitSquares(await readCode(owner,localAttempt.codeKey),localAttempt.problemUrl);
  if(reference){
   const generation:EditorialGeneration={id:crypto.randomUUID(),source:'local_reference',outcome:'published',startedAt:new Date().toISOString(),completedAt:new Date().toISOString()};appendEditorialGeneration(localAttempt,generation);
   localAttempt.review={...reference,generation,schemaVersion:editorialVersion,classification:'baseline',changes:[],generatedAt:new Date().toISOString(),evidenceIds:[localAttempt.id]};
   const id='analysis-'+localAttempt.id,old=s.insights.find(i=>i.id===id),value={id,title:localAttempt.title+': baseline',body:reference.summary,kind:'focus' as const,category:'Approach',action:reference.recallPrompt,uncertainty:reference.uncertainty,evidenceIds:[localAttempt.id],correction:old?.correction};
   s.insights=old?s.insights.map(i=>i.id===id?value:i):[...s.insights,value];return;
  }
 }
const cfg={GEMINI_MODEL:environment().GEMINI_MODEL,GEMINI_API_KEY:geminiKey};if(!s.settings.aiConsent)throw new DeferredAiError('Connect coaching and accept the provider policy to analyze captured code. Tracking continues.','setup');if(!aiAvailable(s.aiUsage,'analysis',today()))throw new DeferredAiError('Today’s editorial allowance is used. Try again tomorrow.','budget');const attempt=s.attempts.find(a=>a.id===attemptId);if(!attempt?.codeKey)throw new Error('This attempt has no captured source.');const problem=s.problems.find(p=>canonical(p.url)===canonical(attempt.problemUrl));if(problem&&!problem.statement&&canonical(problem.url).startsWith('leetcode:')){try{const response=await fetch('https://leetcode.com/graphql',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:'query ($slug: String!) { question(titleSlug:$slug) { content } }',variables:{slug:canonical(problem.url).slice(9)}}),signal:AbortSignal.timeout(10000)});if(response.ok){const value=await response.json() as {data?:{question?:{content?:unknown}}};const content=value.data?.question?.content;if(typeof content==='string'&&content.trim()){problem.statement=content.replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').slice(0,12000);problem.statementCapturedAt=new Date().toISOString();}}}catch{/* Captured source stays analyzable with explicit missing-statement limits. */}}const previous=s.attempts.filter(a=>learningAttempt(a)&&a.codeKey&&canonical(a.problemUrl)===canonical(attempt.problemUrl)&&a.timestamp<attempt.timestamp&&!attemptTarget(a,s.attempts).associationWarning).sort((a,b)=>b.timestamp.localeCompare(a.timestamp))[0],task=s.tasks.find(t=>t.id===attempt.taskId),ids=[...(previous?[previous.id]:[]),attempt.id],sessions=s.sessions.filter(session=>session.id===attempt.sessionId||session.id===previous?.sessionId),coaching=learningMessages(s.messages).filter(m=>(task&&m.taskId===task.id)||m.conversationId==='problem:'+canonical(attempt.problemUrl)).slice(-6);ids.push(...coaching.map(m=>m.id));const currentSource=await readCode(owner,attempt.codeKey),previousSource=previous?await readCode(owner,previous.codeKey):null;const context={attempt:{id:attempt.id,verdict:attempt.verdict,language:attempt.language,runtime:attempt.runtime,memory:attempt.memory,assistance:attempt.assistance,code:currentSource.slice(0,16000)},previous:previous?{id:previous.id,verdict:previous.verdict,assistance:previous.assistance,code:(previousSource||'').slice(0,16000)}:null,task:task?{title:task.title,criteria:task.criteria}:null,reflections:sessions.map(session=>({seconds:session.seconds,reflection:session.reflection,assistance:session.assistance})),problem:{title:attempt.title,statement:s.problems.find(p=>canonical(p.url)===canonical(attempt.problemUrl))?.statement||coaching.slice().reverse().find(m=>m.context?.statement)?.context?.statement||'Statement and constraints unavailable'},coaching:coaching.map(m=>({id:m.id,role:m.role,text:m.text.slice(0,1600),assistance:m.assistance})),requestedEditorialCorrection:s.jobs.find(j=>j.kind==='analysis'&&j.payload.attemptId===attempt.id&&j.status!=='done')?.payload.editorialFeedback,previousGenerationError:s.jobs.find(j=>j.kind==='analysis'&&j.payload.attemptId===attempt.id&&j.status!=='done')?.error?.slice(0,1600)||editorialIssues(attempt.review).map(i=>i.level+': '+i.message).join(' '),previousCorrection:s.reviewFeedback?.['analysis-'+attempt.id]?.correction||s.insights.find(i=>i.id==='analysis-'+attempt.id)?.correction,previousFeedback:s.reviewFeedback?.['analysis-'+attempt.id]};
 const generation:EditorialGeneration={id:crypto.randomUUID(),source:'gemini',outcome:'requesting',startedAt:new Date().toISOString(),model:coachingModel(s,cfg)};
 const previousGenerations=attempt.editorialGenerations;
 lifecycle.signal?.throwIfAborted();const previousUsage=s.aiUsage;s.aiUsage=reserveAiAllowance(s.aiUsage,'analysis',today());
 appendEditorialGeneration(attempt,generation);
 try{await lifecycle.beforeRequest?.();}catch(error){s.aiUsage=previousUsage;attempt.editorialGenerations=previousGenerations;throw error;}
 try{
 lifecycle.signal?.throwIfAborted();
 const {response,model}=await requestGeminiContent(s,cfg.GEMINI_MODEL,geminiKey,model=>fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':geminiKey},cache:'no-store',redirect:'error',body:JSON.stringify({systemInstruction:{parts:[{text:submissionReviewPrompt}]},contents:[{role:'user',parts:[{text:redact(JSON.stringify(context),cfg)}]}],generationConfig:{responseMimeType:'application/json',responseSchema:attemptReviewResponseSchema,maxOutputTokens:10000,temperature:.2}}),signal:lifecycle.signal?AbortSignal.any([lifecycle.signal,AbortSignal.timeout(45000)]):AbortSignal.timeout(45000)}),lifecycle.signal);generation.model=model;generation.httpStatus=response.status;if(response.status===429)throw new DeferredAiError('The provider quota is exhausted. Retry this editorial from your session.','quota');if(!response.ok)throw new Error('Analysis provider returned '+response.status);const result=await response.json() as {candidates?:{content?:{parts?:{text?:string}[]}}[]};Object.assign(generation,providerGenerationMetadata(JSON.parse(omitGeminiKey(JSON.stringify(result),geminiKey))));const text=result.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('')||'',decoded=JSON.parse(omitGeminiKey(text,geminiKey));const parsed=attemptReview.safeParse(Array.isArray(decoded)&&decoded.length===1?decoded[0]:decoded);if(!parsed.success)throw new Error('Generated editorial is incomplete: '+parsed.error.issues.map(i=>i.path.join('.')+': '+i.message).join('; '));const review=parsed.data;
 if(review.editorial.some((e,i)=>e.level!==['Brute','Better','Optimal'][i]))throw new Error('Editorial must cover Brute, Better and Optimal in order.');
 for(const e of review.editorial){if(e.relationship==='submitted'&&/c\+\+|cpp/i.test(attempt.language)&&context.attempt.code.length<=12000)e.cpp=context.attempt.code;if(e.relationship==='previous'&&previous&&/c\+\+|cpp/i.test(previous.language)&&context.previous&&context.previous.code.length<=12000)e.cpp=context.previous.code;}
 if(context.problem.statement==='Statement and constraints unavailable'){review.editorial=review.editorial.map(e=>e.relationship==='alternative'?{...e,relationship:'unverified' as const}:e);review.uncertainty='Problem statement and constraints were not captured. This is a code baseline; suitability and global optimality are unverified. '+review.uncertainty;}
 const issues=editorialIssues({...review,generatedAt:'',evidenceIds:[]},context.attempt.code);
 if(issues.length)throw new Error('Generated editorial is incomplete: '+issues.map(i=>i.level+': '+i.message).join(' '));
 generation.outcome='published';generation.completedAt=new Date().toISOString();
 attempt.review={generation,...groundReview(review,currentSource,previousSource,currentSource.length>16000||(previousSource?.length||0)>16000),schemaVersion:editorialVersion,generatedAt:new Date().toISOString(),comparedTo:previous?.id,evidenceIds:ids};
 if(attempt.review.grounding?.withheldChanges&&!attempt.review.changes.length&&attempt.review.classification==='uncertain')attempt.review.recallPrompt='Open both source snapshots and trace the smallest failing input. A specific diagnosis was not established.';
 const id='analysis-'+attempt.id,old=s.insights.find(i=>i.id===id);
 const grounded=attempt.review;const value={id,title:attempt.title+': '+grounded.classification,body:grounded.summary,kind:'focus' as const,category:grounded.changes[0]?.category||'Approach',action:grounded.changes[0]?.nextStep||grounded.recallPrompt,uncertainty:grounded.uncertainty,evidenceIds:ids,correction:old?.correction};
 s.insights=old?s.insights.map(i=>i.id===id?value:i):[...s.insights,value];
 }catch(error){
  generation.outcome=lifecycle.signal?.aborted?'interrupted':generation.httpStatus===429?'rate_limited':generation.httpStatus===200?'rejected':'failed';
  generation.completedAt=new Date().toISOString();throw error;
 }
}
