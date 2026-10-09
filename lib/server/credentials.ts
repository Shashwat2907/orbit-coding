import {environment} from './store';
import type {Workspace} from '../domain/types';
const keys=['CODEFORCES_API_KEY','CODEFORCES_API_SECRET','GEMINI_API_KEY','GITHUB_TOKEN','GOOGLE_ACCESS_TOKEN','GOOGLE_REFRESH_TOKEN','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','ICLOUD_USERNAME','ICLOUD_APP_PASSWORD'] as const;
export const credentialKeys=new Set<string>(keys);
function bytes(s:string){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
function base64(b:Uint8Array){return btoa(String.fromCharCode(...b));}
async function key(){const secret=environment().CREDENTIAL_KEY;if(!secret)throw new Error('Secure credential storage is not configured. Ask the project owner to configure CREDENTIAL_KEY.');return crypto.subtle.importKey('raw',bytes(secret),{name:'AES-GCM'},false,['encrypt','decrypt']);}
export async function seal(value:string){const iv=crypto.getRandomValues(new Uint8Array(12));const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(),new TextEncoder().encode(value));return base64(iv)+'.'+base64(new Uint8Array(encrypted));}
export async function config(s:Workspace){const result={...environment()} as Record<string,string|undefined>;for(const [name,value] of Object.entries(s._credentials||{})){const [iv,data]=value.split('.');result[name]=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv)},await key(),bytes(data)));}return result;}
export function publicState(s:Workspace){const result=structuredClone(s);delete result._credentials;return result;}
