import {providerHandle} from '../domain/provider-handle.ts';
import {commitHostedSubmissionHead,hostedSubmissionSources} from './postgres-submission-import.ts';
import type {TransactionalSql} from './postgres-repository.ts';
import {providerRequest} from './provider-http.ts';
import {fetchSubmissionHead,type ProviderRequest,type SubmissionObservation} from './provider-submission-head.ts';
import {postgresConnection} from './storage-services-node.ts';
import type {SyncGuard} from './sync-runner.ts';

export async function runHostedSubmissionImport(db:TransactionalSql,owner:string,guard:SyncGuard,request:ProviderRequest=providerRequest,startedAt?:string){
 guard.check();
 const sources=await hostedSubmissionSources(db,owner,guard);
 guard.check();
 const responses=await Promise.allSettled(sources.map(async source=>{
  const handle=providerHandle.safeParse(source.handle);
  if(!handle.success)return;
  let submissions:SubmissionObservation[]|undefined;
  try{
   submissions=await fetchSubmissionHead(source.provider,handle.data,(url,options)=>{
    guard.check();return request(url,{...options,signal:guard.signal});
   });
  }catch{guard.check();}
  await commitHostedSubmissionHead(db,owner,guard,{...source,handle:handle.data},submissions,startedAt);
 }));
 guard.check();
 for(const response of responses)if(response.status==='rejected')throw response.reason;
}

export async function importHostedSubmissionHeads(owner:string,guard:SyncGuard,startedAt:string){
 const db=postgresConnection();
 try{await runHostedSubmissionImport(db,owner,guard,providerRequest,startedAt);}
 finally{
  // Persist the small batch before a serverless instance can go idle. The
  // normal 256 KB flush threshold may never be reached by a single import.
  if(!guard.signal.aborted)await db.transferStatus(owner);
 }
}
