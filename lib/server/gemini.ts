import type {Workspace} from '../domain/types';
import {chooseGeminiModel} from '../domain/gemini-model';
export function coachingModel(s:Workspace,cfg:Record<string,string|undefined>){const d=s.connections.find(c=>c.id==='gemini')?.data as {model?:string}|undefined;return cfg.GEMINI_MODEL||d?.model||'gemini-3.5-flash-lite';}
export async function verifyGemini(key:string,requested?:string){
 const models=[];let token='';for(let page=0;page<3;page++){
 const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000'+(token?'&pageToken='+encodeURIComponent(token):''),{headers:{'x-goog-api-key':key},signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw new Error(r.status===400||r.status===401||r.status===403?'Gemini rejected this key. Check its API restrictions and project access.':r.status===429?'Gemini model verification is rate-limited. Your key is saved; retry shortly.':'Gemini verification is unavailable ('+r.status+'). Your key is saved.');
 const data:any=await r.json();models.push(...data.models||[]);token=data.nextPageToken||'';if(!token)break;
 }return chooseGeminiModel(models,requested);
}
