import {workspaceSearchEntries} from '../domain/search';
import {problemIdentity} from '../domain/problem-history';
import {learningAttempt,recentWorkspaceAttempts,recentWorkspaceSessions} from '../domain/learning-evidence';
import {retireSheets} from '../domain/retired-integrations';
import {deriveInsights} from '../domain/review';
import {associatedInsights} from '../domain/attempt-target';
import {environment} from './store';
import {providerDefaults} from '@/lib/server/provider-defaults';
import type {Workspace} from '../domain/types';
import {captureReceiptKey} from './capture-receipt.ts';
const keys=['CODEFORCES_API_KEY','CODEFORCES_API_SECRET','GITHUB_TOKEN','ICLOUD_USERNAME','ICLOUD_APP_PASSWORD'] as const;
export const credentialKeys=new Set<string>(keys);
function bytes(s:string){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
function base64(b:Uint8Array){return btoa(String.fromCharCode(...b));}
async function key(){const secret=environment().CREDENTIAL_KEY;if(!secret)throw new Error('Secure credential storage is not configured. Restart the local server to initialize storage, or configure the hosting encryption secret.');return crypto.subtle.importKey('raw',bytes(secret),{name:'AES-GCM'},false,['encrypt','decrypt']);}
export async function seal(value:string){const iv=crypto.getRandomValues(new Uint8Array(12));const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(),new TextEncoder().encode(value));return base64(iv)+'.'+base64(new Uint8Array(encrypted));}
export async function config(s:Workspace){const result=providerDefaults(environment());for(const [name,value] of Object.entries(s._credentials||{})){if(name==='GITHUB_TOKEN'||name==='GEMINI_API_KEY')continue;const [iv,data]=value.split('.');result[name]=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv)},await key(),bytes(data)));}return result;}
export function publicState(s:Workspace,bounded=true){const result=structuredClone(s);retireSheets(result);result.insights=associatedInsights(deriveInsights(result),result.attempts);delete (result as unknown as Record<string,unknown>)[captureReceiptKey];delete result._credentials;delete result._extensionDevices;if(bounded){result.githubProjects??=[];result.connections=result.connections.filter(c=>c.id!=='github');result.searchIndex=workspaceSearchEntries(result);result.totals={attempts:s.attempts.length,messages:s.messages.length,sessions:s.sessions.length,development:s.development?.length||0,sessionSeconds:s.sessions.reduce((n,x)=>n+x.seconds,0)};result.attempts=recentWorkspaceAttempts(s.attempts);const recentProblems=new Set(result.attempts.filter(learningAttempt).map(a=>problemIdentity(a.problemUrl)));const savedProblems=new Set(s.problems.filter(p=>!p.lastSolved&&!p.submissionUrl&&p.url).map(p=>problemIdentity(p.url)));const older=new Set<string>();for(const attempt of s.attempts){const identity=problemIdentity(attempt.problemUrl);if(savedProblems.has(identity)&&!recentProblems.has(identity)&&learningAttempt(attempt))older.add(identity);}result.practicePreviouslyAttempted=[...older].sort();result.messages=s.messages.slice(-100);result.sessions=recentWorkspaceSessions(s.sessions);result.development=s.development?.slice(-100);const visible=new Set([...(result.revisionLists||[]),...result.tasks,...result.problems,...result.checks,...result.messages,...result.attempts,...result.sessions,...result.development||[],...result.insights,...result.connections].map(x=>x.id));result.searchIndex=result.searchIndex.filter(x=>visible.has(x.id)||x.kind==='settings');}return result;}
