import {config} from './credentials';
import {coachingModel} from './gemini';
import {load,save,Conflict} from './store';
import {z} from 'zod';
import {aiAvailable,useAi} from '../domain/ai-budget.mjs';
import {usableTranscript} from '@/shared/voice-transcript.mjs';
const audio=z.object({data:z.string().min(100,'No usable recording. Try again.').max(1400000).regex(/^[A-Za-z0-9+/]*={0,2}$/),mimeType:z.enum(['audio/webm','audio/ogg','audio/mp4','audio/wav'])});
export async function transcribe(owner:string,value:unknown){
 const input=audio.parse(value),s=await load(owner),cfg=await config(s);if(!cfg.GEMINI_API_KEY||!s.settings.aiConsent)throw new Error('Enable Orby coaching before using recorded voice.');
 for(let i=0;i<3;i++){const current=await load(owner),revision=current.revision,date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());if(!aiAvailable(current.aiUsage,'transcription',date))throw new Error('Today’s transcription allowance is used. Type or use keyboard dictation.');current.aiUsage=useAi(current.aiUsage,'transcription',date);try{await save(owner,current,revision,'Voice transcription request');break;}catch(e){if(!(e instanceof Conflict)||i===2)throw e;}}
 const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(coachingModel(s,cfg))+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':cfg.GEMINI_API_KEY},body:JSON.stringify({contents:[{role:'user',parts:[{text:'Transcribe only the spoken words in this audio. Preserve code identifiers and mixed Hindi/English phrasing. Do not answer, summarize, or add commentary. If no intelligible speech exists return an empty string.'},{inlineData:input}]}],generationConfig:{temperature:0,maxOutputTokens:1200}}),signal:AbortSignal.timeout(45000)});
 if(!r.ok)throw new Error(r.status===429?'Voice transcription quota is exhausted. Type or use keyboard dictation.':'Voice transcription unavailable ('+r.status+'). Your draft is preserved.');const result:any=await r.json(),text=usableTranscript(result.candidates?.[0]?.content?.parts?.map((p:any)=>p.text||'').join(''));if(!text)throw new Error('No speech was understood. Check your microphone input and try again. Your draft is preserved.');return {ok:true,text:text.slice(0,4000)};
}
