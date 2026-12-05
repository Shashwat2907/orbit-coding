const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function publicSignupEnabled(env:Record<string,string|undefined>){return env.ORBIT_PUBLIC_SIGNUP_ENABLED==='1';}
export function workspaceUserAllowed(user:{id:string;is_anonymous?:boolean;email_confirmed_at?:string|null},env:Record<string,string|undefined>){
  if(user.is_anonymous||!uuid.test(user.id))return false;
  return privateUserAllowed(user.id,env.ORBIT_ALLOWED_USER_IDS)||(publicSignupEnabled(env)&&Boolean(user.email_confirmed_at));
}
// Only use after verifying a server-signed device grant or a verified web user.
export function pairedAccountAllowed(owner:string,env:Record<string,string|undefined>){return uuid.test(owner)&&(publicSignupEnabled(env)||privateUserAllowed(owner,env.ORBIT_ALLOWED_USER_IDS));}

export function privateUserAllowed(userId:string, allowedIds:string|undefined):boolean {
  return uuid.test(userId) && (allowedIds||'').split(',').map(id=>id.trim()).filter(id=>uuid.test(id)).includes(userId);
}

export function safeReturnPath(value:string|null|undefined):string {
  if(!value || !value.startsWith('/') || value.startsWith('//') || /[\\\r\n]/.test(value)) return '/';
  const url=new URL(value,'https://orbit.invalid');
  if(url.origin!=='https://orbit.invalid' || /^\/(?:auth|signin|signin-with-chatgpt|signout-with-chatgpt|callback)(?:\/|$)/.test(url.pathname)) return '/';
  return url.pathname+url.search+url.hash;
}

export function configuredOrigin(value:string|undefined):string {
  if(!value) throw new Error('ORBIT_APP_ORIGIN is required.');
  const url=new URL(value);
  const local=['localhost','127.0.0.1'].includes(url.hostname);
  if((url.protocol!=='https:' && !(local&&url.protocol==='http:')) || url.username || url.password || url.pathname!=='/' || url.search || url.hash) throw new Error('ORBIT_APP_ORIGIN must be an HTTPS origin (HTTP is allowed for localhost).');
  return url.origin;
}

// Never derive a credential redirect from a forwarded Host header.
export function sameOriginWrite(request:Request, origin:string):boolean {
  return request.headers.get('origin')===origin && request.headers.get('sec-fetch-site')!=='cross-site';
}

/** Normalize the two loopback names before rendering credential forms, never on POST. */
export function canonicalLocalAuthUrl(request:Request,origin:string):string|null {
  if(request.method!=='GET')return null;
  const actual=new URL(request.url),configured=new URL(origin),loopback=new Set(['localhost','127.0.0.1']);
  // Next can normalize request.url to localhost in development. Host is used
  // only for this fixed-destination GET redirect, never to authorize a POST.
  const host=request.headers.get('host');
  if(host){try{actual.host=new URL(actual.protocol+'//'+host).host;}catch{return null;}}
  if(!['/signin','/signup','/forgot-password','/reset-password','/start','/setup/verify'].includes(actual.pathname)||actual.origin===origin
    ||!loopback.has(actual.hostname)||!loopback.has(configured.hostname)||actual.port!==configured.port
    ||actual.protocol!==configured.protocol||actual.username||actual.password)return null;
  return new URL(actual.pathname+actual.search,origin).href;
}
