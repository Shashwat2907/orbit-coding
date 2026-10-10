import {endpoint,owner,json} from '@/lib/server/http';
import {load} from '@/lib/server/store';
export async function GET(r:Request){return endpoint(async()=>{const user=await owner(r);const s=await load(user);return json({ownerId:user,leetcodeHandle:s.identity?.handles.leetcode});});}
