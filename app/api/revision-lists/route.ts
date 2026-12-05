import {z} from 'zod';
import {endpoint,owner,json,body,version,HttpError} from '@/lib/server/http';
import {load,save} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {changeRevisionList,RevisionListError} from '@/lib/domain/revision-lists';
const id=z.string().min(1).max(240),note=z.string().max(1000),name=z.string().trim().min(1).max(80),base={revision:version,id,expectedVersion:version};
const listInput=z.discriminatedUnion('action',[
 z.object({action:z.literal('create'),revision:version,name,description:note.optional(),problemId:id.optional()}).strict(),
 z.object({...base,action:z.literal('rename'),name,description:note}).strict(),
 z.object({...base,action:z.literal('archive')}).strict(),z.object({...base,action:z.literal('restore')}).strict(),
 z.object({...base,action:z.literal('add'),problemId:id,note:note.optional(),position:z.number().int().min(0).max(199).optional()}).strict(),
 z.object({...base,action:z.literal('remove'),itemId:id}).strict(),
 z.object({...base,action:z.literal('note'),itemId:id,note}).strict(),
 z.object({...base,action:z.literal('move'),itemId:id,direction:z.enum(['up','down'])}).strict(),
]);
export async function POST(r:Request){return endpoint(async()=>{
 const account=await owner(r,true),input=listInput.parse(await body(r)),state=await load(account);
 // A background sync may advance the workspace revision without touching lists.
 // Guard the selected list version, then commit against the freshly loaded root.
 try{const result=changeRevisionList(state,input);const committed=result.changed?await save(account,state,state.revision,'Revision list '+input.action):state;return json({...publicState(committed),revisionListId:result.list.id});}
 catch(e){if(e instanceof RevisionListError)throw new HttpError(e.status,e.message);throw e;}
});}
