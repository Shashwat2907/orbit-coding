import {json,body,HttpError} from '@/lib/server/http';
import {load,save,Conflict,probeCaptureReceipt} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {canonical,capture} from '@/lib/server/capture';
import {stageCaptureReceipt} from './capture-receipt.ts';
import {z} from 'zod';
const captureAttemptId=z.string().guid();
const schema=z.object({provider:z.enum(['leetcode','codeforces','manual']),providerId:z.string().min(1).max(200),problemUrl:z.string().url().max(1000),title:z.string().min(1).max(300),verdict:z.string().min(1).max(100),timestamp:z.string().datetime(),language:z.string().max(100),editorEpisodeId:z.string().guid().optional(),statement:z.string().max(12000).optional(),code:z.string().max(100000).optional(),runtime:z.string().max(100).optional(),memory:z.string().max(100).optional(),platformTags:z.array(z.string().trim().min(1).max(60)).max(30).optional(),platformRating:z.number().int().min(0).max(10000).optional()}).strict();
// Both entry points authenticate before calling this shared request service.
// Device uploads need only an acknowledgement; website callers retain the
// existing full workspace response. Never project private state for an upload.
export async function captureRequest(r:Request,id:string,compact=false){
 const expected=r.headers.get('X-Orbit-Owner');
 if(expected&&expected!==id)throw new HttpError(409,'The extension is paired with a different workspace.');
 const raw=await body(r);
 const input=schema.parse(Object.fromEntries(Object.entries(raw).filter(([key])=>key!=='revision')));
 const started=performance.now();
 let loadMs=0,captureMs=0,saveMs=0;
 const timed=(response:Response)=>{
  if(compact)response.headers.set('Server-Timing',`capture;dur=${(performance.now()-started).toFixed(1)}, load;dur=${loadMs.toFixed(1)}, prepare;dur=${captureMs.toFixed(1)}, commit;dur=${saveMs.toFixed(1)}`);
  return response;
 };
 // The receipt is optional; an unavailable proof uses normal capture.
 const problemKey=compact&&input.provider!=='manual'?canonical(input.problemUrl):'';
 const receipt=problemKey.startsWith(input.provider+':')&&input.code!==''
  ?await probeCaptureReceipt(id,input).catch(()=>null):null;
 if(receipt?.matched)return timed(json({ok:true,duplicate:true}));
 for(let retry=0;retry<3;retry++){
  const loading=performance.now(),s=await load(id),revision=s.revision;
  loadMs+=performance.now()-loading;
  const preparing=performance.now(),changed=await capture(s,id,input);
  captureMs+=performance.now()-preparing;
  if(!changed)return timed(json(compact?{ok:true,duplicate:true}:{duplicate:true}));
  if(receipt){
   const matching=s.attempts.filter(attempt=>attempt.provider===input.provider&&attempt.providerId===input.providerId);
   const [attempt]=matching,source=receipt.fingerprint.source;
   if(matching.length===1&&captureAttemptId.safeParse(attempt.id).success&&canonical(attempt.problemUrl)===problemKey
    &&(!source||attempt.codeKey===id+'/attempts/'+attempt.id+'-'+source.digest+'.txt')){
    stageCaptureReceipt(s,id,{attemptId:attempt.id,digest:receipt.fingerprint.digest});
   }
  }
  const saving=performance.now();
  try{
   const saved=await save(id,s,revision,'Import '+input.provider+' attempt');
   saveMs+=performance.now()-saving;
   return timed(json(compact?{ok:true}:publicState(saved)));
  }catch(error){
   saveMs+=performance.now()-saving;
   if(!(error instanceof Conflict)||retry===2)throw error;
  }
 }
 throw new Conflict('Capture is still queued. Progress changed during delivery; it will retry.');
}
