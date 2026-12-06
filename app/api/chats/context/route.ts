import {contextChangedMessage,replyActiveMessage,resetConversationSchema} from '@/lib/domain/conversation-context';
import {body,endpoint,HttpError,json,owner} from '@/lib/server/http';
import {workspaceRepository} from '@/lib/server/storage-services';

export async function POST(request:Request){return endpoint(async()=>{
 const id=await owner(request,true),input=resetConversationSchema.parse(await body(request));
 const result=await workspaceRepository().resetConversationContext(id,input);
 if(result.status==='missing')throw new HttpError(404,'This saved conversation was not found.');
 if(result.status==='busy')throw new HttpError(409,'Your workspace is busy. Try again to start fresh.');
 const {revision,contextReset:stored}=result;
 const contextReset=stored?{id:stored.id,at:stored.at}:null;
 if(result.status==='changed')return json({revision,contextReset,code:'conversation_context_changed',error:contextChangedMessage},409);
 if(result.status==='active')return json({revision,contextReset,code:'conversation_reply_active',error:replyActiveMessage},409);
 return json({revision,contextReset});
});}
