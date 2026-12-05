import {endpoint,owner,json,body,version,HttpError} from '@/lib/server/http';
import {load,save,readCode} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {suggestDevelopmentTask,developmentPage,linkDevelopment,linkDevelopmentSchema} from '@/lib/domain/development';
import {z} from 'zod';
const filesSchema=z.array(z.object({filename:z.string().max(2000),status:z.string().max(100),additions:z.number().nonnegative(),deletions:z.number().nonnegative(),patch:z.string().max(12000).optional()}).strict()).max(300);
export async function GET(r:Request){return endpoint(async()=>{
 const account=await owner(r),s=await load(account),p=new URL(r.url).searchParams;
 if(!p.has('id'))return json({...developmentPage(s.development||[],Object.fromEntries(p.entries())),revision:s.revision});
 const id=z.string().min(1).max(2000).parse(p.get('id')),change=s.development?.find(c=>c.id===id);if(!change)throw new HttpError(404,'Development change not found.');
 let files:({patch?:string}&DevelopmentFile)[]=change.files,snapshotWarning='';
 if(change.patchKey)try{files=filesSchema.parse(JSON.parse(await readCode(account,change.patchKey)));}catch{snapshotWarning='The saved file snapshot could not load. Commit metadata is available; retry to view the diff.';}
 return json({change,files,snapshotWarning,suggestions:suggestDevelopmentTask(change,s.tasks)});
});}
type DevelopmentFile={filename:string;status:string;additions:number;deletions:number};
export async function POST(r:Request){return endpoint(async()=>{
 const account=await owner(r,true),b=linkDevelopmentSchema.extend({revision:version}).strict().parse(await body(r)),s=await load(account);
 if(b.revision>s.revision)throw new HttpError(409,'Refresh your workspace before linking evidence.');
 const {revision,...input}=b;void revision;let result;
 try{result=linkDevelopment(s,input);}catch(e){if(e instanceof Error&&e.message.includes('changed on another device'))throw new HttpError(409,e.message);throw e;}
 const state=result.changed?await save(account,s,s.revision,'Review development evidence '+b.changeId):s;
 return json({...publicState(state),linkedChange:result.change});
});}
