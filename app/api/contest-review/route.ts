import {z} from 'zod';
import {contestReviewId,contestSelection,buildContestReview,saveContestReview,type ContestFacts} from '@/lib/domain/contest-review';
import {endpoint,owner,json,body,version,HttpError} from '@/lib/server/http';
import {load,save} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {providerRequest} from '@/lib/server/provider-http';

const standings=z.object({status:z.literal('OK'),result:z.object({contest:z.object({
 id:z.number().int(),phase:z.string(),durationSeconds:z.number().int().positive(),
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
  return {finished:contest.phase==='FINISHED',durationSeconds:contest.durationSeconds};
 })();
 if(cache.size>=64)cache.delete(cache.keys().next().value!);
 cache.set(contestId,{until:Date.now()+300000,facts});
 try{return await facts;}catch{if(cache.get(contestId)?.facts===facts)cache.delete(contestId);return undefined;}
}

export async function GET(request:Request){return endpoint(async()=>{
 const account=await owner(request),id=contestReviewId.parse(new URL(request.url).searchParams.get('id')),state=await load(account);
 const selection=contestSelection(state,id);
 if(!selection)throw new HttpError(404,'This contest is unavailable in your saved history.');
 const facts=selection.contestId!==undefined&&(!selection.record||selection.virtualStart!==undefined)?await contestFacts(selection.contestId):undefined;
 return json(buildContestReview(state,selection,facts));
});}

const update=z.object({id:contestReviewId,revision:version,expectedVersion:z.number().int().nonnegative(),goal:z.string().trim().max(1500),reflection:z.string().trim().max(1500)}).strict();
export async function PATCH(request:Request){return endpoint(async()=>{
 const account=await owner(request,true),input=update.parse(await body(request)),state=await load(account);
 const selection=contestSelection(state,input.id);
 if(!selection)throw new HttpError(404,'This contest is unavailable in your saved history.');
 const result=saveContestReview(state,selection,input);
 if(result==='conflict')throw new HttpError(409,'This contest review changed. Refresh and compare before saving.');
 if(result==='limit')throw new HttpError(422,'You have reached the saved contest review limit.');
 const current=result==='saved'?await save(account,state,state.revision,'Update contest reflection'):state;
 return json(publicState(current));
});}
