import {environment,load,save,Conflict} from './store';
import {mintDeviceToken,verifyDeviceToken} from '../domain/device-token';
export function localDeviceHost(r:Request){return ['localhost','127.0.0.1'].includes(new URL(r.url).hostname);}
export function deviceOrigin(r:Request){return r.headers.get('origin')||(localDeviceHost(r)?r.headers.get('x-orbit-preview-device-origin'):null);}
export async function deviceOwner(r:Request){
 if(!localDeviceHost(r))throw new Error('Direct device access is not deployed on this private hosting origin.');
 const secret=environment().CREDENTIAL_KEY;if(!secret)throw new Error('Secure device pairing is unavailable.');
 const token=r.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];if(!token)throw new Error('Pair this extension once from your signed-in Orbit page.');
 const c=await verifyDeviceToken(secret,token,new URL(r.url).origin,deviceOrigin(r));
 const s=await load(c.owner);if(!s._extensionDevices?.some(d=>d.id===c.device&&d.extensionId===c.extensionId&&d.expiresAt===c.expiresAt))throw new Error('Device pairing was revoked. Pair again.');return c.owner;
}
export async function pairDevice(owner:string,r:Request,extensionId:string){
 if(!localDeviceHost(r))return {direct:false,reason:'Private Sites needs a separately deployed authenticated device API before tab-free synchronization is available.'};
 const secret=environment().CREDENTIAL_KEY;if(!secret)throw new Error('Secure device pairing is unavailable.');
 const device=crypto.randomUUID(),expiresAt=Date.now()+30*86400000;
 for(let i=0;i<3;i++){const s=await load(owner),revision=s.revision;s._extensionDevices=(s._extensionDevices||[]).filter(d=>d.extensionId!==extensionId&&d.expiresAt>Date.now()).slice(-9);s._extensionDevices.push({id:device,extensionId,expiresAt});try{await save(owner,s,revision,'Pair extension device');break;}catch(e){if(!(e instanceof Conflict)||i===2)throw e;}}
 return {direct:true,deviceId:device,token:await mintDeviceToken(secret,{owner,device,extensionId,expiresAt,audience:new URL(r.url).origin}),expiresAt};
}
