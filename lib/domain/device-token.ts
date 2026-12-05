import {pairedExtensionOrigin} from '../../shared/extension-identity.mjs';
export type DeviceClaims={owner:string;device:string;extensionId:string;extensionOrigin?:string;expiresAt:number;audience:string};
const encode=(s:Uint8Array)=>btoa(String.fromCharCode(...s)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const decode=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function key(secret:string){return crypto.subtle.importKey('raw',Uint8Array.from(atob(secret),c=>c.charCodeAt(0)),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);}
export async function mintDeviceToken(secret:string,claims:DeviceClaims){const payload=encode(new TextEncoder().encode(JSON.stringify(claims)));return payload+'.'+encode(new Uint8Array(await crypto.subtle.sign('HMAC',await key(secret),new TextEncoder().encode(payload))));}
export async function verifyDeviceToken(secret:string,token:string,audience:string,extensionOrigin:string|null,now=Date.now()):Promise<DeviceClaims>{
 const parts=token.split('.');if(parts.length!==2||token.length>3000)throw new Error('Invalid device authorization.');
 if(!await crypto.subtle.verify('HMAC',await key(secret),decode(parts[1]),new TextEncoder().encode(parts[0])))throw new Error('Invalid device authorization.');
 const c=JSON.parse(new TextDecoder().decode(decode(parts[0]))) as DeviceClaims;
 if(typeof c.owner!=='string'||!c.owner||typeof c.device!=='string'||!c.device||!Number.isFinite(c.expiresAt)||c.expiresAt<=now||c.audience!==audience)throw new Error('Device authorization expired or belongs to another server. Pair again.');
 const expectedOrigin=pairedExtensionOrigin(c.extensionId,c.extensionOrigin);
 if(extensionOrigin){
  let incomingOrigin:string;
  try{incomingOrigin=pairedExtensionOrigin(c.extensionId,extensionOrigin);}catch{throw new Error('This extension is not paired.');}
  if(incomingOrigin!==expectedOrigin)throw new Error('This extension is not paired.');
 }
 return c;
}
