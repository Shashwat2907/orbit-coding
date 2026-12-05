import {endpoint,owner,json,body,HttpError} from '@/lib/server/http';
import {load,save} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {changePracticeReview,practiceEditSchema} from '@/lib/domain/practice-schedule';
import {RevisionListError} from '@/lib/domain/revision-lists';

export async function POST(request:Request){
 return endpoint(async()=>{
  const account=await owner(request,true),edit=practiceEditSchema.parse(await body(request)),state=await load(account);
  try{
   const changed=changePracticeReview(state,edit,new Date());
   return json(publicState(changed?await save(account,state,state.revision,'Practice review '+edit.action):state));
  }catch(error){
   if(error instanceof RevisionListError)throw new HttpError(error.status,error.message);
   throw error;
  }
 });
}
