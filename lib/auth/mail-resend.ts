import type {MailDelivery} from './mail-outbox.ts';

export function resendAuthMailSender(
 {apiKey,from}:{apiKey:string;from:string},
 signal:AbortSignal,
 request:typeof fetch=fetch,
){
 return async(mail:MailDelivery,jobId:string)=>{
  const response=await request('https://api.resend.com/emails',{
   method:'POST',
   headers:{
    Authorization:'Bearer '+apiKey,
    'Content-Type':'application/json',
    'Idempotency-Key':'orbit-auth/'+jobId,
   },
   body:JSON.stringify({from:'Orbit <'+from+'>',to:[mail.to],subject:mail.subject,text:mail.text}),
   redirect:'error',
   signal:AbortSignal.any([signal,AbortSignal.timeout(10_000)]),
  });
  await response.body?.cancel().catch(()=>{});
  if(!response.ok)throw new Error('Authentication email delivery is unavailable.');
 };
}
