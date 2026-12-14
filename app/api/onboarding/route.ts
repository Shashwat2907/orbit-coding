import {endpoint,owner,json,body,version} from '@/lib/server/http';
import {load,save,Conflict} from '@/lib/server/store';
import {applyOnboardingProfile,onboardingStatus} from '@/lib/domain/onboarding';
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
  const settings=z.object({revision:version,action:z.literal('intelligence'),consent:z.boolean()}).strict().parse(input);
  state.settings.aiConsent=settings.consent;
  const connection=state.connections.find(value=>value.id==='gemini');
  if(connection){connection.status='not_connected';connection.message=settings.consent?'Add your Gemini API key for this session when you want to use Orby.':'AI processing is off. Tracking and journals remain available.';}
 }
 if(base.action==='finish'){if(!state.identity?.name||state.identity.name==='Your workspace')throw new Error('Save your display name in the first step before finishing.');if(state.onboarding)return json(onboardingStatus(state));state.onboarding={version:1,completedAt:new Date().toISOString()};}
 return json(onboardingStatus(await save(id,state,base.revision,'Onboarding '+base.action)));
 });}
