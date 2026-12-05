import type {SupabaseClient} from '@supabase/supabase-js';
import {z} from 'zod';
import type {Database} from '../../db/supabase.types';
const uuid=z.string().guid();
const paging=z.object({limit:z.number().int().min(1).max(50).default(20),before:z.object({at:z.string().datetime({offset:true}),id:uuid}).optional()});
export class EvidenceAccessError extends Error{readonly code:'unauthorized'|'conflict'|'unavailable';constructor(code:'unauthorized'|'conflict'|'unavailable',message:string){super(message);this.code=code;}}

// Ownership always comes from a verified Supabase identity, never a route body,
// editable user metadata, a handle, or an old Sites owner identifier.
export async function authenticatedEvidence(client:SupabaseClient<Database>){
 const {data,error}=await client.auth.getUser();
 if(error||!data.user)throw new EvidenceAccessError('unauthorized','Sign in to access your learning records.');
 const owner=uuid.parse(data.user.id);
 return {
  async accounts(){const {data,error}=await client.from('coding_accounts').select('id,provider,handle,coverage,last_synced_at').eq('user_id',owner).order('provider');if(error)throw new EvidenceAccessError('unavailable','Account data is unavailable.');return data;},
  async attempts(problemId:string,options:{limit?:number;before?:{at:string;id:string}}={}){
   const problem=uuid.parse(problemId),page=paging.parse(options);
   let query=client.from('submissions').select('id,account_id,problem_id,episode_id,provider_submission_id,submitted_at,verdict,verdict_history,language,runtime_ms,memory_bytes,assistance,source,code_object_key,code_sha256').eq('user_id',owner).eq('problem_id',problem).order('submitted_at',{ascending:false}).order('id',{ascending:false}).limit(page.limit+1);
   if(page.before){const at=new Date(page.before.at).toISOString();query=query.or(`submitted_at.lt.${at},and(submitted_at.eq.${at},id.lt.${page.before.id})`);}
   const {data,error}=await query;if(error)throw new EvidenceAccessError('unavailable','Attempt history is unavailable.');
   const records=(data||[]).slice(0,page.limit),last=records.at(-1);
   return {records,next:data&&data.length>page.limit&&last?{at:last.submitted_at,id:last.id}:null};
  },
  async note(problemId:string){const {data,error}=await client.from('problem_notes').select('problem_id,body,version,updated_at').eq('user_id',owner).eq('problem_id',uuid.parse(problemId)).maybeSingle();if(error)throw new EvidenceAccessError('unavailable','Your notes are unavailable.');return data;},
  async saveNote(problemId:string,body:string,expectedVersion:number){
   const input=z.object({p_problem_id:uuid,p_body:z.string().max(10000),p_expected_version:z.number().int().nonnegative()}).parse({p_problem_id:problemId,p_body:body,p_expected_version:expectedVersion});
   const {data,error}=await client.rpc('save_problem_note',input);
   if(error)throw new EvidenceAccessError(error.code==='40001'?'conflict':'unavailable',error.code==='40001'?'Your notes changed on another device. Keep your draft and refresh.':'Your notes could not be saved.');return data;
  }
 };
}
