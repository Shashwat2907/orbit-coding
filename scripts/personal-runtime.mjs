import {spawn} from 'node:child_process';
import {isAbsolute, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkPrivateDatabaseTarget} from '../lib/auth/database-target.mjs';

const closedFlags=['ORBIT_PUBLIC_SIGNUP_ENABLED','ORBIT_EMAIL_SIGNUP_ENABLED','ORBIT_GITHUB_LOGIN_ENABLED','ORBIT_AUTH_MAIL_WORKER_ENABLED'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Explicit opt-in only. This never edits configuration, provisions an account or migrates data. */
export function personalConfiguration(input,{currentAuth=false}={}){
 const env={...input};
 if(currentAuth)throw new Error('The managed-backend startup path is retired. Configure Orbit’s own authentication and database.');
 if(env.ORBIT_AUTH_PROVIDER!=='self-hosted'||!['filesystem','postgres'].includes(env.ORBIT_OBJECT_STORAGE))throw new Error('Personal startup requires Orbit’s own authentication and private database storage.');
 for(const key of closedFlags){
  if(env[key]&&env[key]!=='0')throw new Error('Public signup, OAuth and email delivery must be disabled for personal startup.');
  env[key]='0';
 }
 const owner=(env.ORBIT_ALLOWED_USER_IDS||'').trim();
 if(!uuid.test(owner)||(env.ORBIT_WORKER_USER_IDS||'').trim()!==owner)throw new Error('Allow exactly one existing owner UUID, with the same UUID in the worker configuration.');
 if(env.ORBIT_WORKER_ENABLED!=='1')throw new Error('Enable the personal worker only after migration and recovery acceptance.');
 env.ORBIT_ALLOWED_USER_IDS=owner;env.ORBIT_WORKER_USER_IDS=owner;
 const pool=Number(env.ORBIT_DATABASE_POOL_SIZE||2),interval=Number(env.ORBIT_WORKER_INTERVAL_SECONDS||60);
 if(!Number.isInteger(pool)||pool<1||pool>2)throw new Error('Personal startup allows one or two learning-database connections per process.');
 if(!Number.isInteger(interval)||interval<60||interval>3600)throw new Error('Personal processing interval must be between 60 and 3600 seconds.');
 if(env.ORBIT_MANAGED_DATABASE_HOST&&interval<1200)throw new Error('Managed personal databases require at least 1200 seconds between background polls to allow idle sleep.');
 env.ORBIT_DATABASE_POOL_SIZE=String(pool);env.ORBIT_WORKER_INTERVAL_SECONDS=String(interval);
 let origin,database,auth;
 try{origin=new URL(env.ORBIT_APP_ORIGIN);database=new URL(env.ORBIT_DATABASE_URL);auth=new URL(env.ORBIT_AUTH_DATABASE_URL);}catch{throw new Error('Set the explicit app origin and both private database connections.');}
 if(origin.username||origin.password||origin.search||origin.hash||origin.pathname!=='/'
  ||!(origin.protocol==='https:'||(origin.protocol==='http:'&&['localhost','127.0.0.1'].includes(origin.hostname)&&origin.port==='5173')))throw new Error('Use localhost:5173 for local Orbit, or an explicit HTTPS origin behind a local reverse proxy.');
 for(const [url,role] of [[database,/^orbit_app$/],[auth,/^orbit_auth_app$/]]){
  if(!['postgres:','postgresql:'].includes(url.protocol)||!url.password||!role.test(decodeURIComponent(url.username))||url.hash
    ||[...url.searchParams.keys()].some(key=>key!=='sslmode')||(url.searchParams.has('sslmode')&&url.searchParams.get('sslmode')!=='verify-full'))throw new Error('Personal startup needs separate restricted database logins with verified TLS.');
  checkPrivateDatabaseTarget(url,env);
 }
 if(database.hostname!==auth.hostname||(database.port||'5432')!==(auth.port||'5432')||database.pathname!==auth.pathname||database.pathname==='/')throw new Error('Personal startup uses one PostgreSQL database for learning and authentication.');
 if(!env.CREDENTIAL_KEY||Buffer.from(env.CREDENTIAL_KEY,'base64').length!==32||!env.ORBIT_AUTH_SECRET||env.ORBIT_AUTH_SECRET.length<32||env.ORBIT_AUTH_SECRET.length>1024||env.ORBIT_AUTH_SECRET===env.CREDENTIAL_KEY)throw new Error('Preserve the workspace encryption key and configure a separate authentication secret.');
 const directory=env.ORBIT_OBJECT_DIRECTORY||'';
 if(env.ORBIT_OBJECT_STORAGE==='filesystem'&&(!isAbsolute(directory)||resolve(directory)==='/'||resolve(directory)===resolve('public')||resolve(directory).startsWith(resolve('public')+'/')))throw new Error('Personal files need an absolute private directory outside public assets.');
 // Historical provider settings cannot become an availability fallback.
 for(const key of Object.keys(env))if(key.includes('SUPABASE'))delete env[key];
 return {...env,ORBIT_RUNTIME:'standalone',NEXT_TELEMETRY_DISABLED:'1'};
}

/** Stop the entire personal app if either service exits. Do not silently leave sync dead. */
export function supervisePersonalProcesses(commands,{env=process.env,cwd=process.cwd(),stdio='inherit',signal,shutdownMs=15000}={}){
 return new Promise(resolveResult=>{
  const children=new Set();let stopping=false,result=0,timer;
  function finish(){if(children.size)return;clearTimeout(timer);signal?.removeEventListener('abort',abort);resolveResult(result);}
  function stop(code){
   if(stopping)return;stopping=true;result=code;
   for(const child of children)child.kill('SIGTERM');
   timer=setTimeout(()=>{for(const child of children)child.kill('SIGKILL');},shutdownMs);timer.unref();finish();
  }
  function abort(){stop(0);}
  if(signal?.aborted){resolveResult(0);return;}
  signal?.addEventListener('abort',abort,{once:true});
  for(const command of commands){
   const child=spawn(command[0],command.slice(1),{env,cwd,stdio});children.add(child);
   child.once('error',()=>{children.delete(child);stop(1);finish();});
   child.once('exit',()=>{children.delete(child);if(!stopping)stop(1);finish();});
  }
  if(!commands.length)finish();
 });
}

async function main(){
 const args=process.argv.slice(2);
 if(new Set(args).size!==args.length||args.some(arg=>arg!=='--check'))throw new Error('Use --check, or no arguments to start the independently owned service.');
 const env=personalConfiguration(process.env);
 if(args.includes('--check')){
  console.log('Personal configuration is valid: one owner, one database, private files, bounded worker; public signup and email are off. No connections or data changes were made.');return;
 }
 const controller=new AbortController();
 const stop=()=>controller.abort();process.once('SIGINT',stop);process.once('SIGTERM',stop);
 try{
  // Existing worker preflight verifies real schema, roles and filesystem permissions.
  const preflight=spawn(process.execPath,['.worker/main.mjs','--check'],{env,stdio:'inherit'});
  const abort=()=>preflight.kill('SIGTERM');controller.signal.addEventListener('abort',abort,{once:true});
  let timedOut=false;
  const timer=setTimeout(()=>{timedOut=true;preflight.kill('SIGKILL');},30000);
  const code=await new Promise(done=>{preflight.once('error',()=>done(1));preflight.once('exit',code=>done(code??1));});
  clearTimeout(timer);controller.signal.removeEventListener('abort',abort);
  if(controller.signal.aborted)return;
  if(code!==0||timedOut)throw new Error('Personal storage preflight did not pass. Web and background processing were not started.');
  console.log('Starting personal Orbit on port 5173 and its single-owner worker. Both stop if either service exits.');
  process.exitCode=await supervisePersonalProcesses([
   [process.execPath,'node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','5173'],
   [process.execPath,'.worker/main.mjs'],
  ],{env,signal:controller.signal});
 }finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(error=>{console.error(error instanceof Error?error.message:'Personal startup failed.');process.exitCode=1;});
