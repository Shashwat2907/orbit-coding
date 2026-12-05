import {endpoint,owner,json,body,HttpError} from '@/lib/server/http';
import {load,save} from '@/lib/server/store';
import {applyLeetcodeProfile,leetcodeSolves,leetcodeRanking,leetcodeHistory} from '@/lib/domain/leetcode-profile';
import {providerProfile} from '@/lib/domain/profile';
import {z} from 'zod';
const schema=z.object({handle:z.string().max(100),solves:leetcodeSolves,ranking:leetcodeRanking,history:leetcodeHistory,calendar:z.string().max(100000)});
export async function POST(r:Request){return endpoint(async()=>{
 const id=await owner(r,true);
 if(r.headers.get('X-Orbit-Owner')!==id)throw new HttpError(409,'Pair this extension with your signed-in workspace.');
 const input=schema.parse(await body(r)),s=await load(id);
 if(input.handle.toLowerCase()!==s.identity?.handles.leetcode?.toLowerCase())throw new HttpError(409,'The LeetCode account differs from this workspace.');
 const c=s.connections.find(c=>c.id==='leetcode')!,revision=s.revision,at=new Date().toISOString();
 applyLeetcodeProfile(c,input,{source:'browser',at});
 c.data={...providerProfile(c),browserObservedAt:at};c.lastSync=at;c.status='partial';
 c.message='Signed-in profile imported. Unranked entries remain distinct; attempt/code coverage is shown separately and replay starts when enabled.';
 await save(id,s,revision,'Import signed-in LeetCode profile');return json({ok:true});
});}
