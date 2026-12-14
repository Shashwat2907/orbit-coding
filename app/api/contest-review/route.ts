import {z} from 'zod';
import {contestReviewId,contestSelection,buildContestReview,saveContestReview} from '@/lib/domain/contest-review';
import {endpoint,owner,json,body,version,HttpError} from '@/lib/server/http';
import {load,save} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {contestReviewFacts} from '@/lib/server/contest-review';

export async function GET(request:Request){return endpoint(async()=>{
 const account=await owner(request),id=contestReviewId.parse(new URL(request.url).searchParams.get('id')),state=await load(account);
 const selection=contestSelection(state,id);
 if(!selection)throw new HttpError(404,'This contest is unavailable in your saved history.');
 const facts=await contestReviewFacts(selection);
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
