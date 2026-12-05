import {endpoint,owner,json,body} from '@/lib/server/http';
import {synthesize,streamSpeech} from '@/lib/server/speech';
export async function POST(r:Request){return endpoint(async()=>{const id=await owner(r,true),value=await body(r);return r.headers.get('Accept')==='application/x-ndjson'?streamSpeech(id,value,r.signal):json(await synthesize(id,value));});}
