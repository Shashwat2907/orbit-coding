import {endpoint,owner,json,body} from '@/lib/server/http';
import {fetchProblemMetadata} from '@/lib/server/problem-metadata';
import {platformProblem} from '@/lib/domain/problem-metadata';
import {z} from 'zod';
export async function POST(r:Request){return endpoint(async()=>{await owner(r,true);const b=z.object({url:z.string().url().max(1000)}).strict().parse(await body(r));const link=platformProblem(b.url);try{return json({url:link.url,metadata:await fetchProblemMetadata(link.url)});}catch{return json({url:link.url,metadata:null,error:'Platform details could not be fetched. You can still add this problem and supply your own topics.'});}});}
