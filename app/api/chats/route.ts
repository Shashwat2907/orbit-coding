import {dsaCoachingMessages} from '@/lib/domain/dsa-workspace';
import {endpoint,owner,json,HttpError,body,version} from '@/lib/server/http';
import {load,readCode,save} from '@/lib/server/store';
import {chatAttemptEvidence,chatLibrary,conversationPage,orderedMessages} from '@/lib/domain/chat-library';
import {z} from 'zod';
import {publicState} from '@/lib/server/credentials';
import {contestChatId,isContestChat,threadMessages} from '@/lib/domain/coaching-thread';
import {activeContextMessages,conversationReset} from '@/lib/domain/conversation-context';
import {contestSelection} from '@/lib/domain/contest-review';
import {MissingCodeError} from '@/lib/server/code-unavailable';
export async function GET(request:Request){return endpoint(async()=>{
 const id=await owner(request),s=await load(id),params=new URL(request.url).searchParams,key=params.get('thread');
 if(!key){const results=chatLibrary(s.messages,(params.get('q')||'').slice(0,200),s.chatTitles,s.chatContextResets).filter(chat=>params.get('tests')!=='hide'||!chat.isTest),offset=z.coerce.number().int().min(0).max(10000000).parse(params.get('offset')||0);return json({chats:results.slice(offset,offset+50),next:offset+50<results.length?offset+50:null,total:results.length});}
 if(key.length>180)throw new HttpError(400,'Invalid conversation.');
 const all=orderedMessages(threadMessages(s.messages,key,undefined,true));if(!all.length)throw new HttpError(404,'This saved conversation was not found.');
 const reset=conversationReset(s,key);
 const practice=activeContextMessages(dsaCoachingMessages({...s,messages:all}),reset);
 const contextual=practice.filter(m=>m.role==='user'&&m.context);
 const contestId=contestChatId(key),contestTitle=contestId?contestSelection(s,contestId)?.title:undefined;
 const latest=isContestChat(key)?undefined:contextual.at(-1);
 const savedSource=(latest?.excerpt||latest?.attachment)&&latest.context?.problemUrl
  ?contextual.findLast(message=>!message.excerpt&&!message.attachment&&message.context?.problemUrl===latest.context?.problemUrl)
  :latest;
 let code:string|undefined;
 if(savedSource?.context?.codeKey){
  try{code=await readCode(id,savedSource.context.codeKey);}
  catch(error){if(!(error instanceof MissingCodeError))throw error;}
 }
 const page=conversationPage(s.messages,key,params.has('before')?z.string().min(1).max(180).parse(params.get('before')):undefined);
 return json({...page,attemptEvidence:chatAttemptEvidence(page.messages,s.attempts),conversationId:key,revision:s.revision,contextReset:reset?{id:reset.id,at:reset.at}:null,title:contestTitle&&!Object.hasOwn(s.chatTitles||{},key)?contestTitle:chatLibrary(all,'',s.chatTitles)[0].title,taskId:isContestChat(key)?undefined:practice.at(-1)?.taskId,snapshot:latest?.context?{...latest.context,line:savedSource?.context?.line,column:savedSource?.context?.column,code,capturedAt:savedSource?.timestamp??latest.timestamp}:undefined});
 });}

export async function PATCH(request:Request){return endpoint(async()=>{const id=await owner(request,true),input=z.object({revision:version,conversationId:z.string().min(1).max(180),title:z.string().trim().min(1).max(100)}).parse(await body(request)),state=await load(id);if(!threadMessages(state.messages,input.conversationId,undefined,true).length)throw new HttpError(404,'This saved conversation was not found.');state.chatTitles={...state.chatTitles,[input.conversationId]:input.title};await save(id,state,input.revision,'Rename coaching conversation');return json(publicState(state));});}
