import {endpoint,owner,json,HttpError} from '@/lib/server/http';
import {load} from '@/lib/server/store';
import {deriveInsights} from '@/lib/domain/review';
import {search,exactWorkspaceEvidence} from '@/lib/domain/search';
export async function GET(r:Request){
 return endpoint(async()=>{
  const account=await owner(r),params=new URL(r.url).searchParams,s=await load(account);
  const record=params.get('record');
  if(record!==null){
   const entry=record&&record.length<=2000?exactWorkspaceEvidence(s,record):undefined;
   if(!entry)throw new HttpError(404,'This evidence is unavailable in your workspace.');
   return json(entry);
  }
  const query=(params.get('q')||'').slice(0,200);
  return json(query.trim()?search({...s,insights:deriveInsights(s)},query):[]);
 });
}
