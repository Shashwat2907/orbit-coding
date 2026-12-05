import {endpoint,owner} from '@/lib/server/http';
import {captureRequest} from '@/lib/server/capture-request';
export async function POST(r:Request){return endpoint(async()=>captureRequest(r,await owner(r,true)));}
