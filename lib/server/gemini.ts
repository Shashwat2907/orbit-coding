import type {Workspace} from '../domain/types';
import {chooseGeminiModel,liteModels} from '../domain/gemini-model';

type GeminiModel={name:string;supportedGenerationMethods?:string[]};
export function coachingModel(s:Workspace,cfg:Record<string,string|undefined>){
 const data=s.connections.find(c=>c.id==='gemini')?.data as {model?:string}|undefined;
 return cfg.GEMINI_MODEL||data?.model||liteModels[0];
}

export async function verifyGemini(key:string,requested?:string,signal?:AbortSignal){
 const models:GeminiModel[]=[];
 let token='';
 for(let page=0;page<3;page++){
  const query=new URLSearchParams({pageSize:'1000'});
  if(token)query.set('pageToken',token);
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models?'+query,{
   headers:{'x-goog-api-key':key},cache:'no-store',redirect:'error',
   signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000),
  });
  if(response.status===400||response.status===401||response.status===403)throw new Error('Gemini rejected this key. Check its API restrictions and project access.');
  if(response.status===429)throw new Error('Gemini model verification is rate-limited. Retry shortly.');
  if(!response.ok)throw new Error('Gemini verification is unavailable ('+response.status+').');
  const data=await response.json() as {models?:GeminiModel[];nextPageToken?:string};
  models.push(...data.models||[]);
  token=data.nextPageToken||'';
  if(!token)break;
 }
 return chooseGeminiModel(models,requested);
}

export async function requestGeminiContent(s:Workspace,configuredModel:string|undefined,key:string,send:(model:string)=>Promise<Response>,signal?:AbortSignal){
 const model=coachingModel(s,{GEMINI_MODEL:configuredModel}),response=await send(model);
 if(configuredModel||response.status!==404)return {model,response};
 await response.body?.cancel().catch(()=>{});
 const fallback=await verifyGemini(key,undefined,signal);
 if(fallback===model)return {model,response};
 return {model:fallback,response:await send(fallback)};
}
