import {endpoint,owner,json,body} from '@/lib/server/http';
import {synchronize} from '@/lib/server/synchronization';
import {transcribe} from '@/lib/server/voice';
import {synthesize,streamSpeech} from '@/lib/server/speech';
import {load} from '@/lib/server/store';
import {captureRequest} from '@/lib/server/capture-request';
import {POST as profile} from '@/app/api/capture/profile/route';
import {POST as editor} from '@/app/api/editor/route';
import {coachingRequest} from '@/lib/server/coaching-request';
import {conversationPage} from '@/lib/domain/chat-library';
import {corsDeviceResponse} from '@/lib/server/device-access';
import {withAcknowledgementTransfer} from '@/lib/server/transfer-context';
type DeviceReply={error?:string;acknowledged?:string[];duplicate?:boolean};
export async function OPTIONS(r:Request){return corsDeviceResponse(r,new Response(null,{status:204}));}
export async function POST(r:Request,{params}:{params:Promise<{operation:string}>}){
 const response=await endpoint(async()=>{
  const {operation}=await params;
  const deliver=async()=>{const id=await owner(r,true);
  if(operation==='capture')return captureRequest(r,id,true);
  if(operation==='sync')return json({ok:true,...await synchronize(id,{signal:r.signal,skipIdle:true,source:'device'})});
  if(operation==='voice')return json(await transcribe(id,await body(r)));
  if(operation==='speech'){const value=await body(r);return r.headers.get('Accept')==='application/x-ndjson'?streamSpeech(id,value,r.signal):json(await synthesize(id,value));}
  if(operation==='thread'){const b=await body(r);if(typeof b.conversationId!=='string'||b.conversationId.length>180||b.before!==undefined&&typeof b.before!=='string')throw new Error('Invalid conversation.');const s=await load(id),page=conversationPage(s.messages,b.conversationId,b.before);return json({ok:true,...page,messages:page.messages.map(m=>({id:m.id,role:m.role,text:m.text,intent:m.intent,timestamp:m.timestamp,pending:m.pending}))});}
  if(operation==='context'){const s=await load(id);return json({ok:true,ownerId:id,leetcodeHandle:s.identity?.handles.leetcode,theme:s.settings.theme});}
  if(operation==='coaching')return coachingRequest(r,id,true);
  const handler=operation==='profile'?profile:operation==='editor'?editor:null;if(!handler)throw new Error('Unsupported device operation.');const result=await handler(r),data:DeviceReply=await result.json();return result.ok?json({ok:true,acknowledged:data.acknowledged,duplicate:data.duplicate}):json(data,result.status);
  };
  return operation==='capture'||operation==='editor'?withAcknowledgementTransfer(deliver):deliver();
 });return corsDeviceResponse(r,response);
}
