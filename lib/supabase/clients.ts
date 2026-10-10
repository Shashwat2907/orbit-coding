import {createBrowserClient,createServerClient,type CookieMethodsServer} from '@supabase/ssr';
import type {Database} from '../../db/supabase.types';
import {supabaseConfig} from './config.ts';

// Independent deployment only. Do not mix this identity with Sites authentication.
export function browserDatabase(env:Record<string,string|undefined>){const cfg=supabaseConfig(env);return createBrowserClient<Database>(cfg.url,cfg.publishableKey);}
// The request owner supplies cookie access; refreshed cookies and cache headers
// from setAll must be attached to that response, including redirects.
export function requestDatabase(env:Record<string,string|undefined>,cookies:CookieMethodsServer){const cfg=supabaseConfig(env);return createServerClient<Database>(cfg.url,cfg.publishableKey,{cookies});}
