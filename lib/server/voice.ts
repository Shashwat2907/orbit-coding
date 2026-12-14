import {requestGeminiContent} from './gemini';
import {geminiErrorMessage,omitGeminiKey,requestGeminiKey} from './session-gemini';
import {body,json} from './http';
import {load,save,Conflict,environment} from './store';
import {z} from 'zod';
import {aiAvailable,useAi as recordAiUse} from '../domain/ai-budget.mjs';
import {usableTranscript} from '@/shared/voice-transcript.mjs';

const audio=z.object({data:z.string().min(100,'No usable recording. Try again.').max(1400000).regex(/^[A-Za-z0-9+/]*={0,2}$/),mimeType:z.enum(['audio/webm','audio/ogg','audio/mp4','audio/wav'])});
const instruction='Transcribe only the spoken words in this audio. Preserve code identifiers and mixed Hindi/English phrasing. Do not answer, summarize, or add commentary. If no intelligible speech exists return an empty string.';
export async function transcribe(owner:string,value:unknown,geminiKey:string,signal?:AbortSignal){
 const input=audio.parse(value),state=await load(owner);
 if(!state.settings.aiConsent)throw new Error('Enable Orby coaching before using recorded voice.');
 for(let i=0;i<3;i++){
  signal?.throwIfAborted();
  const current=i===0?state:await load(owner),revision=current.revision;
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
  if(!current.settings.aiConsent)throw new Error('Coaching settings changed. Enable Orby to retry transcription.');
  if(!aiAvailable(current.aiUsage,'transcription',date))throw new Error('Today’s transcription allowance is used. Type or use keyboard dictation.');
  current.aiUsage=recordAiUse(current.aiUsage,'transcription',date);
  try{await save(owner,current,revision,'Voice transcription request');break;}
  catch(error){if(!(error instanceof Conflict)||i===2)throw error;}
 }
 signal?.throwIfAborted();
 const requestBody=JSON.stringify({contents:[{role:'user',parts:[{text:instruction},{inlineData:input}]}],generationConfig:{temperature:0,maxOutputTokens:1200}});
 const {response}=await requestGeminiContent(state,environment().GEMINI_MODEL,geminiKey,model=>fetch(
  'https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{
   method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':geminiKey},cache:'no-store',redirect:'error',body:requestBody,
   signal:signal?AbortSignal.any([signal,AbortSignal.timeout(45000)]):AbortSignal.timeout(45000),
  }),signal);
 if(!response.ok)throw new Error(response.status===429?'Voice transcription quota is exhausted. Type or use keyboard dictation.':'Voice transcription unavailable ('+response.status+'). Your draft is preserved.');
 const result=await response.json() as {candidates?:{content?:{parts?:{text?:string}[]}}[]};
 const text=usableTranscript(result.candidates?.[0]?.content?.parts?.map(part=>part.text||'').join(''));
 if(!text)throw new Error('No speech was understood. Check your microphone input and try again. Your draft is preserved.');
 return {ok:true,text:omitGeminiKey(text,geminiKey).slice(0,4000)};
}

export async function voiceRequest(request:Request,owner:string){
 const key=requestGeminiKey(request),value=await body(request);
 try{return json(await transcribe(owner,value,key,request.signal));}
 catch(error){if(error instanceof z.ZodError)throw error;throw new Error(geminiErrorMessage(error,key,'Voice transcription is unavailable.'));}
}
