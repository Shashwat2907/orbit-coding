import {endpoint,owner,json,body,version} from '@/lib/server/http';
import {load,save,Conflict} from '@/lib/server/store';
import {applyOnboardingProfile,onboardingStatus} from '@/lib/domain/onboarding';
import {seal} from '@/lib/server/credentials';
import {z} from 'zod';
import {configuredOrigin,sameOriginWrite} from '@/lib/auth/policy';
export async function GET(request:Request){return endpoint(async()=>json(onboardingStatus(await load(await owner(request)))));}
export async function POST(request:Request){return endpoint(async()=>{
 if(!sameOriginWrite(request,configuredOrigin(process.env.ORBIT_APP_ORIGIN)))return json({error:'Request origin rejected.'},403);
 const id=await owner(request,true),input=await body(request);
 const base=z.object({revision:version,action:z.enum(['profile','intelligence','finish'])}).parse(input);
 const state=await load(id);if(state.revision!==base.revision)throw new Conflict('Your workspace changed. Refresh the setup status and try saving again.');
 if(base.action==='profile')applyOnboardingProfile(state,z.object({profile:z.unknown()}).parse(input).profile);
 if(base.action==='intelligence'){
  const settings=z.object({consent:z.boolean(),key:z.string().trim().min(20).max(500).optional()}).parse(input);
  if(settings.key){state._credentials??={};state._credentials.GEMINI_API_KEY=await seal(settings.key);}
  if(settings.consent&&!state._credentials?.GEMINI_API_KEY)throw new Error('Save your own Gemini key before enabling AI processing.');
  state.settings.aiConsent=settings.consent;
  const connection=state.connections.find(value=>value.id==='gemini');
  if(connection){connection.status=state._credentials?.GEMINI_API_KEY?'partial':'not_connected';connection.message=settings.consent?'Key saved securely. Model access is checked when you use AI.':'AI processing is off. Tracking and journals remain available.';}
 }
 if(base.action==='finish'){if(!state.identity?.name||state.identity.name==='Your workspace')throw new Error('Save your display name in the first step before finishing.');if(state.onboarding)return json(onboardingStatus(state));state.onboarding={version:1,completedAt:new Date().toISOString()};}
 return json(onboardingStatus(await save(id,state,base.revision,'Onboarding '+base.action)));
 });}
