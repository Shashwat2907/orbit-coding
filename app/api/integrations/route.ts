import {endpoint,owner,json,body,version,HttpError} from '@/lib/server/http';
import {Conflict,load,save,environment} from '@/lib/server/store';
import {publicState,seal,credentialKeys} from '@/lib/server/credentials';
import {refreshProvider} from '@/lib/server/providers';
import {refreshCalendar} from '@/lib/server/calendar';
import {z} from 'zod';
import {providerHandle,handleProvider,setProviderHandle} from '@/lib/domain/provider-handle';
import {providerDefaults} from '@/lib/server/provider-defaults';
import {verifyGemini} from '@/lib/server/gemini';
import {geminiErrorMessage,requestGeminiKey} from '@/lib/server/session-gemini';
import {persistObservation,validateProviderObservation} from '@/lib/server/synchronization';

export async function POST(r:Request){return endpoint(async()=>{
 const id=await owner(r,true),b=z.object({revision:version.optional(),provider:z.enum(['leetcode','codeforces','github','gemini','icloud']),action:z.enum(['refresh','configure','repositories','verify']),handle:providerHandle.optional(),credentials:z.record(z.string(),z.string().max(12000)).optional(),repositories:z.array(z.string().regex(/^[A-Za-z0-9-]+\/[\w.-]+$/)).max(5).optional()}).parse(await body(r));
 if(b.provider==='github'||b.action==='repositories'||Object.hasOwn(b.credentials||{},'GITHUB_TOKEN'))throw new HttpError(410,'GitHub commit import is retired.');
 if(b.provider==='gemini'){
  if(b.credentials)throw new HttpError(400,'Supply your Gemini API key using the session key field.');
  const key=requestGeminiKey(r);
  try{return json({ok:true,model:await verifyGemini(key,providerDefaults(environment()).GEMINI_MODEL,r.signal)});}
  catch(error){throw new HttpError(422,geminiErrorMessage(error,key,'Gemini verification is unavailable.'));}
 }
 if(b.action==='verify')throw new HttpError(400,'Choose a supported connection action.');
 if(b.revision===undefined)throw new HttpError(400,'A workspace revision is required.');
 const s=await load(id);
 const action='Connection '+b.provider+' '+b.action;
 if(b.revision!==s.revision)throw new Conflict('This record changed on another device. Refresh and retry.');
 if(b.action==='configure'){
  if(b.handle!==undefined){if(!handleProvider(b.provider))throw new Error('This connection does not use a platform handle.');setProviderHandle(s,b.provider,b.handle);}
  s._credentials??={};
  for(const [name,value] of Object.entries(b.credentials||{})){if(!credentialKeys.has(name))throw new Error('Unsupported credential.');if(value)s._credentials[name]=await seal(value);}
  const c=s.connections.find(c=>c.id===b.provider)!;c.message=b.handle?'Account saved. Verifying access…':'Credentials stored. Verifying access…';c.status='partial';delete c.nextSync;
  if(b.provider==='icloud')await refreshCalendar(s);else await refreshProvider(s,id,b.provider);
 }else if(b.provider==='icloud')await refreshCalendar(s);
 else if((b.provider==='leetcode'||b.provider==='codeforces')&&s.identity?.handles[b.provider]){
  const provider=b.provider,base=structuredClone(s);
  delete s.connections.find(c=>c.id===provider)!.nextSync;
  await refreshProvider(s,id,provider);
  try{return json(publicState(await save(id,structuredClone(s),base.revision,action)));}
  catch(error){if(!(error instanceof Conflict))throw error;}
  return json(publicState(await persistObservation(id,base,s,action,undefined,current=>validateProviderObservation(base,current,provider))));
 }
 else {delete s.connections.find(c=>c.id===b.provider)!.nextSync;await refreshProvider(s,id,b.provider);}
 return json(publicState(await save(id,s,b.revision,action)));
});}

export async function GET(r:Request){return endpoint(async()=>{const id=await owner(r),s=await load(id),env=environment();return json({credentialStorageReady:!!env.CREDENTIAL_KEY,coachingKeySaved:false,coachingConsent:s.settings.aiConsent,coachingStatus:s.connections.find(c=>c.id==='gemini')?.status});});}
