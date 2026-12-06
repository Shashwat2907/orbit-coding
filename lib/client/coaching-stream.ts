import type {ConversationReset} from '../domain/conversation-context';

export class CoachingContextChanged extends Error {
 readonly contextReset?:ConversationReset|null;
 readonly revision?:number;
 constructor(message:string,contextReset?:ConversationReset|null,revision?:number){
  super(message);this.contextReset=contextReset;this.revision=revision;
 }
}
export type CoachingProgress={onText:(text:string)=>void};

// A preview is never a saved message. Only a complete result event acknowledges
// the durable request; a dropped stream must preserve the original retry ID.
export async function readCoachingResponse(response:Response,progress?:CoachingProgress):Promise<Record<string,unknown>>{
 if(!response.ok||!response.headers.get('Content-Type')?.startsWith('application/x-ndjson'))return response.json();
 if(!response.body)throw new Error('The answer was interrupted. Retry the same question to check its saved result.');
 const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',text='',result:Record<string,unknown>|undefined,timer:ReturnType<typeof setTimeout>|undefined;
 const flush=()=>{timer=undefined;if(text)progress?.onText(text);};
 function event(line:string){
  const value=JSON.parse(line) as {type:string;text?:unknown;data?:unknown;error?:unknown;code?:string};
  if(result)throw new Error('Invalid coaching response.');
  if(value.type==='error'){
   const message=typeof value.error==='string'?value.error:'The answer could not be saved.';
   if(value.code==='conversation_context_changed')throw new CoachingContextChanged(message);
   throw new Error(message);
  }
  if(value.type==='delta'){
   if(typeof value.text!=='string'||text.length+value.text.length>32000)throw new Error('Invalid coaching response.');
   text+=value.text;if(!timer)timer=setTimeout(flush,80);
  }else if(value.type==='result'&&value.data&&typeof value.data==='object'&&!Array.isArray(value.data))result=value.data as Record<string,unknown>;
  else throw new Error('Invalid coaching response.');
 }
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});if(buffer.length>32000000)throw new Error('The answer exceeded its response limit.');let end;while((end=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,end);buffer=buffer.slice(end+1);if(line.trim())event(line);}}
  buffer+=decoder.decode();if(buffer.trim())event(buffer);
  if(!result)throw new Error('The answer was interrupted. Retry the same question to check its saved result.');
  return result;
 }finally{if(timer)clearTimeout(timer);await reader.cancel().catch(()=>{});reader.releaseLock();}
}
