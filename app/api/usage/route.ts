import {endpoint,owner,json} from '@/lib/server/http';
import {databaseTransferStatus} from '@/lib/server/storage-services';
export async function GET(r:Request){
 return endpoint(async()=>{
  const id=await owner(r),detail=new URL(r.url).searchParams.get('detail');
  return json(await databaseTransferStatus(id,detail==='transfer'));
 });
}
