import {endpoint,owner} from '@/lib/server/http';
import {voiceRequest} from '@/lib/server/voice';
export async function POST(r:Request){return endpoint(async()=>voiceRequest(r,await owner(r,true)));}
