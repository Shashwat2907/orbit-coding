import {accepted,problemIdentity} from './problem-history.ts';
import {activeMilliseconds} from '../../shared/replay.mjs';
import type {Attempt,SolveTiming} from './types';
type Event={episodeId:string;occurredAt:string;activeMs:number;engagedMs?:number|null};
export function solveTiming(attempt:Attempt,attempts:Attempt[],events:Event[]):SolveTiming|undefined{
 if(!attempt.editorEpisodeId)return undefined;
 attempts=attempts.filter(a=>problemIdentity(a.problemUrl)===problemIdentity(attempt.problemUrl));
 const end=Date.parse(attempt.timestamp),previousSolve=attempts.filter(a=>a.id!==attempt.id&&accepted(a)&&a.timestamp<attempt.timestamp).sort((a,b)=>b.timestamp.localeCompare(a.timestamp))[0],boundary=previousSolve?Date.parse(previousSolve.timestamp):0;
 const observed=events.filter(e=>Date.parse(e.occurredAt)>boundary&&Date.parse(e.occurredAt)<=end).sort((a,b)=>a.occurredAt.localeCompare(b.occurredAt));
 if(!observed.length||!observed.some(e=>e.episodeId===attempt.editorEpisodeId))return undefined;
 const first=observed.find(e=>e.activeMs>0||(e.engagedMs||0)>0);
 if(!first)return undefined;
 const start=Math.max(boundary,Date.parse(first.occurredAt)-Math.min(5000,Math.max(first.activeMs,first.engagedMs||0)));
 const previous=attempts.filter(a=>a.id!==attempt.id&&a.timestamp<attempt.timestamp&&Date.parse(a.timestamp)>=boundary).sort((a,b)=>b.timestamp.localeCompare(a.timestamp))[0];
 const attemptStart=previous?Date.parse(previous.timestamp):start;
 const engaged=observed.some(e=>e.episodeId===attempt.editorEpisodeId&&e.engagedMs!=null)?{engagedSeconds:Math.round(activeMilliseconds(observed,start,end,'engagedMs')/1000),engagedAttemptSeconds:Math.round(activeMilliseconds(observed,attemptStart,end,'engagedMs')/1000)}:{};
 return {observedSeconds:Math.round(activeMilliseconds(observed,start,end)/1000),attemptSeconds:Math.round(activeMilliseconds(observed,attemptStart,end)/1000),...engaged,elapsedSeconds:Math.round((end-start)/1000),startedAt:new Date(start).toISOString(),through:attempt.timestamp,episodeId:attempt.editorEpisodeId,coverage:'partial',source:'foreground editor activity'};
}
