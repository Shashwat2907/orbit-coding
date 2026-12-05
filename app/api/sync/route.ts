import {endpoint,owner,json} from '@/lib/server/http';
import {synchronize} from '@/lib/server/synchronization';
export async function POST(r:Request){return endpoint(async()=>json(await synchronize(await owner(r,true),{signal:r.signal,skipIdle:true,source:'browser'})));}
