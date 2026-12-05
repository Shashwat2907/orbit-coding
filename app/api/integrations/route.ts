import {endpoint,owner,json,body,version} from '@/lib/server/http';
import {load,save,environment} from '@/lib/server/store';
import {publicState,seal,credentialKeys} from '@/lib/server/credentials';
import {refreshProvider} from '@/lib/server/providers';
import {refreshCalendar} from '@/lib/server/calendar';
import {z} from 'zod';
import {providerHandle,handleProvider,setProviderHandle} from '@/lib/domain/provider-handle';
import {providerDefaults} from '@/lib/server/provider-defaults';

export async function POST(r:Request){return endpoint(async()=>{
 const id=await owner(r,true),b=z.object({revision:version,provider:z.enum(['leetcode','codeforces','github','gemini','icloud']),action:z.enum(['refresh','configure','repositories']),handle:providerHandle.optional(),credentials:z.record(z.string(),z.string().max(12000)).optional(),repositories:z.array(z.string().regex(/^[A-Za-z0-9-]+\/[\w.-]+$/)).max(5).optional()}).parse(await body(r)),s=await load(id);
 if(b.action==='configure'){
  if(b.handle!==undefined){if(!handleProvider(b.provider))throw new Error('This connection does not use a platform handle.');setProviderHandle(s,b.provider,b.handle);}
  s._credentials??={};
  for(const [name,value] of Object.entries(b.credentials||{})){if(!credentialKeys.has(name))throw new Error('Unsupported credential.');if(value)s._credentials[name]=await seal(value);}
  const c=s.connections.find(c=>c.id===b.provider)!;c.message=b.handle?'Account saved. Verifying access…':'Credentials stored. Verifying access…';c.status='partial';delete c.nextSync;
  if(b.provider==='gemini')for(const job of s.jobs.filter(j=>['analysis','coaching'].includes(j.kind)&&j.status!=='done')){job.attempts=0;job.nextAt=new Date().toISOString();job.status='pending';}
  if(b.provider==='icloud')await refreshCalendar(s);else await refreshProvider(s,id,b.provider);
 }else if(b.action==='repositories'){
  if(b.provider!=='github')throw new Error('Repository selection belongs to GitHub.');
  const handle=s.identity?.handles.github;if(!handle||b.repositories?.some(repo=>repo.split('/')[0].toLowerCase()!==handle.toLowerCase()))throw new Error('Choose repositories belonging to your connected GitHub account.');
  s.connections.find(c=>c.id==='github')!.selectedRepos=b.repositories||[];await refreshProvider(s,id,'github');
 }else if(b.provider==='icloud')await refreshCalendar(s);
 else {delete s.connections.find(c=>c.id===b.provider)!.nextSync;await refreshProvider(s,id,b.provider);}
 return json(publicState(await save(id,s,b.revision,'Connection '+b.provider+' '+b.action)));
});}

export async function GET(r:Request){return endpoint(async()=>{const id=await owner(r),s=await load(id),env=environment();return json({credentialStorageReady:!!env.CREDENTIAL_KEY,coachingKeySaved:!!(s._credentials?.GEMINI_API_KEY||providerDefaults(env).GEMINI_API_KEY),coachingConsent:s.settings.aiConsent,coachingStatus:s.connections.find(c=>c.id==='gemini')?.status});});}
