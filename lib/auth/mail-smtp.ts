import nodemailer from 'nodemailer';
import {authMailConfiguration} from './mail-config.ts';
import type {MailDelivery} from './mail-outbox.ts';
export function smtpAuthMailSender(env:Record<string,string|undefined>,signal?:AbortSignal){
 const config=authMailConfiguration(env);
 const transport=nodemailer.createTransport({host:config.host,port:config.port,secure:config.secure,requireTLS:true,
  auth:{user:config.user,pass:config.password},tls:{rejectUnauthorized:true,minVersion:'TLSv1.2',...(config.ca?{ca:config.ca}:{})},
  connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000,logger:false,debug:false,
  disableFileAccess:true,disableUrlAccess:true});
 return async(mail:MailDelivery)=>{
  signal?.throwIfAborted();const stop=()=>transport.close();signal?.addEventListener('abort',stop,{once:true});
  try{
   const result=await transport.sendMail({from:{name:'Orbit',address:config.from},to:[{address:mail.to,name:''}],subject:mail.subject,text:mail.text});
   if(!result.accepted.some((address:string|{address:string})=>(typeof address==='string'?address:address.address)===mail.to))throw new Error('Not accepted.');
  }catch{throw new Error('Authentication email delivery is unavailable.');}
  finally{signal?.removeEventListener('abort',stop);}
 };
}
