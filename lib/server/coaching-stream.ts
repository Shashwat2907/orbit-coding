// Gemini SSE is parsed on the server. Only candidate text reaches the client;
// reasoning, signatures, provider metadata and error bodies never do.
export async function readCoachingStream(response:Response,onText:(text:string)=>void){
 if(!response.body)throw new Error('Coaching response did not start. Your question remains saved.');
 const reader=response.body.getReader(),decoder=new TextDecoder();
 let buffer='',text='',finished=false,bytes=0;
 function event(raw:string){
  const data=raw.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
  if(!data)return;
  let parsed:unknown;try{parsed=JSON.parse(data);}catch{throw new Error('The provider returned an incomplete answer. Your question remains saved.');}
  const value=parsed as {error?:unknown;promptFeedback?:{blockReason?:string};candidates?:{index?:number;finishReason?:string;content?:{parts?:{text?:string;thought?:boolean}[]}}[]};
  if(value.error||value.promptFeedback?.blockReason)throw new Error('The provider could not complete this answer. Your question remains saved.');
  const candidate=value.candidates?.find(c=>c.index===undefined||c.index===0);
  if(!candidate)return;
  if(candidate.finishReason&&candidate.finishReason!=='STOP')throw new Error('The answer stopped before completion. Your question remains saved.');
  const delta=candidate.content?.parts?.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('')||'';
  if(delta){if(finished)throw new Error('Invalid coaching response.');text+=delta;if(text.length>32000)throw new Error('The answer exceeded its response limit.');onText(delta);}
  if(candidate.finishReason==='STOP')finished=true;
 }
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>2000000)throw new Error('The answer exceeded its response limit.');buffer+=decoder.decode(value,{stream:true}).replace(/\r\n/g,'\n');
   // Normalize again after joining chunks: CR and LF can arrive separately.
   buffer=buffer.replace(/\r\n/g,'\n');let end;while((end=buffer.indexOf('\n\n'))>=0){event(buffer.slice(0,end));buffer=buffer.slice(end+2);}
  }
  buffer+=decoder.decode();if(buffer.trim())event(buffer);
  if(!finished||!text.trim())throw new Error('The answer was interrupted. Your question remains saved.');
  return text;
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
