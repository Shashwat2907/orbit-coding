// Legacy preview adapter. Native Next builds replace this module at build time.
import {env} from 'cloudflare:workers';
export type RuntimeEnvironment = Record<string,string|undefined>&{BUCKET?:R2Bucket;DB?:D1Database};
export function environment():RuntimeEnvironment{
  const legacy=env as unknown as RuntimeEnvironment;
  if(legacy.ORBIT_LEGACY_FROZEN==='1')throw new Error('This legacy workspace is frozen after migration. Use the independent Orbit server. The preserved source has not been deleted.');
  return legacy;
}
