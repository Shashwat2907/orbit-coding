import {z} from 'zod';
import type {Workspace} from './types';
export type HandleProvider='leetcode'|'codeforces'|'github';
export const handleProvider=(provider:string):provider is HandleProvider=>['leetcode','codeforces','github'].includes(provider);
export const providerHandle=z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9][A-Za-z0-9_.-]*$/);
export function setProviderHandle(state:Workspace,provider:HandleProvider,input:string) {
  const value=providerHandle.parse(input),current=state.identity?.handles[provider];
  const history=provider==='github'?state.development?.length:state.attempts.some(a=>a.provider===provider);
  if(current&&current.toLowerCase()!==value.toLowerCase()&&history)throw new Error('This workspace already has activity for its connected account. Use a separate workspace for another account.');
  state.identity??={name:'Your workspace',username:'',handles:{}};
  state.identity.handles[provider]=value;
  const connection=state.connections.find(c=>c.id===provider);
  if(connection&&provider!=='github'&&current?.toLowerCase()!==value.toLowerCase()){
    delete connection.submissionCheck;
    delete connection.profileUpdatedAt;
    if(current){
      delete connection.data;
      delete connection.stats;
      delete connection.lastSync;
      delete connection.nextSync;
      delete connection.syncFailures;
      connection.status='partial';
      connection.message='Account linked. Refresh to check activity.';
    }
  }
}

export function providerProfileUrl(provider:HandleProvider,handle:string|undefined):string|undefined {
  const parsed=providerHandle.safeParse(handle);if(!parsed.success)return;
  const prefix={leetcode:'https://leetcode.com/u/',codeforces:'https://codeforces.com/profile/',github:'https://github.com/'}[provider];
  return prefix+encodeURIComponent(parsed.data)+(provider==='leetcode'?'/':'');
}
