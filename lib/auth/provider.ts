import {selfHostedEmailAvailable,selfHostedPasswordRecoveryAvailable} from './mail-config.ts';
/** A provider switch is a planned migration, never an availability fallback. */
export function authProvider(env: Record<string, string | undefined>) {
  const provider = env.ORBIT_AUTH_PROVIDER || 'supabase';
  if (provider !== 'supabase' && provider !== 'self-hosted') throw new Error('Unknown Orbit authentication provider.');
  return provider;
}

// Email readiness is separate from OAuth; never route own-provider users through
// Supabase because an unrelated public feature flag is set.
export function publicAuthFlowsAvailable(env: Record<string, string | undefined>) {
  return authProvider(env) === 'supabase' || selfHostedEmailAvailable(env);
}
export function passwordRecoveryAvailable(env: Record<string,string|undefined>) {
 return authProvider(env)==='self-hosted'?selfHostedPasswordRecoveryAvailable(env):env.ORBIT_EMAIL_SIGNUP_ENABLED==='1';
}

export function githubAuthAvailable(env:Record<string,string|undefined>){return authProvider(env)==='supabase';}
