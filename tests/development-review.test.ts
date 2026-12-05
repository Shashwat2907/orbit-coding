import {test} from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod';
import * as dev from '../lib/domain/development.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {indexWorkspace,search} from '../lib/domain/search.ts';
import {learningStorage,alice,bob} from './fixtures/learning-storage.ts';
import {moduleAt} from './fixtures/module-at.ts';
import type {DevelopmentChange,Task,Workspace} from '../lib/domain/types';
const at='2026-10-19T08:00:00.000Z';
const task=(id:string,row=0):Task=>({id,track:'web',title:'Build an accessible form',topic:'Forms',instructions:'Build and test',criteria:'Explain validation and test keyboard use',minimum:'Test the form',resource:'https://example.org/project',resourceTitle:'Project',minutes:45,buffer:0,date:'2026-10-19',status:'in_progress',logged:0,notes:'Keep notes',evidence:'',prerequisite:'',scope:'Core',type:'Build',sourceRow:row});
const commit=(id='commit'):DevelopmentChange=>({id,sha:id,repo:'sample/learning',url:'https://github.com/sample/learning/commit/'+id,message:'Add form validation',timestamp:at,files:[{filename:'src/form.tsx',status:'modified',additions:10,deletions:2}],taskIds:[]});
function fixture(){const s=initialWorkspace();s.tasks=[task('one'),task('two',12),{...task('theory'),type:'Theory'},{...task('dsa'),track:'dsa'}];s.development=[commit()];return s;}
const request=(s:Workspace,id='one',reflection='Explain keyboard focus')=>({changeId:'commit',taskId:id,reflection,expectedLink:dev.developmentLink(s.development![0],id)});
test('commit reflections are separate per outcome, preserve earlier text and never complete tasks',()=>{
 const s=fixture(),c=s.development![0];c.taskIds=['one'];c.reflection='Earlier shared reflection';
 dev.linkDevelopment(s,request(s,'one','Explain focus restoration'),at);dev.linkDevelopment(s,request(s,'two','Test failed validation'),at);
 assert.equal(c.reflection,'Earlier shared reflection');assert.equal(dev.developmentLink(c,'one').reflection,'Explain focus restoration');assert.equal(dev.developmentLink(c,'two').reflection,'Test failed validation');assert.equal(s.tasks[0].notes,'Keep notes');assert.equal(s.tasks[0].status,'in_progress');assert.equal(s.tasks[0].completion,undefined);assert.equal(s.attempts.length,0);assert.equal(s.problems.length,0);
 assert.equal(s.jobs.length,0);assert.equal(s.tasks[0].evidence,c.url);
 dev.linkDevelopment(s,request(s,'two','A different test explanation'),at);assert.equal(s.jobs.length,0);assert.equal(s.tasks[1].evidence,c.url);
 indexWorkspace(s);assert(search(s,'focus restoration').some(x=>x.kind==='development'&&x.id===c.id));
});
test('stale reflections cannot overwrite edits, same-content retries are idempotent and unrelated outcome edits coexist',()=>{
 const s=fixture(),stale=request(s),other=request(s,'two');dev.linkDevelopment(s,stale,at);dev.linkDevelopment(s,other,at);assert.equal(s.development![0].learningLinks?.length,2);
 assert.equal(dev.linkDevelopment(s,stale,at).changed,false);const version=JSON.stringify(s);assert.throws(()=>dev.linkDevelopment(s,{...stale,reflection:'Overwrite another device'}),/another device/);assert.equal(JSON.stringify(s),version);
});
test('suggestions and linking exclude theory, saved resources, coding tasks and foreign inputs',()=>{
 const s=fixture();assert.deepEqual(dev.suggestDevelopmentTask(s.development![0],s.tasks).map(x=>x.taskId),['one','two']);
 for(const id of ['theory','dsa','missing'])assert.throws(()=>dev.linkDevelopment(s,request(s,id)),/development build/);
 s.tasks.push({...task('library'),savedResource:{kind:'course',createdAt:at}});assert.throws(()=>dev.linkDevelopment(s,request(s,'library')),/development build/);
 assert.throws(()=>dev.linkDevelopment(s,{...request(s),owner:bob}));assert.throws(()=>dev.linkDevelopment(s,{...request(s),reflection:'x'.repeat(10001)}));assert.equal(s.jobs.length,0);
});
test('development activity searches full retained history, with stable pages and evidence filters',()=>{
 const changes=Array.from({length:125},(_,i)=>({...commit(String(i).padStart(3,'0')),timestamp:new Date(Date.parse(at)-i*60000).toISOString(),...(i===120?{learningLinks:[{taskId:'one',reflection:'A retained keyboard bug',updatedAt:at}],taskIds:['one'],repo:'sample/older'}:{})}));
 const first=dev.developmentPage(changes,{});assert.equal(first.total,125);assert.equal(first.items.length,40);assert.equal(first.next,40);assert.equal(first.retained,125);
 const older=dev.developmentPage(changes,{offset:120});assert.equal(older.items[0].id,'120');assert.equal(older.next,null);
 assert.equal(dev.developmentPage(changes,{query:'retained keyboard',status:'linked',repo:'sample/older'}).items[0].id,'120');assert.equal(dev.developmentPage(changes,{status:'unlinked'}).total,124);
 assert.throws(()=>dev.developmentPage(changes,{limit:101}));assert.throws(()=>dev.developmentPage(changes,{offset:-1}));assert.throws(()=>dev.developmentPage(changes,{owner:bob}));
});
test('owned development route persists independent reflections, handles conflicts and keeps snapshots owner-scoped',async()=>{
 const s=fixture();s.development![0].patchKey='owned-patch';const f=await learningStorage('postgres',s,initialWorkspace());
 class HttpError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status;}}
 let brokenSnapshot=false;const reads:string[]=[];
 const route=moduleAt<typeof import('../app/api/development/route.ts')>('app/api/development/route.ts',{'zod':{z},'@/lib/domain/development':dev,
 '@/lib/server/http':{HttpError,version:z.number().int().positive(),owner:async(r:Request)=>r.headers.get('X-Test-Owner')||alice,body:(r:Request)=>r.json(),json:(v:unknown)=>Response.json(v),endpoint:async(fn:()=>Promise<Response>)=>{try{return await fn();}catch(e){return Response.json({error:String(e)},{status:e instanceof HttpError?e.status:400});}}},
 '@/lib/server/store':{load:(id:string)=>f.repository.load(id),save:async(id:string,state:Workspace,rev:number)=>{assert(await f.repository.commit(id,state,rev));return (await f.repository.load(id))!;},readCode:async(id:string)=>{reads.push(id);if(brokenSnapshot)throw Error('Synthetic storage failure');return JSON.stringify([{...commit().files[0],patch:'@@ -1 +1 @@\n-old\n+new'}]);}},'@/lib/server/credentials':{publicState:(v:Workspace)=>v}});
 const send=(b:unknown,owner=alice)=>route.POST(new Request('http://orbit.invalid/api/development',{method:'POST',headers:{'X-Test-Owner':owner},body:JSON.stringify(b)}));const get=(q:string,owner=alice)=>route.GET(new Request('http://orbit.invalid/api/development?'+q,{headers:{'X-Test-Owner':owner}}));
 try{const initial=(await f.repository.load(alice))!,b={...request(initial),revision:initial.revision};assert.equal((await send(b)).status,200);let loaded=(await f.repository.load(alice))!;assert.equal(loaded.development![0].learningLinks![0].reflection,'Explain keyboard focus');assert.equal(loaded.jobs.length,0);
 const rev=loaded.revision;assert.equal((await send(b)).status,200);assert.equal((await f.repository.load(alice))!.revision,rev);assert.equal((await send({...b,reflection:'Conflicting text'})).status,409);assert.equal((await send({...b,owner:bob})).status,400);assert.equal((await send(b,bob)).status,400);
 assert.equal((await send({...request(initial,'two','Explain reset behavior'),revision:initial.revision})).status,200);loaded=(await f.repository.load(alice))!;assert.equal(loaded.development![0].learningLinks!.length,2);assert.equal(loaded.jobs.length,0);
 const detail=await get('id=commit');assert.equal(detail.status,200);assert.equal((await detail.json() as {files:{patch:string}[]}).files[0].patch.includes('+new'),true);assert.deepEqual(reads,[alice]);
 brokenSnapshot=true;const fallback=await (await get('id=commit')).json() as {files:{patch?:string}[];snapshotWarning:string};assert.equal(fallback.files.length,1);assert(fallback.snapshotWarning.includes('could not load'));assert.equal(fallback.files[0].patch,undefined);
 assert.equal((await get('id=commit',bob)).status,404);assert.equal((await get('query=reset&status=linked')).status,200);assert.equal((await get('limit=1000')).status,400);assert.equal((await f.repository.load(bob))!.development?.length,0);
 }finally{await f.close();}
});
