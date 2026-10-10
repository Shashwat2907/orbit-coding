import {z} from 'zod';
const configSchema=z.object({url:z.string().url().refine(value=>new URL(value).protocol==='https:','Supabase requires HTTPS'),publishableKey:z.string().min(20)});
export function supabaseConfig(env:Record<string,string|undefined>){return configSchema.parse({url:env.NEXT_PUBLIC_SUPABASE_URL,publishableKey:env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY});}
