import {z} from 'zod';
import {contestCoachingContext,contestSelection,type ContestCoachingSelection,type ContestFacts,type ContestSelection} from '../domain/contest-review';
import type {Workspace} from '../domain/types';
import {HttpError} from './http-error';
import {providerRequest} from './provider-http';

const standings=z.object({status:z.literal('OK'),result:z.object({contest:z.object({
 id:z.number().int(),phase:z.string(),durationSeconds:z.number().int().positive(),startTimeSeconds:z.number().int().positive().optional(),
})})});
const cache=new Map<number,{until:number;facts:Promise<ContestFacts>}>();
async function contestFacts(contestId:number){
 const cached=cache.get(contestId);
 if(cached&&cached.until>Date.now())return cached.facts.catch(()=>undefined);
 const facts=(async()=>{
  const query=new URLSearchParams({contestId:String(contestId),from:'1',count:'1'});
  const response=await providerRequest('https://codeforces.com/api/contest.standings?'+query,{redirect:'error',signal:AbortSignal.timeout(5000)});
  const {contest}=standings.parse(await response.json()).result;
  if(contest.id!==contestId)throw new Error('Unexpected contest');
  return {finished:contest.phase==='FINISHED',durationSeconds:contest.durationSeconds,startTimeSeconds:contest.startTimeSeconds};
 })();
 if(cache.size>=64)cache.delete(cache.keys().next().value!);
 cache.set(contestId,{until:Date.now()+300000,facts});
 try{return await facts;}catch{if(cache.get(contestId)?.facts===facts)cache.delete(contestId);return undefined;}
}

export function contestReviewFacts(selection:ContestSelection){
 if(selection.contestId!==undefined&&(!selection.record||selection.virtualStart!==undefined))return contestFacts(selection.contestId);
}

const unavailable='This upsolve is no longer available. Reopen the contest review to choose current evidence. Your draft is still here.';
function currentContestCoaching(state:Workspace,input:ContestCoachingSelection,selection:ContestSelection|undefined,facts:ContestFacts|undefined){
 const result=selection?.contestId!==undefined?contestCoachingContext(state,selection,facts,input):undefined;
 if(!result)throw new HttpError(422,unavailable);
 return result;
}

export async function resolveContestCoaching(state:Workspace,input:ContestCoachingSelection){
 const selection=contestSelection(state,input.id);
 if(selection?.contestId===undefined||!state.attempts.some(attempt=>attempt.id===input.attemptId&&attempt.codeforcesParticipation?.contestId===selection.contestId))
  throw new HttpError(422,unavailable);
 const facts=await contestReviewFacts(selection);
 return {...currentContestCoaching(state,input,selection,facts),facts};
}

export function validateContestCoaching(state:Workspace,input:ContestCoachingSelection,previous:Awaited<ReturnType<typeof resolveContestCoaching>>){
 const next=currentContestCoaching(state,input,contestSelection(state,input.id),previous.facts);
 if(next.sourceKey!==previous.sourceKey||JSON.stringify(next.evidence)!==JSON.stringify(previous.evidence))
  throw new HttpError(422,unavailable);
}
