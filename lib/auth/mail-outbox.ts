import {configuredOrigin} from './policy.ts';

export type AuthMail={kind:'verify'|'reset';userId:string;email:string;token:string};
export interface AuthMailSql{query<T>(sql:string,parameters?:unknown[]):Promise<{rows:T[]}>}
export type MailDelivery={to:string;subject:string;text:string};
type Claim={id:string;claim:string;payload:AuthMail;attempts:number};
const ttl={verify:30*60,reset:15*60};
export const authMailLifetime=ttl;
export class AuthMailOutbox{
 private readonly db:AuthMailSql;
 private readonly origin:string;
 private readonly dailyLimit:number;
 constructor(db:AuthMailSql,origin:string,dailyLimit=50){
  configuredOrigin(origin);if(!Number.isInteger(dailyLimit)||dailyLimit<1||dailyLimit>500)throw new Error('Invalid mail delivery limit.');
  this.db=db;this.origin=origin;this.dailyLimit=dailyLimit;
 }
 /** Bounded, leased jobs. Sending is outside SQL transactions; lost SMTP
  * acknowledgements may resend the same link, whose reset token stays single-use. */
 async deliver(send:(mail:MailDelivery,jobId:string)=>Promise<void>,signal:AbortSignal,limit=5){
  if(!Number.isInteger(limit)||limit<1||limit>10)throw new Error('Invalid mail batch limit.');
  let sent=0,retried=0,failed=0,leaseLost=0,quotaLimited=0;
  const expired=await this.db.query(`UPDATE orbit_auth.mail_outbox SET status='failed',payload=NULL,claim=NULL,claimed_until=NULL
   WHERE status IN ('pending','sending') AND expires_at<=clock_timestamp() RETURNING id`);
  failed+=expired.rows.length;
  for(let i=0;i<limit;i++){
   signal.throwIfAborted();
   const row=(await this.db.query<Claim>(`WITH due AS (
    SELECT id FROM orbit_auth.mail_outbox WHERE expires_at>clock_timestamp() AND attempts<5
    AND ((status='pending' AND next_at<=clock_timestamp()) OR (status='sending' AND claimed_until<clock_timestamp()))
    ORDER BY next_at,id FOR UPDATE SKIP LOCKED LIMIT 1)
    UPDATE orbit_auth.mail_outbox m SET status='sending',claim=gen_random_uuid(),claimed_until=clock_timestamp()+interval '90 seconds',attempts=attempts+1
    FROM due WHERE m.id=due.id RETURNING m.id,m.claim,m.payload,m.attempts`)).rows[0];
   if(!row)break;
   // Reserve BEFORE opening SMTP. Failed/uncertain attempts also count, so a
   // restart or a provider error cannot reset the free-sender safety cap.
   const allowance=await this.db.query(`INSERT INTO orbit_auth.mail_delivery_budget(day,used)
    VALUES((clock_timestamp() AT TIME ZONE 'UTC')::date,1)
    ON CONFLICT(day) DO UPDATE SET used=orbit_auth.mail_delivery_budget.used+1
    WHERE orbit_auth.mail_delivery_budget.used<$1 RETURNING used`,[this.dailyLimit]);
   if(!allowance.rows.length){
    await this.db.query(`UPDATE orbit_auth.mail_outbox SET status='failed',payload=NULL,claim=NULL,claimed_until=NULL,attempts=attempts-1 WHERE id=$1 AND claim=$2`,[row.id,row.claim]);
    quotaLimited++;continue;
   }
   try{
    signal.throwIfAborted();
    const link=new URL('/auth/confirm',this.origin);link.searchParams.set('kind',row.payload.kind);link.searchParams.set('token',row.payload.token);
    const verify=row.payload.kind==='verify';
    await send({to:row.payload.email,subject:verify?'Verify your Orbit account':'Reset your Orbit password',
     text:(verify?'Confirm your email to finish creating your Orbit account.':'Use this link to choose a new Orbit password. Existing sessions will be signed out after the change.')
      +'\n\n'+link.href+'\n\nThis link expires '+(ttl[row.payload.kind]/60)+' minutes after it was requested. If you did not request this, ignore this email.'},row.id);
    const completed=await this.db.query(`UPDATE orbit_auth.mail_outbox SET status='sent',payload=NULL,claim=NULL,claimed_until=NULL,sent_at=clock_timestamp()
     WHERE id=$1 AND claim=$2 AND status='sending' RETURNING id`,[row.id,row.claim]);
    if(completed.rows.length)sent++;else leaseLost++;
   }catch{
    const final=row.attempts>=5;
    const updated=await this.db.query(`UPDATE orbit_auth.mail_outbox SET status=$3,payload=CASE WHEN $3='failed' THEN NULL ELSE payload END,
     claim=NULL,claimed_until=NULL,next_at=clock_timestamp()+($4*interval '1 second') WHERE id=$1 AND claim=$2 AND status='sending' RETURNING id`,
     [row.id,row.claim,final?'failed':'pending',Math.min(60*2**(row.attempts-1),900)]);
    if(!updated.rows.length)leaseLost++;else if(final)failed++;else retried++;
   }
  }
  // Keep counts briefly, but discard old recipient/token data on delivery/expiry.
  await this.db.query(`DELETE FROM orbit_auth.mail_outbox WHERE status IN ('sent','failed') AND created_at<clock_timestamp()-interval '7 days'`);
  await this.db.query(`DELETE FROM orbit_auth.mail_delivery_budget WHERE day<(clock_timestamp() AT TIME ZONE 'UTC')::date-7`);
  return {sent,retried,failed,leaseLost,quotaLimited};
 }
}
