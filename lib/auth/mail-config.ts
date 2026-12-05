type Env=Record<string,string|undefined>;
const emailAddress=/^[-a-zA-Z0-9.!#$%&'*+/=?^_`{|}~]+@(?:[a-zA-Z0-9.-]+\.)+[a-zA-Z]{2,63}$/;
/** Server configuration only, never credentials supplied by a signup form. */
export function authMailConfiguration(env:Env){
 const host=env.ORBIT_SMTP_HOST||'',port=Number(env.ORBIT_SMTP_PORT||587),security=env.ORBIT_SMTP_SECURITY||'starttls';
 const user=env.ORBIT_SMTP_USER||'',password=env.ORBIT_SMTP_PASSWORD||'',from=env.ORBIT_MAIL_FROM||'';
 const dailyLimit=Number(env.ORBIT_AUTH_MAIL_DAILY_LIMIT||50);
 if(!/^[a-zA-Z0-9.-]{1,253}$/.test(host)||!Number.isInteger(port)||port<1||port>65535
   ||!['tls','starttls'].includes(security)||!user||user.length>254||/[\r\n]/.test(user)
   ||!password||password.length>4096||!Number.isInteger(dailyLimit)||dailyLimit<1||dailyLimit>500
   ||!/^[-a-zA-Z0-9.!#$%&'*+/=?^_`{|}~]+@(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,63}$/.test(from)){
  throw new Error('Verification/recovery email needs a configured TLS SMTP sender.');
 }
 return {host,port,user,password,from,secure:security==='tls',ca:env.ORBIT_SMTP_CA||undefined};
}
function smtpReady(env:Env){
 try{authMailConfiguration(env);return true;}catch{return false;}
}

export function selfHostedEmailAvailable(env:Env){
 return env.ORBIT_EMAIL_SIGNUP_ENABLED==='1'&&env.ORBIT_AUTH_MAIL_WORKER_ENABLED==='1'&&smtpReady(env);
}

export function resendMailConfiguration(env:Env){
 const apiKey=env.RESEND_API_KEY||'',from=env.ORBIT_MAIL_FROM||'onboarding@resend.dev';
 if(!/^re_[a-zA-Z0-9_-]{8,250}$/.test(apiKey)||!emailAddress.test(from))return null;
 return {apiKey,from};
}

export function hostedPasswordRecoveryAvailable(env:Env){
 return env.ORBIT_PASSWORD_RECOVERY_ENABLED==='1'&&(Boolean(resendMailConfiguration(env))||smtpReady(env));
}

export function selfHostedPasswordRecoveryAvailable(env:Env){
 return hostedPasswordRecoveryAvailable(env)||selfHostedEmailAvailable(env);
}
