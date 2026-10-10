import assert from 'node:assert/strict';
import {editBetween,replayFrames} from '../shared/replay.mjs';
const base='http://localhost:5173';
async function request(path,payload,ownerId,method){const response=await fetch(base+'/api/'+path,{method:method||(payload?'POST':'GET'),headers:{Cookie:'__sites_local_auth=1',...(payload?{'Content-Type':'application/json'}:{}),...(method==='DELETE'||payload?{Origin:base}:{}),...(ownerId?{'X-Orbit-Owner':ownerId}:{})},body:payload?JSON.stringify(payload):undefined});return {status:response.status,data:await response.json()};}
const pair=await request('capture/context');assert.equal(pair.status,200);const user=pair.data.ownerId,episode=crypto.randomUUID(),device=crypto.randomUUID(),url='https://leetcode.com/problems/maximum-average-subarray-i/';
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const original=await request('editor?day='+day);assert.equal(original.status,200);const now=Date.now(),ctx={deviceId:device,episodeId:episode,provider:'leetcode',problemUrl:url,title:'Temporary capture validation fixture — not platform work',language:'C++'};
const first={...ctx,eventId:crypto.randomUUID(),sequence:0,occurredAt:new Date(now-10000).toISOString(),activeMs:5000,kind:'checkpoint',payload:{code:'// Temporary validation fixture\nint x=1;'}};
const focus={...ctx,eventId:crypto.randomUUID(),sequence:1,occurredAt:new Date(now-8000).toISOString(),activeMs:5000,kind:'focus',payload:{}};
const after='// Temporary validation fixture\nint x=2;';
const edit={...ctx,eventId:crypto.randomUUID(),sequence:2,occurredAt:new Date(now-5000).toISOString(),activeMs:0,kind:'edit',payload:editBetween(first.payload.code,after,1)};
try{
 let result=await request('editor',{events:[first]},'wrong-workspace');assert.equal(result.status,409);
 result=await request('editor',{events:[edit,first,focus]},user);assert.equal(result.status,200);assert.equal(result.data.acknowledged.length,3);
 result=await request('editor',{events:[first,focus]},user);assert.equal(result.status,200);
 result=await request('editor?problem='+encodeURIComponent(url)+'&episode='+episode);assert.equal(result.status,200);assert.equal(result.data.events.length,3);assert.equal(replayFrames(result.data.events).at(-1).code,after);
 result=await request('editor',{events:[{...first,payload:{code:'changed ID payload'}}]},user);assert.equal(result.status,409);
 result=await request('editor',{events:[{...first,eventId:crypto.randomUUID(),sequence:3,occurredAt:new Date(now+10*60000).toISOString()}]},user);assert.equal(result.status,400);
 result=await request('editor?problem='+encodeURIComponent('https://leetcode.com/problems/two-sum/')+'&episode='+episode);assert.equal(result.data.events.length,0);
 result=await request('editor?day='+day);assert.equal(result.status,200);assert(result.data.seconds>=7);
 console.log('PASS: paired-owner rejection, out-of-order delivery, exact code replay, stable duplicate IDs, changed-ID conflict, device-clock rejection, problem scoping and merged editing activity.');
 if(process.argv.includes('--hold-for-ui')){console.log('Temporary replay fixture available for visual verification for 45 seconds.');await new Promise(resolve=>setTimeout(resolve,45000));}
}finally{const result=await request('editor?episode='+episode+'&removeActivity=true',undefined,undefined,'DELETE');assert.equal(result.status,200);const empty=await request('editor?problem='+encodeURIComponent(url)+'&episode='+episode);assert.equal(empty.data.events.length,0);const restored=await request('editor?day='+day);assert.equal(restored.data.seconds,original.data.seconds,'Temporary activity was removed without changing original totals');console.log('Temporary replay fixture removed; original learning records unchanged.');}
