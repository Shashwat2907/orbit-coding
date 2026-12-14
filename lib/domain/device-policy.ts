import {configuredOrigin,sameOriginWrite} from '../auth/policy.ts';
import {firefoxExtensionOrigin,safariExtensionOrigin} from '../../shared/extension-identity.mjs';

const loopback=new Set(['localhost','127.0.0.1']);
/** The operator config supplies the audience; forwarding headers never choose it. */
export function deviceAudience(request:Request,appOrigin:string|undefined,independent:boolean):string {
 const actual=new URL(request.url);
 if(!independent){
  if(!loopback.has(actual.hostname))throw new Error('Hosted device access requires the independent Orbit server.');
  return actual.origin;
 }
 const origin=configuredOrigin(appOrigin),target=new URL(origin),host=request.headers.get('host');
 if(host&&host!==target.host)throw new Error('Device request host does not match Orbit configuration.');
 if(actual.origin===origin)return origin;
 // A TLS-terminating host can pass HTTP to Node. Require the configured Host
 // and HTTPS forwarding; do not accept X-Forwarded-Host as routing authority.
 if(target.protocol==='https:'&&actual.protocol==='http:'&&host===target.host
   &&request.headers.get('x-forwarded-proto')==='https')return origin;
 throw new Error('Device request does not match the configured Orbit origin.');
}
export function pairingAudience(request:Request,appOrigin:string|undefined,independent:boolean):string {
 const origin=deviceAudience(request,appOrigin,independent);
 if(!sameOriginWrite(request,origin))throw new Error('Pair devices from your signed-in Orbit page.');
 return origin;
}
export function extensionRequestOrigin(request:Request,audience:string):string|null {
 // Only the loopback preview adapter may carry the original Origin in a header.
 return request.headers.get('origin')||(loopback.has(new URL(audience).hostname)
   ?request.headers.get('x-orbit-preview-device-origin'):null);
}
export function deviceCors(request:Request,response:Response,appOrigin:string|undefined,independent:boolean):Response {
 let origin:string|null=null;
 try{origin=extensionRequestOrigin(request,deviceAudience(request,appOrigin,independent));}catch{/* Fail closed for another host. */}
 if(origin&&(/^chrome-extension:\/\/[a-p]{32}$/.test(origin)||firefoxExtensionOrigin.test(origin)||safariExtensionOrigin.test(origin))){
  response.headers.set('Access-Control-Allow-Origin',origin);
  response.headers.append('Vary','Origin');
  response.headers.set('Access-Control-Allow-Headers','Authorization,Content-Type,X-Orbit-Owner,X-Orbit-Gemini-Key');
  response.headers.set('Access-Control-Allow-Methods','POST,OPTIONS');
 }
 response.headers.set('Cache-Control','private, no-store');
 return response;
}
