import {endpoint,owner,json,body} from '@/lib/server/http';
import {transcribe} from '@/lib/server/voice';
export async function POST(r:Request){return endpoint(async()=>json(await transcribe(await owner(r,true),await body(r))));}
