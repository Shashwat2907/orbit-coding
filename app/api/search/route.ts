import {endpoint,owner,json} from '@/lib/server/http';
import {load} from '@/lib/server/store';
import {search} from '@/lib/domain/search';
export async function GET(r:Request){return endpoint(async()=>{const q=new URL(r.url).searchParams.get('q')||'';return json(search(await load(await owner(r)),q.slice(0,200)));});}
