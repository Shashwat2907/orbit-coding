import {z} from 'zod';
import {aiAvailable,useAi as recordAiUse} from '../domain/ai-budget.mjs';
import {config} from './credentials';
import {load,save,Conflict,environment} from './store';
import {redact} from './coach';
import {chooseSpeechModel,speechRequest,speechAudio,speechModels} from '../domain/speech-audio.mjs';
import {speechModelCache} from '../../shared/speech-model-cache.mjs';
const input=z.union([z.object({text:z.string().trim().min(1).max(4000)}).strict(),z.object({prepare:z.literal(true)}).strict()]);
async function discoverModel(key:string){
 const models=[];let token='';for(let page=0;page<3;page++){
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000'+(token?'&pageToken='+encodeURIComponent(token):''),{headers:{'x-goog-api-key':key},signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw new Error('Natural voice access could not be checked ('+r.status+').');
  const data=z.object({models:z.array(z.object({name:z.string()})).default([]),nextPageToken:z.string().nullish()}).parse(await r.json());models.push(...data.models||[]);token=data.nextPageToken||'';if(!token)break;
 }
 return chooseSpeechModel(models);
}
const modelFor=speechModelCache({eligible:speechModels,fingerprint:async(key:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)))).map(x=>x.toString(16).padStart(2,'0')).join(''),discover:discoverModel,read:async(owner:string)=>{const object=await environment().BUCKET?.get(owner+'/cache/speech-model.json');return object?JSON.parse(await object.text()):null;},write:async(owner:string,entry:unknown)=>{await environment().BUCKET?.put(owner+'/cache/speech-model.json',JSON.stringify(entry),{httpMetadata:{contentType:'application/json'}});}});
export async function synthesize(owner:string,value:unknown){
 const requestInput=input.parse(value),s=await load(owner),cfg=await config(s);
 if(!cfg.GEMINI_API_KEY||!s.settings.aiConsent)throw new Error('Enable Orby coaching before using natural voice.');
 const model=await modelFor(owner,cfg.GEMINI_API_KEY);
 if('prepare' in requestInput)return {ok:true,ready:true,model};
 const {text}=requestInput;
 // Reserve before the provider request so simultaneous devices cannot evade the cap.
 for(let i=0;i<3;i++){
  const current=await load(owner),revision=current.revision,date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
  if(!aiAvailable(current.aiUsage,'speech',date))throw new Error('Today’s natural voice allowance is used.');current.aiUsage=recordAiUse(current.aiUsage,'speech',date);
  try{await save(owner,current,revision,'Natural voice request');break;}catch(e){if(!(e instanceof Conflict)||i===2)throw e;}
 }
 let transcript=redact(text,cfg);
 for(const value of [s.identity?.name,s.identity?.username,...Object.values(s.identity?.handles||{})])if(value&&value.length>2)transcript=transcript.split(value).join('you');
 const request=speechRequest(model,transcript);
 const r=await fetch(request.url,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':cfg.GEMINI_API_KEY},body:JSON.stringify(request.body),signal:AbortSignal.timeout(45000)});
 if(!r.ok)throw new Error(r.status===429?'Natural voice quota is temporarily exhausted.':'Natural voice is unavailable ('+r.status+').');
 return {ok:true,...speechAudio(await r.json()),model,voice:'Sulafat'};
}
