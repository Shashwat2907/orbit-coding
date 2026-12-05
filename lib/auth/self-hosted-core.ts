import {betterAuth,getCurrentAdapter,APIError, type BetterAuthOptions,type BetterAuthPlugin} from 'better-auth';
import {configuredOrigin, workspaceUserAllowed,publicSignupEnabled,privateUserAllowed} from './policy.ts';
import {selfHostedEmailAvailable,selfHostedPasswordRecoveryAvailable} from './mail-config.ts';
import {authMailLifetime,type AuthMail} from './mail-outbox.ts';
import {verifyOrbitPassword} from './passwords.ts';

type Env = Record<string, string | undefined>;
const mailPlugin={id:'orbit-auth-mail',
 // These callbacks enqueue durable SQL, not external delivery. The library's
 // default background helper logs-and-swallows failures; an enqueue failure must
 // instead fail the request and roll back signup. SMTP stays in its own worker.
 init:()=>({context:{runInBackgroundOrAwait:async(task:unknown):Promise<void>=>{await task;}}}),
 schema:{mailOutbox:{fields:{
 payload:{type:'json',required:false},status:{type:'string',required:true,defaultValue:'pending'},
 attempts:{type:'number',required:true,defaultValue:0},nextAt:{type:'date',required:true,defaultValue:()=>new Date()},
 expiresAt:{type:'date',required:true},claim:{type:'string',required:false},claimedUntil:{type:'date',required:false},
 createdAt:{type:'date',required:true,defaultValue:()=>new Date()},sentAt:{type:'date',required:false},
}}}} satisfies BetterAuthPlugin;
export function selfHostedAuthConfiguration(env: Env) {
  const origin = configuredOrigin(env.ORBIT_APP_ORIGIN);
  const secret = env.ORBIT_AUTH_SECRET || '';
  if (secret.length < 32 || secret.length > 1024) throw new Error('A separate self-hosted authentication secret is required (at least 32 random characters).');
  if (secret === env.CREDENTIAL_KEY) throw new Error('Authentication and workspace encryption must use different secrets.');
  return {origin, secret};
}

/** No Next imports: the same configuration can be tested against disposable SQL. */
export function createSelfHostedAuth(env: Env, database: BetterAuthOptions['database']) {
  const {origin, secret} = selfHostedAuthConfiguration(env);
  const mailReady=selfHostedEmailAvailable(env);
  const canEmail=(id:string)=>publicSignupEnabled(env)||privateUserAllowed(id,env.ORBIT_ALLOWED_USER_IDS);
  async function enqueueMail(mail:AuthMail):Promise<void>{
    // Join Better Auth's current transaction. A second pool connection could
    // deadlock concurrent signups or commit mail before its user is committed.
    try{
      const adapter=await getCurrentAdapter((await auth.$context).adapter);
      await adapter.create({model:'mailOutbox',data:{payload:mail,expiresAt:new Date(Date.now()+authMailLifetime[mail.kind]*1000)}});
    }catch{throw new APIError('SERVICE_UNAVAILABLE',{message:'Authentication email could not be queued.'});}
  }
  const auth=betterAuth({
    appName: 'Orbit', baseURL: origin, basePath: '/api/auth', secret, database,
    trustedOrigins: [origin], telemetry: {enabled: false}, logger: {disabled: true},onAPIError:{throw:true},
    emailAndPassword: {enabled: true, disableSignUp: !(mailReady&&publicSignupEnabled(env)), requireEmailVerification: true,
      password:{verify:verifyOrbitPassword},
      autoSignIn:false,minPasswordLength: 12, maxPasswordLength: 1024,revokeSessionsOnPasswordReset:true,resetPasswordTokenExpiresIn:authMailLifetime.reset,
      ...(selfHostedPasswordRecoveryAvailable(env)?{sendResetPassword:async({user,token})=>{if(selfHostedUserAllowed(user,env))await enqueueMail({kind:'reset',userId:user.id,email:user.email,token});}}:{}),
    },
    ...(mailReady?{emailVerification:{sendOnSignUp:true,sendOnSignIn:true,autoSignInAfterVerification:false,expiresIn:authMailLifetime.verify,
      sendVerificationEmail:async({user,token})=>{if(canEmail(user.id))await enqueueMail({kind:'verify',userId:user.id,email:user.email,token});}}}:{}),
    plugins:[mailPlugin],
    // Do not reassign existing learning records by matching an email address.
    account: {accountLinking: {enabled: false}},
    session: {expiresIn: 7 * 24 * 60 * 60, disableSessionRefresh: true, cookieCache: {enabled: false}},
    advanced: {
      database: {generateId: 'uuid'}, cookiePrefix: 'orbit-auth', useSecureCookies: origin.startsWith('https:'),
      defaultCookieAttributes: {httpOnly: true, sameSite: 'lax', path: '/'},
      // Only our HTTP boundary supplies this header; browser headers are removed.
      // Until a trusted proxy is configured, sign-in has one conservative shared bucket.
      ipAddress: {ipAddressHeaders: ['x-orbit-auth-client']},
    },
    rateLimit: {enabled: true, storage: 'database', window: 60, max: 100,
      customRules: {'/sign-in/email': {window: 60, max: 10},'/sign-up/email':{window:60,max:5},'/request-password-reset':{window:60,max:5},'/send-verification-email':{window:60,max:5}}},
    databaseHooks: {session: {create: {before: async (value, context) => {
      // Recheck the stored verified identity before issuing a session. Never
      // substitute form fields or the public-signup setting for verification.
      const member = await context?.context.internalAdapter.findUserById(value.userId);
      if (!member || !selfHostedUserAllowed(member, env)) return false;
      return {data: value};
    }}}},
  });
  return auth;
}

export function selfHostedUserAllowed(user: unknown, env: Env) {
  if (!user || typeof user !== 'object' || !('id' in user) || typeof user.id !== 'string'
    || !('emailVerified' in user) || user.emailVerified !== true) return false;
  return workspaceUserAllowed({id: user.id, email_confirmed_at: 'verified'}, env);
}
