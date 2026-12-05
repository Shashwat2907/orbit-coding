import {authProvider} from '../lib/auth/provider.ts';
import {selfHostedEmailAvailable} from '../lib/auth/mail-config.ts';
import {deliverAuthMail,closeSelfHostedAuth} from '../lib/auth/self-hosted-node.ts';

const controller=new AbortController(),stop=()=>controller.abort();
process.once('SIGTERM',stop);process.once('SIGINT',stop);
let deadline:ReturnType<typeof setTimeout>|undefined;
try{
 const args=process.argv.slice(2);if(args.some(arg=>arg!=='--once'))throw new Error('Invalid mail worker mode.');
 if(authProvider(process.env)!=='self-hosted'||process.env.ORBIT_AUTH_MAIL_WORKER_ENABLED!=='1'||!selfHostedEmailAvailable(process.env))throw new Error('Mail worker is not explicitly configured.');
 const once=args.includes('--once');if(once)deadline=setTimeout(()=>controller.abort(),60000);
 do{
  const result=await deliverAuthMail(controller.signal);
  console.log(JSON.stringify({event:'auth-mail.tick',...result}));
  if(once){if(result.retried||result.failed||result.leaseLost||result.quotaLimited)process.exitCode=1;break;}
  await new Promise<void>(resolve=>{
   if(controller.signal.aborted)return resolve();
   const finish=()=>{clearTimeout(timer);controller.signal.removeEventListener('abort',finish);resolve();};
   const timer=setTimeout(finish,30000);controller.signal.addEventListener('abort',finish,{once:true});
  });
 }while(!controller.signal.aborted);
 if(once&&controller.signal.aborted)process.exitCode=1;
}catch{console.error('Orbit authentication mail worker could not complete. Check its private configuration and delivery status.');process.exitCode=1;}
finally{clearTimeout(deadline);process.removeListener('SIGTERM',stop);process.removeListener('SIGINT',stop);await closeSelfHostedAuth();}
