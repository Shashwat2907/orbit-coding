import {endpoint,owner,json} from '@/lib/server/http';
import {isContestChat,threadKey,threadMessages} from '@/lib/domain/coaching-thread';
import {load,readCode} from '@/lib/server/store';
import {coachingRequest} from '@/lib/server/coaching-request';
import {MissingCodeError} from '@/lib/server/code-unavailable';
export async function GET(r:Request){
 return endpoint(async()=>{
  const id=await owner(r),s=await load(id),params=new URL(r.url).searchParams;
  const selected=s.messages.find(m=>m.id===params.get('message'));
  if(!selected)throw new Error('Coaching record not found.');
  const conversationId=selected.conversationId||threadKey({taskId:selected.taskId,context:selected.context});
  const context=threadMessages(s.messages,conversationId,undefined,true).slice(-16);
  if(params.get('snapshot')==='omit'||isContestChat(conversationId))return json({selected,context,conversationId});
  const latest=context.filter(m=>m.role==='user'&&m.context?.problemUrl).at(-1)||selected;
  const snapshot=latest.context;
  let code:string|undefined;
  if(snapshot?.codeKey){
   try{code=await readCode(id,snapshot.codeKey);}
   catch(error){if(!(error instanceof MissingCodeError))throw error;}
  }
  return json({selected,context,conversationId,snapshot:snapshot?{...snapshot,code}:undefined});
 });
}
export async function POST(r:Request){return endpoint(async()=>coachingRequest(r,await owner(r,true)));}
