import type {RuntimeEnvironment} from './runtime';
// No Cloudflare bindings, Sites secret loader or implicit local database fallback.
// Postgres and object storage are the next migration checkpoint.
export function environment():RuntimeEnvironment{return process.env as RuntimeEnvironment;}
