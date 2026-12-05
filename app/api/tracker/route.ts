import {addTrackedProblem,updatePersonalTopics,platformProblem} from '@/lib/domain/problem-metadata';
import {fetchProblemMetadata,refreshMetadata} from '@/lib/server/problem-metadata';
import {endpoint,owner,json,body,version,HttpError} from '@/lib/server/http';
import {load,save,readCode} from '@/lib/server/store';
import {readTracker,readAttempt} from '@/lib/server/learning-reads';
import {publicState} from '@/lib/server/credentials';
import {z} from 'zod';
import {editorialEdit,saveEditorial} from '@/lib/domain/editorial';
import {learningAttempt} from '@/lib/domain/learning-evidence';
import {enrichCompanies} from '@/lib/domain/company-tags';
import {problemIdentity} from '@/lib/domain/problem-history';
import {trackerPage} from '@/lib/domain/tracker-query';
import {practiceKind} from '@/lib/domain/learning-queue';
import {attemptTarget} from '@/lib/domain/attempt-target';
import {updatePersonalDifficulty} from '@/lib/domain/personal-difficulty';
export async function GET(r:Request){return endpoint(async()=>{
 const id=await owner(r),q=new URL(r.url).searchParams;
 if(q.has('attempt')){const data=await readAttempt(id,q.get('attempt')!);if(!data)throw new HttpError(404,'Attempt not found.');const target=attemptTarget(data.original,data.peers),a=target.attempt;enrichCompanies(data.problems);const problem=data.problems.find(p=>problemIdentity(p.url)===problemIdentity(a.problemUrl));return json({attempt:a,associationWarning:target.associationWarning,problem:problem||null,code:problem?undefined:await readCode(id,a.codeKey)});}
 const filter=z.object({kind:z.enum(['problems','attempts']).default('problems'),query:z.string().max(300).default(''),platform:z.enum(['all','leetcode','codeforces','manual']).default('all'),status:z.enum(['all','solved','unsolved','revision','source']).default('all'),difficulty:z.string().max(40).default(''),company:z.string().max(200).default(''),topic:z.string().max(60).default(''),sort:z.enum(['recent','solved','title']).default('recent'),offset:z.coerce.number().int().min(0).default(0),limit:z.coerce.number().int().min(1).max(100).default(40)}).parse(Object.fromEntries(q));
 const readStarted=performance.now(),{problems,attempts,tasks}=await readTracker(id);
 const readMs=performance.now()-readStarted,listStarted=performance.now();
 for(const a of attempts)a.practice=practiceKind(a,attempts,tasks);
 for(const p of problems)if(tasks.some(t=>t.scope!=='Optional'&&/revision/i.test(t.type)&&!['done','independent','assisted'].includes(t.status)&&t.resource.replace(/\/$/,'')===p.url.replace(/\/$/,'')))p.revision='Yes';
 const linkedAttempts=filter.kind==='problems'?attempts.filter(a=>!attemptTarget(a,attempts).associationWarning):attempts;
 const response=json(trackerPage(problems,linkedAttempts,filter));
 response.headers.set('Server-Timing',`read;dur=${readMs.toFixed(1)}, list;dur=${(performance.now()-listStarted).toFixed(1)}`);
 return response;
 });}
