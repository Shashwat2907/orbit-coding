import {endpoint,owner,json} from '@/lib/server/http';
import {threadKey,threadMessages} from '@/lib/domain/coaching-thread';
import {load,readCode} from '@/lib/server/store';
import {coachingRequest} from '@/lib/server/coaching-request';
export async function GET(r:Request){return endpoint(async()=>{const id=await owner(r),s=await load(id),messageId=new URL(r.url).searchParams.get('message'),position=s.messages.findIndex(m=>m.id===messageId);if(position<0)throw new Error('Coaching record not found.');const selected=s.messages[position],context=threadMessages(s.messages,selected.conversationId||threadKey({taskId:selected.taskId}),undefined,true).slice(-16),latest=context.filter(m=>m.role==='user'&&m.context?.problemUrl).at(-1)||selected;return json({selected,context,snapshot:latest.context?{...latest.context,code:latest.context.codeKey?await readCode(id,latest.context.codeKey):undefined}:undefined});});}
export async function POST(r:Request){return endpoint(async()=>coachingRequest(r,await owner(r,true)));}
