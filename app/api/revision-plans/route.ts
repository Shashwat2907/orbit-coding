import {z} from 'zod';
import {endpoint,owner,json,body,version,HttpError} from '@/lib/server/http';
import {load,save} from '@/lib/server/store';
import {publicState} from '@/lib/server/credentials';
import {RevisionListError} from '@/lib/domain/revision-lists';
import {createRevisionProposal,applyRevisionProposal,undoRevisionProposal,adjustRevisionProposal} from '@/lib/domain/revision-planning';
const timing={reschedule:z.boolean().optional(),start:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),days:z.number().int().min(1).max(90),minutes:z.number().int().min(15).max(120)};
const input=z.discriminatedUnion('action',[
 z.object({revision:version,action:z.literal('create'),listId:z.string().guid(),expectedVersion:version,itemIds:z.array(z.string().guid()).min(1).max(30),...timing}).strict(),
 z.object({revision:version,action:z.literal('adjust'),proposalId:z.string().guid(),...timing}).strict(),
 z.object({revision:version,action:z.enum(['accept','reject','undo']),proposalId:z.string().guid()}).strict(),
]);
export async function POST(r:Request){return endpoint(async()=>{
 const account=await owner(r,true),b=input.parse(await body(r)),s=await load(account);let proposal;
 try{if(b.action==='create'){proposal=createRevisionProposal(s,b);s.proposals.push(proposal);}else{
  proposal=s.proposals.find(p=>p.id===b.proposalId&&p.revisionPlan);if(!proposal)throw new RevisionListError('Recall proposal not found in your workspace.',404);
  if(b.action==='accept')applyRevisionProposal(s,proposal);
  else if(b.action==='undo')undoRevisionProposal(s,proposal);
  else if(b.action==='adjust')proposal=adjustRevisionProposal(s,proposal,b);
  else{if(proposal.status!=='pending')throw new RevisionListError('Only a pending preview can be dismissed.',409);proposal.status='rejected';proposal.context='Dismissed without changing tasks or dates.';}
 }
 return json({...publicState(await save(account,s,s.revision,'Recall plan '+b.action)),revisionProposalId:proposal.id});
 }catch(e){if(e instanceof RevisionListError)throw new HttpError(e.status,e.message);throw e;}
});}
