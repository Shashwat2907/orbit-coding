import {endpoint,owner,json,body} from '@/lib/server/http';
import {synthesize} from '@/lib/server/speech';
export async function POST(r:Request){return endpoint(async()=>json(await synthesize(await owner(r,true),await body(r))));}
