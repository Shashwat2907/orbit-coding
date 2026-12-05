import {deriveInsights} from '@/lib/domain/review';
import {endpoint,owner,json,body,version,HttpError} from '@/lib/server/http';
import {load,save,Conflict} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {updateReviewFeedback,ReviewFeedbackError} from '@/lib/domain/review-feedback';
import {z} from 'zod';
const input=z.object({revision:version,id:z.string().min(1).max(240),correction:z.string().max(4000).optional(),rating:z.enum(['useful','not_useful']).nullable().optional(),dismissed:z.boolean().optional(),expectedFeedbackVersion:z.number().int().nonnegative().optional(),sourceVersion:z.string().min(1).max(200).optional()}).strict().refine(b=>b.expectedFeedbackVersion===undefined||Boolean(b.sourceVersion),{message:'Provide the current finding version.'}).refine(b=>b.correction!==undefined||b.rating!==undefined||b.dismissed!==undefined,{message:'Choose feedback to save.'});
export async function PATCH(r:Request){return endpoint(async()=>{
 const account=await owner(r,true),b=input.parse(await body(r)),s=await load(account);
 if(b.expectedFeedbackVersion===undefined&&b.revision!==s.revision)throw new Conflict('This finding changed. Refresh before saving feedback.');
 s.insights=deriveInsights(s);
 try{updateReviewFeedback(s,b);return json(publicState(await save(account,s,s.revision,'Review feedback')));}catch(e){if(e instanceof ReviewFeedbackError)throw new HttpError(e.status,e.message);throw e;}
});}
