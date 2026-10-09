import {endpoint,owner,json,body,version} from '@/lib/server/http';
import {load,save} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {z} from 'zod';
export async function PATCH(r:Request){return endpoint(async()=>{const id=await owner(r,true),b=z.object({revision:version,id:z.string(),correction:z.string().max(4000)}).parse(await body(r)),s=await load(id),i=s.insights.find(i=>i.id===b.id);if(!i)throw new Error('Finding not found.');i.correction=b.correction;i.uncertainty='User correction supplied; interpret this finding with the corrected context.';return json(publicState(await save(id,s,b.revision,'Correct insight')));});}
