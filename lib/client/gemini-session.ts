'use client';

import {useSyncExternalStore} from 'react';

const keyHeader='X-Orbit-Gemini-Key';
const listeners=new Set<()=>void>();
let sessionKey='';
let generation=0;

function setSessionKey(value:string) {
 if(value===sessionKey)return;
 sessionKey=value;
 for(const listener of listeners)listener();
}

export function forgetGeminiSession() {
 generation++;
 setSessionKey('');
}

if(typeof window!=='undefined')window.addEventListener('pagehide',forgetGeminiSession);

function subscribe(listener:()=>void) {
 listeners.add(listener);
 return ()=>{listeners.delete(listener);};
}

export function useGeminiSession() {
 return useSyncExternalStore(subscribe,()=>Boolean(sessionKey),()=>false);
}

export function geminiSessionHeaders():Record<string,string> {
 return sessionKey?{[keyHeader]:sessionKey}:{};
}

/** Check the proposed key separately. The caller can reject an outdated result. */
export async function verifyGeminiSession(key:string,revision:number,signal:AbortSignal) {
 const verificationGeneration=generation;
 const response=await fetch('/api/integrations',{
  method:'POST',
  headers:{'Content-Type':'application/json',[keyHeader]:key},
  body:JSON.stringify({provider:'gemini',action:'configure',revision}),
  cache:'no-store',
  redirect:'error',
  signal,
 });
 if(!response.ok) {
  throw new Error(response.status===429?'Gemini is limiting requests. Wait a moment and try again.':
   'Gemini could not verify this key. Check the key and its model access.');
 }
 const result:unknown=await response.json();
 if(!result||typeof result!=='object'||!('ok' in result)||result.ok!==true) {
  throw new Error('Key verification could not be confirmed. Try again.');
 }
 return ()=>{
  if(signal.aborted||verificationGeneration!==generation)return false;
  generation++;
  setSessionKey(key);
  return true;
 };
}
