import {endpoint,owner,json,HttpError} from '@/lib/server/http';
import {load,readCode} from '@/lib/server/store';
import {developmentPage} from '@/lib/domain/development';
import {developmentTaskIds} from '@/lib/domain/dsa-workspace';
import {z} from 'zod';

const filesSchema=z.array(z.object({filename:z.string().max(2000),status:z.string().max(100),additions:z.number().nonnegative(),deletions:z.number().nonnegative(),patch:z.string().max(12000).optional()}).strict()).max(300);

export async function GET(request:Request){
 return endpoint(async()=>{
  const account=await owner(request),s=await load(account),params=new URL(request.url).searchParams;
  if(params.has('sessions')){
   const archived=developmentTaskIds(s),taskId=params.get('task');
   if(taskId&&!archived.has(taskId))throw new HttpError(404,'This archived task is unavailable in your workspace.');
   const offset=z.coerce.number().int().min(0).max(20000).parse(params.get('offset')||0);
   const rows=s.sessions.filter(row=>archived.has(row.taskId)&&(!taskId||row.taskId===taskId))
    .sort((a,b)=>b.startedAt.localeCompare(a.startedAt)||a.id.localeCompare(b.id));
   return json({items:rows.slice(offset,offset+40),next:offset+40<rows.length?offset+40:null});
  }
  if(!params.has('id')){
   const taskId=params.get('task');
   if(taskId&&!developmentTaskIds(s).has(taskId))throw new HttpError(404,'This archived task is unavailable in your workspace.');
   const changes=(s.development||[]).filter(change=>!taskId||change.taskIds?.includes(taskId)||change.learningLinks?.some(link=>link.taskId===taskId));
   params.delete('task');
   return json({...developmentPage(changes,Object.fromEntries(params.entries())),revision:s.revision});
  }
  const id=z.string().min(1).max(2000).parse(params.get('id')),change=s.development?.find(c=>c.id===id);
  if(!change)throw new HttpError(404,'This recorded commit is unavailable in your workspace.');
  let files:(typeof change.files[number]&{patch?:string})[]=change.files;
  let snapshotWarning='';
  if(change.patchKey){
   try{files=filesSchema.parse(JSON.parse(await readCode(account,change.patchKey)));}
   catch{snapshotWarning='The saved file snapshot could not load. Commit metadata is available.';}
  }
  return json({change,files,snapshotWarning});
 });
}

export async function POST(request:Request){
 return endpoint(async()=>{
  await owner(request,true);
  throw new HttpError(410,'Archived development records are read-only.');
 });
}
