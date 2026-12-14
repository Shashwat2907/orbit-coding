import {endpoint,owner} from '@/lib/server/http';
import {speechRequest} from '@/lib/server/speech';
export async function POST(r:Request){return endpoint(async()=>speechRequest(r,await owner(r,true)));}
