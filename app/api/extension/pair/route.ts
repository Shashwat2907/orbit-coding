import {endpoint,owner,json,body} from '@/lib/server/http';
import {pairDevice} from '@/lib/server/device-access';
import {load,save} from '@/lib/server/store';
import {z} from 'zod';
export async function POST(r:Request){return endpoint(async()=>{const id=await owner(r,true),b=z.object({extensionId:z.string().regex(/^[a-p]{32}$/)}).parse(await body(r)),access=await pairDevice(id,r,b.extensionId),s=await load(id);return json({ok:true,ownerId:id,leetcodeHandle:s.identity?.handles.leetcode,theme:s.settings.theme,...access});});}
export async function DELETE(r:Request){return endpoint(async()=>{const id=await owner(r,true),s=await load(id),revision=s.revision;const deviceId=new URL(r.url).searchParams.get('deviceId');if(deviceId&&!z.string().uuid().safeParse(deviceId).success)throw new Error('Invalid device.');s._extensionDevices=deviceId?(s._extensionDevices||[]).filter(d=>d.id!==deviceId):[];await save(id,s,revision,'Revoke extension devices');return json({ok:true});});}
