import {authProvider} from '@/lib/auth/provider';
import {selfHostedAuth} from '@/lib/auth/self-hosted-node';
import {selfHostedApi} from '@/lib/auth/self-hosted-http';
export const runtime = 'nodejs';
export async function GET(request: Request) {
  if (authProvider(process.env) !== 'self-hosted') return new Response(null, {status: 404});
  return selfHostedApi(request, process.env, selfHostedAuth);
}
export const POST = GET;
