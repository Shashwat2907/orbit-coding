import {z} from 'zod';
import {configuredOrigin,privateUserAllowed,publicSignupEnabled} from '../auth/policy.ts';
export type WorkerConfiguration={owners:string[];intervalMs:number};
/** Wall-clock allowance for a scheduled single pass, before graceful cleanup. */
export function workerOnceTimeout(env:Record<string,string|undefined>):number {
  return z.coerce.number().int().min(1).max(180).parse(env.ORBIT_WORKER_ONCE_TIMEOUT_SECONDS||120)*1000;
}
export function workerConfiguration(env:Record<string,string|undefined>):WorkerConfiguration {
  if(env.ORBIT_WORKER_ENABLED!=='1')throw new Error('The background worker is disabled. Enable it only after migration acceptance.');
  configuredOrigin(env.ORBIT_APP_ORIGIN);
  const values=(env.ORBIT_WORKER_USER_IDS||'').split(',').map(x=>x.trim()).filter(Boolean);
  const owners=[...new Set(z.array(z.string().guid()).min(publicSignupEnabled(env)?0:1).max(100).parse(values))];
  if(owners.some(id=>!privateUserAllowed(id,env.ORBIT_ALLOWED_USER_IDS)))throw new Error('Worker accounts must belong to the verified private-pilot allowlist.');
  const seconds=z.coerce.number().int().min(15).max(3600).parse(env.ORBIT_WORKER_INTERVAL_SECONDS||60);
  if(env.ORBIT_MANAGED_DATABASE_HOST&&seconds<1200)throw new Error('Managed personal databases require at least 1200 seconds between background polls.');
  if(!env.CREDENTIAL_KEY||Buffer.from(env.CREDENTIAL_KEY,'base64').length!==32)throw new Error('Worker credential encryption is not configured.');
  return {owners,intervalMs:seconds*1000};
}
