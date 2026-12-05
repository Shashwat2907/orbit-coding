// Test-only Auth transport. Loaded explicitly by the verification child process;
// never imported by application code. It cannot contact a real identity provider.
if(process.env.ORBIT_AUTH_FIXTURE!=='1')throw new Error('Auth fixture requires explicit test mode.');
const alice='00000000-0000-4000-8000-000000000001';
const bob='00000000-0000-4000-8000-000000000002';
const users=new Map([['alice@fixture.invalid',alice],['bob@fixture.invalid',bob]]);
const challenges=new Map();
const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
const tokens=new Map();
function session(email){
 const id=users.get(email),exp=Math.floor(Date.now()/1000)+3600;
 const access_token=[encode({alg:'HS256',typ:'JWT'}),encode({sub:id,email,exp,iat:exp-3600,role:'authenticated',iss:'https://auth-fixture.invalid/auth/v1'}),'dGVzdC1vbmx5'].join('.');
 const user={id,email,aud:'authenticated',role:'authenticated',is_anonymous:false,created_at:'2026-10-01T00:00:00Z',app_metadata:{},user_metadata:{owner:alice},email_confirmed_at:'2026-10-01T00:00:00Z'};
 tokens.set(access_token,user);
 return {access_token,refresh_token:email,token_type:'bearer',expires_in:3600,expires_at:exp,user};
}
globalThis.fetch=async(input,init)=>{
 const request=new Request(input,init),url=new URL(request.url);
 if(url.origin!=='https://auth-fixture.invalid')throw new Error('Unexpected network in isolated Auth test.');
 if(url.pathname==='/auth/v1/token'){
  const body=await request.json();
  if(body.auth_code){
   const saved=challenges.get(body.auth_code);
   if(!saved||!body.code_verifier)return Response.json({error:'invalid_grant'},{status:400});
   const crypto=await import('node:crypto');
   if(crypto.createHash('sha256').update(body.code_verifier).digest('base64url')!==saved.challenge)return Response.json({error:'invalid_grant'},{status:400});
   challenges.delete(body.auth_code);return Response.json(session(saved.email));
  }
  const email=body.email||body.refresh_token;
  if(users.has(email)&&(body.password==='fixture-only'||body.refresh_token))return Response.json(session(email));
  return Response.json({error:'invalid_grant',error_description:'Invalid login credentials'},{status:400});
 }
 if(url.pathname==='/auth/v1/signup'){
  const body=await request.json();
  if(!body.code_challenge||body.password.length<12)throw new Error('Signup fixture requires PKCE and a strong password.');
  const id='00000000-0000-4000-8000-000000000003';users.set(body.email,id);challenges.set('signup-fixture',{email:body.email,challenge:body.code_challenge});
  return Response.json({id,email:body.email,is_anonymous:false,created_at:'2026-10-20T00:00:00Z',app_metadata:{},user_metadata:{}});
 }
 if(url.pathname==='/auth/v1/recover'){
  const body=await request.json();challenges.set('recovery-fixture',{email:body.email,challenge:body.code_challenge});return Response.json({});
 }
 const token=request.headers.get('authorization')?.replace(/^Bearer /,'');
 if(url.pathname==='/auth/v1/user'){
  if(request.method==='PUT'){const body=await request.json();if(!body.password||body.password.length<12)throw new Error('Invalid fixture password update.');}
  return tokens.has(token)?Response.json(tokens.get(token)):Response.json({message:'Invalid token'},{status:401});
 }
 if(url.pathname==='/auth/v1/logout'){tokens.delete(token);return new Response(null,{status:204});}
 throw new Error('Unexpected Auth fixture path: '+url.pathname);
};
