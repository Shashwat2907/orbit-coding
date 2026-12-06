import {z} from 'zod';
import {endpoint,owner,json,body,version,HttpError} from '@/lib/server/http';
import {load,save} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {learningUnitAction,updateLearningUnit,newResourceSchema,addSavedResource} from '@/lib/domain/resource-learning';
export async function GET(r:Request){return endpoint(async()=>{
 const account=await owner(r),id=z.string().min(1).max(240).parse(new URL(r.url).searchParams.get('id')),s=await load(account),task=s.tasks.find(t=>t.id===id);
 if(!task)throw new HttpError(404,'Resource task not found.');return json({id,revision:s.revision,resource:task.resource,learningUnit:task.learningUnit||null});
});}
export async function PATCH(r:Request){return endpoint(async()=>{
 const account=await owner(r,true),b=z.object({id:z.string().min(1).max(240),revision:version,expectedVersion:z.number().int().positive().nullable(),expectedResource:z.string().max(2000),change:learningUnitAction}).strict().parse(await body(r)),s=await load(account),task=s.tasks.find(t=>t.id===b.id);
 if(!task)throw new HttpError(404,'Resource task not found.');if(task.track==='web')throw new HttpError(410,'Archived development resources are read-only.');if(b.revision>s.revision||task.resource!==b.expectedResource)throw new HttpError(409,'This task resource changed. Refresh before saving your learning unit.');

 try{updateLearningUnit(task,b.change,b.expectedVersion);}catch(e){if(e instanceof Error&&e.message.includes('changed on another device'))throw new HttpError(409,e.message);throw e;}

 return json(publicState(await save(account,s,s.revision,'Update resource learning '+task.id)));
});}

export async function POST(r:Request){return endpoint(async()=>{
 const account=await owner(r,true),b=newResourceSchema.extend({revision:version}).strict().parse(await body(r)),s=await load(account);
 if(b.track!=='dsa')throw new HttpError(410,'Archived development resources are read-only.');
 if(b.revision>s.revision)throw new HttpError(409,'Refresh your workspace before adding a resource.');
 const {revision,...input}=b;void revision;
 const result=addSavedResource(s,input);
 const state=result.alreadySaved?s:await save(account,s,s.revision,'Save learning resource '+result.resourceId);
 return json({...publicState(state),...result});
});}
