import * as submissionHead from '../lib/server/provider-submission-head.ts';
import {workspaceSearchEntries} from '../lib/domain/search.ts';
import {problemIdentity} from '../lib/domain/problem-history.ts';
import {learningAttempt,recentWorkspaceAttempts,recentWorkspaceSessions} from '../lib/domain/learning-evidence.ts';
import {retireSheets} from '../lib/domain/retired-integrations.ts';
import {deriveInsights} from '../lib/domain/review.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import {moduleAt} from './fixtures/module-at.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import * as profile from '../lib/domain/profile.ts';
import * as leetcodeProfile from '../lib/domain/leetcode-profile.ts';
import * as participation from '../lib/domain/codeforces-participation.ts';
import {setProviderHandle,providerHandle,handleProvider,providerProfileUrl} from '../lib/domain/provider-handle.ts';
import {providerDefaults} from '../lib/server/provider-defaults-node.ts';
import {providerDefaults as legacyDefaults} from '../lib/server/provider-defaults.ts';
import {associatedInsights} from '../lib/domain/attempt-target.ts';
import type {Workspace,Attempt} from '../lib/domain/types';

function fixture() {
  const requests:{url:string;body?:unknown}[]=[],captures:{owner:string;provider:string}[]=[];let configured=0,failLeetcode=false;
  const fetch=async(input:string,options?:RequestInit)=>{
    const body=options?.body?JSON.parse(String(options.body)):undefined;requests.push({url:input,body});
    const url=new URL(input);
    if(url.hostname==='leetcode.com'&&failLeetcode)throw Error('Provider temporarily unavailable');
    if(url.hostname==='leetcode.com')return Response.json(body.query.includes('recentAcSubmissionList')?
      {data:{matchedUser:{submitStatsGlobal:{acSubmissionNum:['All','Easy','Medium','Hard'].map(difficulty=>({difficulty,count:0}))}},recentAcSubmissionList:[]}}:
      {data:{userContestRanking:null,userContestRankingHistory:[],matchedUser:{userCalendar:{submissionCalendar:'{}'}}}});
    if(url.hostname==='codeforces.com')return Response.json({status:'OK',result:url.pathname.endsWith('user.info')?[{rating:1200}]:[]});
    if(url.hostname==='api.github.com')return Response.json(url.pathname.endsWith('/commits')?[]:[
      {full_name:'AlphaGithub/learning',html_url:'https://github.com/AlphaGithub/learning',owner:{login:'AlphaGithub'},private:false},
      {full_name:'Shashwat2907/personal',html_url:'https://github.com/Shashwat2907/personal',owner:{login:'Shashwat2907'},private:true},
    ]);
    throw new Error('Unexpected provider URL');
  };
  const http=moduleAt<typeof import('../lib/server/provider-http.ts')>('lib/server/provider-http.ts',{}, {fetch,AbortSignal,clearTimeout(){},setTimeout:(callback:()=>void)=>{queueMicrotask(callback);return 1;}});
  const codeforces=moduleAt<typeof import('../lib/server/codeforces-sync.ts')>('lib/server/codeforces-sync.ts',{'./provider-submission-head':submissionHead,'../domain/codeforces-participation':participation,'../domain/profile':profile,'../domain/problem-history':{problemIdentity:(url:string)=>url},'../domain/learning-evidence':{learningAttempt:()=>true},'./capture':{capture:async()=>{}}},{URLSearchParams});
  const leetcode=moduleAt<typeof import('../lib/server/leetcode-sync.ts')>('lib/server/leetcode-sync.ts',{'./provider-submission-head':submissionHead,'zod':{z},'../domain/profile':profile,'../domain/leetcode-profile':leetcodeProfile,'./capture':{capture:async(_s:Workspace,owner:string,a:Attempt)=>{captures.push({owner,provider:a.provider});}}});
  const providers=moduleAt<typeof import('../lib/server/providers.ts')>('lib/server/providers.ts',{
    './leetcode-sync':leetcode,'./codeforces-sync':codeforces,'./provider-http':http,'./gemini':{verifyGemini:()=>{throw new Error('No inference expected.');}},'../domain/profile':profile,
    './credentials':{config:async()=>{configured++;return {};}},'./capture':{capture:async(_s:Workspace,owner:string,a:Attempt)=>{captures.push({owner,provider:a.provider});}},
    './store':{snapshot:()=>{throw new Error('No source upload expected.');}},'../domain/provider-handle':{handleProvider,providerHandle},
  },{fetch,AbortSignal,URLSearchParams,setTimeout:(callback:()=>void)=>{queueMicrotask(callback);return 1;}});
  return {providers,requests,captures,failLeetcode:()=>{failLeetcode=true;},get configured(){return configured;}};
}

