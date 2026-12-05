import {environment,load,save,Conflict} from './store';
import {mintDeviceToken,verifyDeviceToken} from '../domain/device-token';
import {deviceAudience,pairingAudience,extensionRequestOrigin,deviceCors} from '../domain/device-policy';
import {independentRuntime} from '@/lib/server/identity';
import {pairedAccountAllowed} from '../auth/policy';
import {pairedExtensionOrigin,SAFARI_EXTENSION_ID} from '../../shared/extension-identity.mjs';
export function deviceOrigin(r:Request){return extensionRequestOrigin(r,deviceAudience(r,environment().ORBIT_APP_ORIGIN,independentRuntime));}
export function assertPairingRequest(r:Request){return pairingAudience(r,environment().ORBIT_APP_ORIGIN,independentRuntime);}
export function corsDeviceResponse(r:Request,response:Response){return deviceCors(r,response,environment().ORBIT_APP_ORIGIN,independentRuntime);}
export async function deviceOwner(r:Request){
 const audience=deviceAudience(r,environment().ORBIT_APP_ORIGIN,independentRuntime);
 const secret=environment().CREDENTIAL_KEY;if(!secret)throw new Error('Secure device pairing is unavailable.');
 const token=r.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];if(!token)throw new Error('Pair this extension once from your signed-in Orbit page.');
 const c=await verifyDeviceToken(secret,token,audience,deviceOrigin(r));
 if(independentRuntime&&!pairedAccountAllowed(c.owner,environment()))throw new Error('This account no longer has workspace access.');
 const s=await load(c.owner);if(!s._extensionDevices?.some(d=>d.id===c.device&&d.extensionId===c.extensionId&&d.expiresAt===c.expiresAt))throw new Error('Device pairing was revoked. Pair again.');return c.owner;
}
export async function pairDevice(owner:string,r:Request,extensionId:string,extensionOrigin?:string){
 const audience=assertPairingRequest(r);
 const boundOrigin=pairedExtensionOrigin(extensionId,extensionOrigin);
 if(independentRuntime&&!pairedAccountAllowed(owner,environment()))throw new Error('This account does not have workspace access.');
 const secret=environment().CREDENTIAL_KEY;if(!secret)throw new Error('Secure device pairing is unavailable.');
 let device=crypto.randomUUID(),expiresAt=Date.now()+30*86400000;
 for(let i=0;i<3;i++){
  const s=await load(owner),revision=s.revision;
  // Safari can deliver overlapping pair actions. The second must not revoke
  // the first response in flight. Reuse only the exact validated installation
  // while its stored grant exists; explicit revocation still removes it.
  const existing=extensionId===SAFARI_EXTENSION_ID?s._extensionDevices?.find(d=>d.extensionId===extensionId&&d.extensionOrigin===boundOrigin&&d.expiresAt>Date.now()):undefined;
  if(existing){device=existing.id;expiresAt=existing.expiresAt;break;}
  s._extensionDevices=(s._extensionDevices||[]).filter(d=>d.extensionId!==extensionId&&d.expiresAt>Date.now()).slice(-9);
  s._extensionDevices.push({id:device,extensionId,expiresAt,...(extensionId===SAFARI_EXTENSION_ID?{extensionOrigin:boundOrigin}:{})});
  try{await save(owner,s,revision,'Pair extension device');break;}catch(e){if(!(e instanceof Conflict)||i===2)throw e;}
 }
 return {direct:true,deviceId:device,token:await mintDeviceToken(secret,{owner,device,extensionId,...(!boundOrigin.startsWith('chrome-extension:')?{extensionOrigin:boundOrigin}:{}),expiresAt,audience}),expiresAt};
}
