import {endpoint,owner,json,body,HttpError} from '@/lib/server/http';
import {load,save} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {applyPracticeImport,practiceImportInput,undoPracticeImport} from '@/lib/domain/practice-import';
import {RevisionListError} from '@/lib/domain/revision-lists';

export async function POST(request:Request){
 return endpoint(async()=>{
  const account=await owner(request,true),input=practiceImportInput.parse(await body(request)),state=await load(account);
  try{
   const changed=input.action==='apply'?applyPracticeImport(state,input).changed:undoPracticeImport(state,input.id,input.expectedVersion);
   const committed=changed?await save(account,state,state.revision,input.action==='apply'?'Import practice list':'Undo practice list import'):state;
   return json(publicState(committed));
  }catch(error){
   if(error instanceof RevisionListError)throw new HttpError(error.status,error.message);
   throw error;
  }
 });
}
