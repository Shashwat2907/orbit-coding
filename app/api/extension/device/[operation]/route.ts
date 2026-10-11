import {endpoint,owner,json,body} from '@/lib/server/http';
import {synchronize} from '@/lib/server/synchronization';
import {transcribe} from '@/lib/server/voice';
import {synthesize} from '@/lib/server/speech';
import {load} from '@/lib/server/store';
import {POST as capture} from '@/app/api/capture/route';
import {POST as profile} from '@/app/api/capture/profile/route';
import {POST as editor} from '@/app/api/editor/route';
import {POST as coach} from '@/app/api/coach/route';
import {conversationPage} from '@/lib/domain/chat-library';
import {deviceOrigin} from '@/lib/server/device-access';
function cors(r:Request,response:Response){const origin=deviceOrigin(r);if(origin&&/^chrome-extension:\/\/[a-p]{32}$/.test(origin)){response.headers.set('Access-Control-Allow-Origin',origin);response.headers.set('Vary','Origin');response.headers.set('Access-Control-Allow-Headers','Authorization,Content-Type,X-Orbit-Owner');response.headers.set('Access-Control-Allow-Methods','POST,OPTIONS');}return response;}
export async function OPTIONS(r:Request){return cors(r,new Response(null,{status:204}));}
export async function POST(r:Request,{params}:{params:Promise<{operation:string}>}){
 const response=await endpoint(async()=>{const id=await owner(r,true),{operation}=await params;
  if(operation==='sync')return json({ok:true,...await synchronize(id)});
  if(operation==='voice')return json(await transcribe(id,await body(r)));
  if(operation==='speech')return json(await synthesize(id,await body(r)));
  if(operation==='thread'){const b=await body(r);if(typeof b.conversationId!=='string'||b.conversationId.length>180||b.before!==undefined&&typeof b.before!=='string')throw new Error('Invalid conversation.');const s=await load(id),page=conversationPage(s.messages,b.conversationId,b.before);return json({ok:true,...page,messages:page.messages.map(m=>({id:m.id,role:m.role,text:m.text,intent:m.intent,timestamp:m.timestamp,pending:m.pending}))});}
  if(operation==='context'){const s=await load(id);return json({ok:true,ownerId:id,leetcodeHandle:s.identity?.handles.leetcode,theme:s.settings.theme});}
  if(operation==='coaching'){const result=await coach(r),data:any=await result.json();if(!result.ok)return json(data,result.status);const latest=data.messages?.find((m:any)=>m.id===data.coachingResult?.replyId);return json({ok:true,text:latest?.text,messageId:data.coachingResult?.messageId,replyId:data.coachingResult?.replyId,pendingReason:data.coachingResult?.pendingReason,conversationId:latest?.conversationId});}
  const handler=operation==='capture'?capture:operation==='profile'?profile:operation==='editor'?editor:null;if(!handler)throw new Error('Unsupported device operation.');const result=await handler(r),data:any=await result.json();return result.ok?json({ok:true,acknowledged:data.acknowledged,duplicate:data.duplicate}):json(data,result.status);
 });return cors(r,response);
}