export async function PATCH(r:Request){return endpoint(async()=>{const id=await owner(r,true),b=z.object({revision:version,id:z.string(),editorial:editorialEdit.optional(),personalTopics:z.array(z.string().trim().min(1).max(60)).max(30).optional(),expectedTopics:z.array(z.string().max(60)).max(30).optional(),personalDifficulty:z.string().trim().min(1).max(40).optional(),expectedDifficulty:z.string().max(40).optional(),notes:z.string().max(10000).optional(),expectedNotes:z.string().max(10000).optional(),assistance:z.enum(['Yes','No','Partial','Unknown','Independent','Assisted']).optional(),pattern:z.string().max(4000).optional(),revisionNeeded:z.enum(['Yes','No']).optional(),grades:z.array(z.number().int().min(0).max(1).nullable()).length(4).optional(),actual:z.number().min(0).max(600).optional()}).parse(await body(r)),s=await load(id),p=s.problems.find(p=>p.id===b.id),c=s.checks.find(c=>c.id===b.id);if(p){if(b.personalTopics!==undefined){if(!b.expectedTopics)throw new HttpError(400,'Provide current personal topics before changing them.');try{updatePersonalTopics(p,b.personalTopics,b.expectedTopics);}catch(e){throw new HttpError(409,e instanceof Error?e.message:'Topics changed.');}}if(b.editorial){const a=s.attempts.find(a=>a.id===b.editorial!.attemptId&&learningAttempt(a)&&problemIdentity(a.problemUrl)===problemIdentity(p.url));if(!a)throw new HttpError(404,'This submission does not belong to this problem.');try{saveEditorial(p,b.editorial);}catch(e){throw new HttpError(409,e instanceof Error?e.message:'Editorial changed.');}}if(b.personalDifficulty!==undefined){if(b.expectedDifficulty===undefined)throw new HttpError(400,'Provide the current difficulty before changing it.');try{updatePersonalDifficulty(p,b.personalDifficulty,b.expectedDifficulty);}catch(e){throw new HttpError(409,e instanceof Error?e.message:'Difficulty changed.');}}if(b.notes!==undefined&&b.expectedNotes===undefined)throw new HttpError(400,'Provide the saved note before changing it.');if(b.notes!==undefined&&b.expectedNotes!==p.notes)throw new HttpError(409,'Notes changed on another device. Your draft was not overwritten.');if(b.notes!==undefined)p.notes=b.notes;if(b.assistance)p.assistance=b.assistance;if(b.pattern!==undefined)p.pattern=b.pattern;if(b.revisionNeeded)p.revision=b.revisionNeeded;}else if(c){if(b.grades)c.grades=b.grades;if(b.actual!==undefined)c.actual=b.actual;}else throw new Error('Record not found.');return json(publicState(await save(id,s,b.revision,'Correct learning record '+b.id)));});}

const createInput=z.object({action:z.literal('create'),revision:version,url:z.string().url().max(1000),title:z.string().trim().max(300).optional(),notes:z.string().max(10000).optional(),personalTopics:z.array(z.string().trim().min(1).max(60)).max(30).optional()}).strict();
const refreshInput=z.object({action:z.literal('refresh_metadata'),revision:version,ids:z.array(z.string().min(1).max(240)).min(1).max(5)}).strict();
export async function POST(r:Request){return endpoint(async()=>{
 const id=await owner(r,true),input=z.discriminatedUnion('action',[createInput,refreshInput]).parse(await body(r));
 if(input.action==='create'){
  // This operation only appends a missing canonical item. Load after the public
  // metadata request so its delay cannot overwrite newer notes or other work.
  const link=platformProblem(input.url);
  let metadata=null;try{metadata=await fetchProblemMetadata(link.url);}catch{/* Manual tracking works without platform metadata. */}
  const s=await load(id),result=addTrackedProblem(s,{...input,url:link.url},metadata);
  if(!result.created)return json({...publicState(s),trackedProblemId:result.problem.id,alreadyTracked:true});
  const committed=await save(id,s,s.revision,'Add tracked problem');return json({...publicState(committed),trackedProblemId:result.problem.id,alreadyTracked:false});
 }
 const s=await load(id);if(s.revision!==input.revision)throw new HttpError(409,'Your record changed. Refresh before requesting topics again.');
 const selected=input.ids.map(key=>s.problems.find(p=>p.id===key));if(selected.some(p=>!p))throw new HttpError(404,'A selected problem was not found in your workspace.');
 const problems=[...new Set(selected)].filter((p):p is NonNullable<typeof p>=>Boolean(p));
 for(const p of problems)if(p.platformMetadata)p.platformMetadata.nextAt=new Date(0).toISOString();
 const result=await refreshMetadata(problems,{limit:5});
 return json({...publicState(await save(id,s,input.revision,'Refresh problem topics')),metadataUpdated:result.updated});
});}
