import {endpoint,owner,json,body,HttpError} from '@/lib/server/http';
import {load,save} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {capture} from '@/lib/server/capture';
import {z} from 'zod';
const schema=z.object({provider:z.enum(['leetcode','codeforces','manual']),providerId:z.string().min(1).max(200),problemUrl:z.string().url().max(1000),title:z.string().min(1).max(300),verdict:z.string().min(1).max(100),timestamp:z.string().datetime(),language:z.string().max(100),editorEpisodeId:z.string().uuid().optional(),statement:z.string().max(12000).optional(),code:z.string().max(100000).optional(),runtime:z.string().max(100).optional(),memory:z.string().max(100).optional()}).strict();
export async function POST(r:Request){return endpoint(async()=>{const id=await owner(r,true);const expected=r.headers.get('X-Orbit-Owner');if(expected&&expected!==id)throw new HttpError(409,'The extension is paired with a different workspace.');const raw=await body(r),input=schema.parse(Object.fromEntries(Object.entries(raw).filter(([key])=>key!=='revision'))),s=await load(id),revision=s.revision;if(!await capture(s,id,input))return json({duplicate:true});return json(publicState(await save(id,s,revision,'Import '+input.provider+' attempt')));});}
