// Provider metadata and error bodies stay on the server. Only bounded PCM audio
// leaves this parser; a normal provider completion is required before turn end.
export async function readSpeechStream(response:Response,model:string,onAudio:(data:string)=>void){
 if(!response.body)throw new Error('Natural voice returned no audio stream.');
 const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',total=0,audioBytes=0,finished=false;
 function event(raw:string){
  const data=raw.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');if(!data)return;
  let value;try{value=JSON.parse(data);}catch{throw new Error('Natural voice returned an incomplete recording.');}
  if(!value||value.error||value.event_type==='error')throw new Error('Natural voice could not finish this recording.');
  const interaction=model.startsWith('gemini-3.8-');
  const candidate=interaction?undefined:value.candidates?.find((c:{index?:number})=>c.index===undefined||c.index===0);
  if(candidate?.finishReason&&candidate.finishReason!=='STOP'||value.promptFeedback?.blockReason)throw new Error('Natural voice stopped before completion.');
  const parts=interaction?(value.event_type==='step.delta'&&value.delta?.type==='audio'?[value.delta]:[]):candidate?.content?.parts?.filter((p:{thought?:boolean;inlineData?:unknown})=>!p.thought&&p.inlineData).map((p:{inlineData:unknown})=>p.inlineData)||[];
  for(const part of parts){
   if(finished)throw new Error('Natural voice returned an invalid recording.');
   const mime=part.mime_type||part.mimeType||(interaction?'audio/l16;rate=24000':'');
   if(!/^audio\/(?:l16|pcm)(?:;|$)/i.test(mime)||Number(mime.match(/rate=(\d+)/)?.[1]||24000)!==24000||Number(mime.match(/channels=(\d+)/)?.[1]||1)!==1)throw new Error('Unsupported streaming voice format.');
   if(typeof part.data!=='string'||!part.data.length||part.data.length>2000000||part.data.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(part.data))throw new Error('Natural voice returned an invalid audio chunk.');
   const bytes=atob(part.data).length;if(!bytes||bytes%2)throw new Error('Natural voice returned an incomplete audio sample.');audioBytes+=bytes;if(audioBytes>9000000)throw new Error('Natural voice exceeded its recording limit.');onAudio(part.data);
  }
  if(interaction&&value.event_type==='interaction.completed'){
   if(value.interaction?.status!==undefined&&value.interaction.status!=='completed')throw new Error('Natural voice stopped before completion.');finished=true;
  }else if(!interaction&&candidate?.finishReason==='STOP')finished=true;
 }
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>16000000)throw new Error('Natural voice exceeded its recording limit.');buffer=(buffer+decoder.decode(value,{stream:true})).replace(/\r\n/g,'\n');let end;while((end=buffer.indexOf('\n\n'))>=0){event(buffer.slice(0,end));buffer=buffer.slice(end+2);}if(buffer.length>2200000)throw new Error('Natural voice exceeded its chunk limit.');}
  buffer+=decoder.decode();if(buffer.trim())event(buffer);if(!finished||!audioBytes)throw new Error('The voice connection was interrupted. Your answer is saved in text.');
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
