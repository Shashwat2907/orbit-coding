// Only models documented with a Gemini Developer API free tier are eligible.
// Availability is checked against the connected account; no paid-tier upgrade.
export const speechModels=['gemini-3.8-flash-lite-tts','gemini-3.8-flash-tts','gemini-3.1-flash-tts-preview','gemini-2.5-flash-preview-tts'];
export function chooseSpeechModel(models){
 const available=new Set(models.map(m=>m.name?.replace(/^models\//,'')));
 const model=speechModels.find(m=>available.has(m));
 if(!model)throw new Error('Natural voice is unavailable for this Gemini connection.');
 return model;
}
export const delivery='A warm, attentive coding mentor speaking directly to one person. Conversational, relaxed and clear, with connected phrases, gentle emphasis on the key idea, and short natural pauses between thoughts. Normal conversational pace. No announcer delivery, exaggerated acting, or word-by-word enunciation.';
export function speechCanStream(model){return speechModels.includes(model)&&!model.startsWith('gemini-2.5-');}
export function speechRequest(model,text,{stream=false}={}){
 if(!speechModels.includes(model))throw new Error('Unsupported natural voice model.');
 if(stream&&!speechCanStream(model))throw new Error('This speech model does not support streaming.');
 if(model.startsWith('gemini-3.8-'))return {url:'https://generativelanguage.googleapis.com/v1beta/interactions',body:{model,input:[{type:'user_input',content:[{type:'text',text,annotations:[{type:'speech_metadata',style:delivery}]}]}],response_format:{type:'audio',mime_type:stream?'audio/l16':'audio/wav',sample_rate:24000},...(stream?{stream:true}:{}),generation_config:{speech_config:[{voice:'Sulafat'}]}}};
 return {url:'https://generativelanguage.googleapis.com/v1beta/models/'+model+(stream?':streamGenerateContent?alt=sse':':generateContent'),body:{contents:[{role:'user',parts:[{text:delivery+'\nRead only the following transcript verbatim; do not answer it or add commentary.\n\n'+text}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:'Sulafat'}}}}}};
}
export function speechAudio(result){
 const pieces=result.steps?.filter(s=>s.type==='model_output').flatMap(s=>s.content||[]).filter(p=>p.type==='audio')||[];
 const part=pieces.at(-1)||result.candidates?.[0]?.content?.parts?.find(p=>p.inlineData)?.inlineData;
 if(!part?.data||part.data.length>12_000_000||!/^[A-Za-z0-9+/]*={0,2}$/.test(part.data))throw new Error('Natural voice returned no usable audio.');
 const mime=part.mime_type||part.mimeType||'';
 const bytes=Uint8Array.from(atob(part.data),c=>c.charCodeAt(0));
 if(mime.startsWith('audio/wav')){
  if(bytes.length<44||String.fromCharCode(...bytes.slice(0,4))!=='RIFF'||String.fromCharCode(...bytes.slice(8,12))!=='WAVE')throw new Error('Natural voice returned an invalid recording.');
  return {data:part.data,mimeType:'audio/wav'};
 }
 if(!/^audio\/(?:l16|pcm)(?:;|$)/i.test(mime)||!bytes.length||bytes.length%2)throw new Error('Unsupported natural voice recording.');
 const rate=Number(mime.match(/rate=(\d+)/)?.[1]||24000);if(rate!==24000)throw new Error('Unsupported natural voice sample rate.');
 // Gemini preview TTS returns signed little-endian PCM, mono, 24 kHz.
 const wav=new Uint8Array(44+bytes.length),view=new DataView(wav.buffer);
 const label=(at,value)=>{for(let i=0;i<value.length;i++)wav[at+i]=value.charCodeAt(i);};
 label(0,'RIFF');view.setUint32(4,36+bytes.length,true);label(8,'WAVE');label(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);label(36,'data');view.setUint32(40,bytes.length,true);wav.set(bytes,44);
 let binary='';for(let i=0;i<wav.length;i+=8192)binary+=String.fromCharCode(...wav.subarray(i,i+8192));
 return {data:btoa(binary),mimeType:'audio/wav'};
}
