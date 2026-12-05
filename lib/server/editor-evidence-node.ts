import {postgresConnection,privateObjects} from './storage-services-node.ts';
import {PostgresReplayRepository,ReplayError} from './postgres-replay.ts';
import {editorEvent,type EditorEvent} from '../domain/editor-event.ts';
import {problemIdentity} from '../domain/problem-history.ts';
import {solveTiming} from '../domain/solve-timing.ts';
import type {Workspace} from '../domain/types';
import {HttpError} from './http-error';
export {editorEvent,type EditorEvent};
function repository() {return new PostgresReplayRepository(postgresConnection(),privateObjects());}
async function checked<T>(run:()=>Promise<T>) {
  try{return await run();}catch(error){if(error instanceof ReplayError)throw new HttpError(error.status,error.message);throw error;}
}
export function recordEditorEvents(user:string,events:EditorEvent[]) {return checked(()=>repository().capture(user,events));}
export function editorActivity(user:string,day:string) {return repository().activity(user,day);}
export async function editorReplay(user:string,url:string,episode?:string,from?:number,through?:string) {
  const repo=repository(),now=Date.now(),periods=await repo.periods(user,url,episode,now);
  const selected=episode||periods[0]?.id;
  if(!selected)return {periods:[],events:[],next:null};
  return {periods,episodeId:selected,...await repo.replay(user,url,selected,from||0,now,through)};
}
export function deleteEditorEpisode(user:string,episode:string,removeActivity=false) {return checked(()=>repository().deleteEpisode(user,episode,removeActivity));}
export function expireReplay(user:string) {return checked(()=>repository().expire(user));}
export async function settleAttemptTiming(state:Workspace,user:string) {
  const events=await repository().timing(user),groups=new Map<string,typeof events>();
  for(const event of events)groups.set(event.problemIdentity,[...(groups.get(event.problemIdentity)||[]),event]);
  for(const attempt of state.attempts) {
    if(!attempt.editorEpisodeId||Date.parse(attempt.timestamp)<Date.now()-89*86400_000)continue;
    const evidence=groups.get(problemIdentity(attempt.problemUrl));if(!evidence?.length)continue;
    const timing=solveTiming(attempt,state.attempts,evidence);if(timing)attempt.timing=timing;
  }
}
