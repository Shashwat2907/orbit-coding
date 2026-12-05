import {test} from 'node:test';
import assert from 'node:assert/strict';
import {migrationBatches} from '../lib/server/migration-batches.ts';

test('migration transfers stay bounded and finish every object',async()=>{
 let active=0,max=0;const completed:number[]=[];
 await migrationBatches(Array.from({length:13},(_,i)=>i),async value=>{
  max=Math.max(max,++active);await new Promise(resolve=>setTimeout(resolve,2));completed.push(value);active--;
 });
 assert.equal(max,4);assert.equal(active,0);assert.deepEqual(completed.sort((a,b)=>a-b),Array.from({length:13},(_,i)=>i));
});

test('failed migration batch drains pending uploads and never starts the next batch',async()=>{
 const started:number[]=[],finished:number[]=[];let release!:()=>void;
 const pending=new Promise<void>(resolve=>{release=resolve;});let rejected=false;
 const run=migrationBatches([0,1,2,3,4,5],async value=>{
  started.push(value);if(value===0)throw new Error('Upload failed');await pending;finished.push(value);
 }).catch(error=>{rejected=true;throw error;});
 await new Promise(resolve=>setTimeout(resolve,2));assert.equal(rejected,false);assert.deepEqual(started,[0,1,2,3]);
 release();await assert.rejects(run,/Upload failed/);assert.deepEqual(finished,[1,2,3]);assert.equal(rejected,true);
});