test('unconnected independent accounts never fetch the original owner profiles or use provider keys',async()=>{
  const f=fixture(),state=initialWorkspace();
  for(const provider of ['leetcode','codeforces'])assert.equal((await f.providers.refreshProvider(state,'new-owner',provider)).status,'not_connected');
  assert.equal(f.requests.length,0);assert.equal(f.configured,0);assert.equal(f.captures.length,0);
});

test('coding provider requests use the current workspace handles and saved GitHub settings stay idle',async()=>{
  const f=fixture(),state=initialWorkspace();state.identity!.handles={leetcode:'AlphaLeet',codeforces:'BetaCoder',github:'AlphaGithub'};
  const github=state.connections.find(c=>c.id==='github')!;
  github.selectedRepos=['AlphaGithub/learning','Shashwat2907/personal'];
  const saved=structuredClone(github);
  await assert.rejects(f.providers.refreshProvider(state,'new-owner','github'),/retired/);
  for(const provider of ['leetcode','codeforces'])assert.notEqual((await f.providers.refreshProvider(state,'new-owner',provider)).status,'error');
  const lc=f.requests.filter(r=>new URL(r.url).hostname==='leetcode.com');assert.equal(lc.length,3);
  for(const r of lc)assert.equal(z.object({variables:z.object({username:z.string()})}).parse(r.body).variables.username,'AlphaLeet');
  const cf=f.requests.filter(r=>new URL(r.url).hostname==='codeforces.com');assert.equal(cf.length,3);
  for(const r of cf){const url=new URL(r.url);assert.equal(url.searchParams.get(url.pathname.endsWith('user.info')?'handles':'handle'),'BetaCoder');}
  assert(f.requests.every(r=>!r.url.includes('github.com')&&!r.url.includes('Shashwat')));
  assert.deepEqual(github,saved);

});

test('handle setup cannot silently combine another account with recorded platform history',()=>{
  const state=initialWorkspace();setProviderHandle(state,'leetcode','Alpha');
  state.attempts=[{provider:'leetcode'} as Attempt];
  assert.throws(()=>setProviderHandle(state,'leetcode','Another'),/already has activity/);
  setProviderHandle(state,'leetcode','alpha');assert.equal(state.identity?.handles.leetcode,'alpha');
  setProviderHandle(state,'codeforces','Beta');assert.equal(state.identity?.handles.codeforces,'Beta');
  for(const handle of ['../alice','a/b','a b','https://other.invalid'])assert.throws(()=>setProviderHandle(state,'github',handle));
});

test('a legacy connection and a different handle have no recorded check',()=>{
  const state=initialWorkspace();setProviderHandle(state,'leetcode','Alpha');
  const c=state.connections.find(c=>c.id==='leetcode')!;
  c.lastSync='2026-10-18T00:00:00.000Z';c.data={browserObservedAt:c.lastSync};
  assert.equal(profile.submissionCheckFor(c,'Alpha'),undefined);
  profile.recordSubmissionCheck(c,'Alpha',{outcome:'complete',headSucceeded:true,returned:0});
  assert.equal(profile.submissionCheckFor(c,'ALPHA'),c.submissionCheck);
  assert.equal(profile.submissionCheckFor(c,'Beta'),undefined);
  setProviderHandle(state,'leetcode','Beta');assert.equal(c.submissionCheck,undefined);
});
test('native credentials exclude global personal keys while preserving each user sealed values',async()=>{
  const env={GITHUB_TOKEN:'global-personal-token',GOOGLE_ACCESS_TOKEN:'global-google-token',GEMINI_API_KEY:'global-ai-key',GEMINI_MODEL:'model-preference',
    CREDENTIAL_KEY:Buffer.alloc(32,1).toString('base64'),ORBIT_DATABASE_URL:'private-database-url'};
  assert.equal(legacyDefaults(env).GITHUB_TOKEN,'global-personal-token');
  const credentials=moduleAt<typeof import('../lib/server/credentials.ts')>('lib/server/credentials.ts',{
    './capture-receipt.ts':{captureReceiptKey:'_captureReceipt'},
    '../domain/problem-history':{problemIdentity},'../domain/learning-evidence':{learningAttempt,recentWorkspaceAttempts,recentWorkspaceSessions},'../domain/retired-integrations':{retireSheets},'../domain/review':{deriveInsights},'../domain/search':{workspaceSearchEntries},'../domain/attempt-target':{associatedInsights},'./store':{environment:()=>env},'@/lib/server/provider-defaults':{providerDefaults},
  },{atob,btoa});
  const first=initialWorkspace(),second=initialWorkspace();
  assert.deepEqual(JSON.parse(JSON.stringify(await credentials.config(first))),{GEMINI_MODEL:'model-preference'});
  first._credentials={GEMINI_API_KEY:await credentials.seal('retired-user-key'),CODEFORCES_API_KEY:await credentials.seal('first-user-owned-key')};
  assert.equal(credentials.credentialKeys.has('GEMINI_API_KEY'),false);
  assert.equal((await credentials.config(first)).GEMINI_API_KEY,undefined);
  assert.equal((await credentials.config(first)).CODEFORCES_API_KEY,'first-user-owned-key');
  assert.equal((await credentials.config(second)).CODEFORCES_API_KEY,undefined);
  assert.equal((await credentials.config(second)).GEMINI_API_KEY,undefined);
  assert.equal((await credentials.config(first)).ORBIT_DATABASE_URL,undefined);
});


