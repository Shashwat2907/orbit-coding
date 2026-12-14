import {readSpeechStream} from './speech-stream';
import {z} from 'zod';
import {aiAvailable,useAi as recordAiUse} from '../domain/ai-budget.mjs';
import {load,save,Conflict} from './store';
import {geminiErrorMessage,requestGeminiKey} from './session-gemini';
import {body,json} from './http';
import {redact} from './coach';
import {chooseSpeechModel,speechRequest as providerSpeechRequest,speechAudio,speechCanStream} from '../domain/speech-audio.mjs';
const input=z.union([z.object({text:z.string().trim().min(1).max(4000)}).strict(),z.object({prepare:z.literal(true)}).strict()]);
async function discoverModel(key:string,signal?:AbortSignal){
 const models=[];let token='';for(let page=0;page<3;page++){
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000'+(token?'&pageToken='+encodeURIComponent(token):''),{headers:{'x-goog-api-key':key},cache:'no-store',redirect:'error',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)});
  if(!r.ok)throw new Error('Natural voice access could not be checked ('+r.status+').');
  const data=z.object({models:z.array(z.object({name:z.string()})).default([]),nextPageToken:z.string().nullish()}).parse(await r.json());models.push(...data.models||[]);token=data.nextPageToken||'';if(!token)break;
 }
 return chooseSpeechModel(models);
}
async function prepare(owner:string,value:unknown,geminiKey:string,signal?:AbortSignal){
 const requestInput=input.parse(value),s=await load(owner);
 if(!s.settings.aiConsent)throw new Error('Enable Orby coaching before using natural voice.');
 const model=await discoverModel(geminiKey,signal);
 if('prepare' in requestInput)return {prepare:true as const,model,key:geminiKey,transcript:''};
 signal?.throwIfAborted();const {text}=requestInput;
 // Reserve before the provider request so simultaneous devices cannot evade the cap.
 for(let i=0;i<3;i++){
  const current=i===0?s:await load(owner),revision=current.revision,date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
  if(!current.settings.aiConsent)throw new Error('Coaching settings changed. Retry natural voice with your current settings.');
  if(!aiAvailable(current.aiUsage,'speech',date))throw new Error('Today’s natural voice allowance is used.');current.aiUsage=recordAiUse(current.aiUsage,'speech',date);
  try{await save(owner,current,revision,'Natural voice request');break;}catch(e){if(!(e instanceof Conflict)||i===2)throw e;}
 }
 let transcript=redact(text,{GEMINI_API_KEY:geminiKey});
 for(const value of [s.identity?.name,s.identity?.username,...Object.values(s.identity?.handles||{})])if(value&&value.length>2)transcript=transcript.split(value).join('you');
 return {prepare:false as const,model,key:geminiKey,transcript};
}
async function generate(plan:Awaited<ReturnType<typeof prepare>>,stream=false,signal?:AbortSignal){
 const request=providerSpeechRequest(plan.model,plan.transcript,{stream});
 const r=await fetch(request.url,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':plan.key},cache:'no-store',redirect:'error',body:JSON.stringify(request.body),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(45000)]):AbortSignal.timeout(45000)});
 if(!r.ok)throw new Error(r.status===429?'Natural voice quota is temporarily exhausted.':'Natural voice is unavailable ('+r.status+').');
 return r;
}

async function recording(plan:Awaited<ReturnType<typeof prepare>>,signal?:AbortSignal){
 if(plan.prepare)return {ok:true,ready:true,model:plan.model};
 const r=await generate(plan,false,signal);return {ok:true,...speechAudio(await r.json()),model:plan.model,voice:'Sulafat'};
}
export async function synthesize(owner:string,value:unknown,geminiKey:string,signal?:AbortSignal){return recording(await prepare(owner,value,geminiKey,signal),signal);}
export async function streamSpeech(owner:string,value:unknown,geminiKey:string,signal?:AbortSignal){
 const plan=await prepare(owner,value,geminiKey,signal);
 const headers={'Cache-Control':'private, no-store, no-transform','X-Content-Type-Options':'nosniff'};
 // Older account-selected models retain one ordinary request and WAV response.
 if(plan.prepare||!speechCanStream(plan.model))return Response.json(await recording(plan,signal),{headers});
 const abort=new AbortController(),encoder=new TextEncoder();let closed=false;
 const stream=new ReadableStream<Uint8Array>({
  async start(controller){
   const emit=(data:unknown)=>{if(!closed)controller.enqueue(encoder.encode(JSON.stringify(data)+'\n'));};
   try{const r=await generate(plan,true,signal?AbortSignal.any([signal,abort.signal]):abort.signal);await readSpeechStream(r,plan.model,data=>emit({type:'audio',data,sampleRate:24000,format:'s16le'}));emit({type:'done'});}
   catch(error){emit({type:'error',error:geminiErrorMessage(error,geminiKey,'Natural voice was interrupted. Your answer is saved in text.')});}
   finally{if(!closed){closed=true;controller.close();}}
  },
  cancel(){closed=true;abort.abort();}
 });
 return new Response(stream,{headers:{...headers,'Content-Type':'application/x-ndjson; charset=utf-8'}});
}
export async function speechRequest(request:Request,owner:string){
 const key=requestGeminiKey(request),value=await body(request);
 try{return request.headers.get('Accept')==='application/x-ndjson'
  ?await streamSpeech(owner,value,key,request.signal):json(await synthesize(owner,value,key,request.signal));}
 catch(error){if(error instanceof z.ZodError)throw error;throw new Error(geminiErrorMessage(error,key,'Natural voice is unavailable.'));}
}
