import {type createSelfHostedAuth, selfHostedUserAllowed} from './self-hosted-core.ts';
import {configuredOrigin, safeReturnPath, sameOriginWrite} from './policy.ts';
type Auth = ReturnType<typeof createSelfHostedAuth>;
type Env = Record<string, string | undefined>;
const privateHeaders = {'Cache-Control': 'private, no-store', 'Pragma': 'no-cache', 'Expires': '0', 'Referrer-Policy': 'no-referrer'};

function redirect(location: string, cookies: string[] = []) {
  const headers = new Headers({...privateHeaders, Location: location});
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(null, {status: 303, headers});
}
/** Retain only credentials/cookies needed by Better Auth, never caller IP headers. */
export function selfHostedRequest(origin: string, path: string, request: Request, body?: object) {
  const headers = new Headers({origin, 'x-orbit-auth-client': '127.0.0.1'});
  const cookie = request.headers.get('cookie'); if (cookie) headers.set('cookie', cookie);
  if (body) headers.set('content-type', 'application/json');
  return new Request(origin + '/api/auth' + path, {method: body ? 'POST' : 'GET', headers, ...(body ? {body: JSON.stringify(body)} : {})});
}

/** Existing form UI; credentials still go through Better Auth's HTTP rate limiter. */
export async function selfHostedSessionForm(request: Request, env: Env, getAuth: () => Promise<Auth>) {
  const origin = configuredOrigin(env.ORBIT_APP_ORIGIN);
  if (!sameOriginWrite(request, origin)) return new Response('Request origin rejected.', {status: 403, headers: privateHeaders});
  if (Number(request.headers.get('content-length')) > 8192) return new Response('Form too large.', {status: 413, headers: privateHeaders});
  const raw = await request.text();
  if (raw.length > 8192) return new Response('Form too large.', {status: 413, headers: privateHeaders});
  const form = new URLSearchParams(raw), destination = safeReturnPath(form.get('return_to'));
  const fail = (error: string, cookies: string[] = []) => redirect(origin + '/signin?error=' + error + '&return_to=' + encodeURIComponent(destination), cookies);
  try {
    const auth = await getAuth();
    if (form.get('action') === 'signout') {
      const result = await auth.handler(selfHostedRequest(origin, '/sign-out', request, {}));
      return fail(result.ok ? 'signed-out' : 'unavailable', result.headers.getSetCookie());
    }
    const email = form.get('email') || '', password = form.get('password') || '';
    if (!email || email.length > 254 || !password || password.length > 1024) return fail('invalid');
    const result = await auth.handler(selfHostedRequest(origin, '/sign-in/email', request, {email, password}));
    if (!result.ok) return fail(result.status === 429 ? 'rate-limited' : result.status >= 500 ? 'unavailable' : 'invalid');
    return redirect(origin + '/auth/complete?return_to=' + encodeURIComponent(destination), result.headers.getSetCookie());
  } catch {return fail('unavailable');}
}

/** Explicitly bounded surface for this private-account checkpoint. */
export async function selfHostedApi(request: Request, env: Env, getAuth: () => Promise<Auth>) {
  const origin = configuredOrigin(env.ORBIT_APP_ORIGIN), path = new URL(request.url).pathname;
  if (request.method !== 'GET' || !['/api/auth/ok', '/api/auth/get-session'].includes(path)) {
    return new Response(null, {status: 404, headers: privateHeaders});
  }
  try {
    const result = await (await getAuth()).handler(selfHostedRequest(origin, path.slice('/api/auth'.length), request));
    if (result.status >= 500) return Response.json({error: 'Sign-in is temporarily unavailable.'}, {status: 503, headers: privateHeaders});
    if (path === '/api/auth/get-session' && result.ok) {
      const session: unknown = await result.clone().json();
      if (session && (typeof session !== 'object' || !('user' in session) || !selfHostedUserAllowed(session.user, env))) return Response.json(null, {headers: privateHeaders});
    }
    for (const [key, value] of Object.entries(privateHeaders)) result.headers.set(key, value);
    return result;
  } catch {return Response.json({error: 'Sign-in is temporarily unavailable.'}, {status: 503, headers: privateHeaders});}
}