test('profile links use only a validated workspace handle',()=>{
  assert.equal(providerProfileUrl('leetcode','AlphaLeet'),'https://leetcode.com/u/AlphaLeet/');
  assert.equal(providerProfileUrl('codeforces','BetaCoder'),'https://codeforces.com/profile/BetaCoder');
  assert.equal(providerProfileUrl('github','AlphaGithub'),'https://github.com/AlphaGithub');
  for(const value of [undefined,'','https://other.invalid','../owner','two users'])assert.equal(providerProfileUrl('github',value),undefined);
});

test('connection setup still saves owned coding handles and retires GitHub writes before changing saved settings',async()=>{
  let state=initialWorkspace();state._credentials={GITHUB_TOKEN:'already-sealed'};state.identity!.handles.github='EarlierGitHub';
  class HttpError extends Error {status:number;constructor(status:number,message:string){super(message);this.status=status;}}
  const refreshed:{owner:string;provider:string;handle:string|undefined}[]=[];
  const route=moduleAt<typeof import('../app/api/integrations/route.ts')>('app/api/integrations/route.ts',{
    '@/lib/server/http':{HttpError,owner:async()=> 'account-A',version:z.number().int().positive(),body:(r:Request)=>r.json(),json:(v:unknown)=>Response.json(v),endpoint:async(run:()=>Promise<Response>)=>{try{return await run();}catch(error){return Response.json({error:error instanceof Error?error.message:String(error)},{status:error instanceof HttpError?error.status:422});}}},
    '@/lib/server/store':{load:async()=>structuredClone(state),save:async(owner:string,next:Workspace,revision:number)=>{assert.equal(owner,'account-A');assert.equal(revision,state.revision);next.revision++;state=next;return next;},environment:()=>({})},
    '@/lib/server/credentials':{credentialKeys:new Set(['GITHUB_TOKEN']),seal:()=>{throw new Error('No replacement key should be sealed.');},publicState:(s:Workspace)=>{const copy=structuredClone(s);delete copy._credentials;return copy;}},
    '@/lib/server/providers':{refreshProvider:async(s:Workspace,owner:string,provider:string)=>{refreshed.push({owner,provider,handle:handleProvider(provider)?s.identity?.handles[provider]:undefined});}},
    '@/lib/server/synchronization':{},'@/lib/server/gemini':{},'@/lib/server/session-gemini':{},
    '@/lib/server/calendar':{refreshCalendar:()=>{throw new Error('Calendar must not be called.');}},'@/lib/server/sheets':{runJobs:()=>{throw new Error('Sheets must not be called.');}},
    '@/lib/domain/provider-handle':{handleProvider,providerHandle,setProviderHandle},'@/lib/server/provider-defaults':{providerDefaults},zod:{z},
  });
  const send=(body:unknown)=>route.POST(new Request('https://orbit.invalid/api/integrations',{method:'POST',body:JSON.stringify(body)}));
  const response=await send({provider:'leetcode',action:'configure',handle:'AlphaLeet',credentials:{},revision:state.revision});
  assert.equal(response.status,200);assert.equal(z.record(z.string(),z.unknown()).parse(await response.json())._credentials,undefined);
  assert.equal(state.identity?.handles.leetcode,'AlphaLeet');
  assert.deepEqual(refreshed,[{owner:'account-A',provider:'leetcode',handle:'AlphaLeet'}]);
  const revision=state.revision;
  for(const request of [
   {provider:'github',action:'configure',handle:'AlphaGithub'},
   {provider:'github',action:'repositories',repositories:['OtherOwner/repo']},
   {provider:'github',action:'refresh'},
   {provider:'leetcode',action:'configure',credentials:{GITHUB_TOKEN:'new-token'}},
  ])assert.equal((await send({...request,revision})).status,410);
  assert.equal(state.revision,revision);assert.equal(refreshed.length,1);
  assert.equal(state.identity?.handles.github,'EarlierGitHub');assert.equal(state._credentials?.GITHUB_TOKEN,'already-sealed');

});

test('failed LeetCode refresh does not advance the last successful refresh time',async()=>{
 const f=fixture(),state=initialWorkspace();state.identity!.handles.leetcode='Fixture';const c=state.connections.find(c=>c.id==='leetcode')!;c.lastSync='2026-10-18T00:00:00.000Z';f.failLeetcode();
 await f.providers.refreshProvider(state,'owner-A','leetcode');assert.equal(c.status,'error');assert.equal(c.lastSync,'2026-10-18T00:00:00.000Z');
});
