import * as contexts from '../lib/domain/conversation-context.ts';
import * as threads from '../lib/domain/coaching-thread.ts';
import {githubProjectsSchema} from '../lib/domain/github-projects.ts';
import {workspaceSearchEntries} from '../lib/domain/search.ts';
import {contestReviewsSchema} from '../lib/domain/contest-review.ts';
import {changePracticeReview,practiceEditSchema,practiceReview,practiceReviewsSchema} from '../lib/domain/practice-schedule.ts';
import {problemIdentity} from '../lib/domain/problem-history.ts';
import {learningAttempt,recentWorkspaceAttempts,recentWorkspaceSessions} from '../lib/domain/learning-evidence.ts';
import {MissingCodeError} from '../lib/server/code-unavailable.ts';
import {retireSheets} from '../lib/domain/retired-integrations.ts';
import {developmentLinksSchema,developmentOutcome,linkDevelopment} from '../lib/domain/development.ts';
import {learningUnitSchema,savedResourceSchema,resourceUrl,taskResourceKind,addSavedResource,updateLearningUnit} from '../lib/domain/resource-learning.ts';
import {reviewFeedbackSchema,updateReviewFeedback} from '../lib/domain/review-feedback.ts';
import {test} from 'node:test';
import {revisionListsSchema,changeRevisionList} from '../lib/domain/revision-lists.ts';
import {addTrackedProblem} from '../lib/domain/problem-metadata.ts';
import {moduleAt} from './fixtures/module-at.ts';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {z} from 'zod';
import {PGlite} from '@electric-sql/pglite';
import {PostgresStorageServices} from '../lib/server/postgres-storage.ts';
import {PgTransactionalSql} from '../lib/server/postgres-connection.ts';
import {inspectPostgresStorage} from '../lib/server/postgres-readiness.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import * as syncFence from '../lib/server/sync-fence.ts';
import * as restore from '../lib/server/editing-restore.ts';
import {ownedObjectKey,type PrivateObjects} from '../lib/server/private-objects.ts';
import {indexWorkspace} from '../lib/domain/search.ts';
import {deriveInsights} from '../lib/domain/review.ts';
import {enrichCompanies} from '../lib/domain/company-tags.ts';
import {associatedInsights} from '../lib/domain/attempt-target.ts';
import type {Workspace} from '../lib/domain/types';

// Compile the actual route/store modules with explicit platform dependencies.
// Authentication and live Supabase Storage have separate acceptance gates.

const owner='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
async function fixture() {
  const db=new PGlite();
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE orbit_app; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);');
  await db.exec(readFileSync('lib/server/postgres-workspace.sql','utf8'));
  await db.query('INSERT INTO auth.users VALUES($1),($2)',[owner,other]);
  await db.exec('GRANT USAGE ON SCHEMA orbit_runtime TO orbit_app; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA orbit_runtime TO orbit_app; SET ROLE orbit_app;');
  const values=new Map<string,Uint8Array>();
  const objects:PrivateObjects={
    get:async(user,key)=>{ownedObjectKey(user,key);return values.get(key)||null;},
    putImmutable:async(user,key,bytes)=>{ownedObjectKey(user,key);if(values.has(key))assert.deepEqual(values.get(key),bytes);values.set(key,bytes);},
    removeReplay:async()=>{throw new Error('No replay cleanup expected here.');},
  };
  const sql=new PgTransactionalSql({connect:async()=>({query:(statement,parameters)=>db.query(statement,parameters),release:()=>{}}),end:async()=>{}});
  const services=new PostgresStorageServices(sql,objects);
  const storage={workspaceRepository:()=>services.workspace,snapshot:services.snapshot.bind(services),readCode:services.readCode.bind(services),
    readHistory:services.readHistory.bind(services),editingActivityRows:services.workspace.editingActivityRows.bind(services.workspace),
    editingActivityVersions:services.workspace.editingActivityVersions.bind(services.workspace)};
  const store=moduleAt<typeof import('../lib/server/store.ts')>('lib/server/store.ts',{'@/lib/server/runtime':{environment:()=>({})},'@/lib/server/storage-services':storage,
    '../domain/retired-integrations':{retireSheets},'./sync-fence':syncFence,'../domain/search':{indexWorkspace},'../domain/review':{deriveInsights},'@/lib/server/initial-workspace':{initialWorkspace},'../domain/company-tags':{enrichCompanies}});
  const credentials=moduleAt<typeof import('../lib/server/credentials.ts')>('lib/server/credentials.ts',{'./capture-receipt.ts':{captureReceiptKey:'_captureReceipt'},'../domain/problem-history':{problemIdentity},'../domain/learning-evidence':{learningAttempt,recentWorkspaceAttempts,recentWorkspaceSessions},'../domain/retired-integrations':{retireSheets},'../domain/review':{deriveInsights},'../domain/search':{workspaceSearchEntries},'../domain/attempt-target':{associatedInsights},'./store':store,'@/lib/server/provider-defaults':{providerDefaults:()=>({})}});
  const backup=moduleAt<typeof import('../lib/server/backup.ts')>('lib/server/backup.ts',{'./capture-receipt.ts':{captureReceiptKey:'_captureReceipt'},'@/lib/domain/conversation-context':contexts,'@/lib/domain/coaching-thread':threads,'@/lib/domain/github-projects':{githubProjectsSchema},'@/lib/domain/development':{developmentLinksSchema,developmentOutcome},'@/lib/domain/resource-learning':{learningUnitSchema,savedResourceSchema,resourceUrl,taskResourceKind},'@/lib/domain/review-feedback':{reviewFeedbackSchema},'@/lib/domain/revision-lists':{revisionListsSchema},'@/lib/domain/practice-schedule':{practiceReviewsSchema},'@/lib/domain/contest-review':{contestReviewsSchema},'zod':{z},'./store':store,'./editing-restore':restore,'@/lib/server/storage-services':storage,'./credentials':credentials,'./code-unavailable.ts':{MissingCodeError}});
  class HttpError extends Error {status:number;constructor(status:number,message:string){super(message);this.status=status;}}
  const history=moduleAt<typeof import('../app/api/history/route.ts')>('app/api/history/route.ts',{'zod':{z},'@/lib/server/storage-services':storage,
    '@/lib/server/http':{owner:async()=>owner,json:(v:unknown)=>Response.json(v),HttpError,endpoint:async(fn:()=>Promise<Response>)=>{
      try{return await fn();}catch(error){return Response.json({error:String(error)},{status:400});}
    }}});
  return {db,sql,services,store,backup,history,values,objects};
}

test('native storage supports save, reopen, paged route history and private code snapshots',async()=>{
  const f=await fixture();try {
    const state:Workspace=await f.store.load(owner);
    assert.equal(state.tasks.length,0);assert.equal(state.attempts.length,0);
    assert.equal((await f.store.load(other)).messages.length,0);
    const first=await f.store.snapshot(owner,'a','int x = 1;');
    const changed=await f.store.snapshot(owner,'a','int x = 2;');
    assert.notEqual(first,changed);assert.equal(await f.store.readCode(owner,first),'int x = 1;');
    assert.equal(await f.store.readCode(owner,changed),'int x = 2;');
    await f.store.snapshot(owner,'a','int x = 2;');assert.equal(f.values.size,2);
    await assert.rejects(f.store.readCode(other,first),/denied/);
    await assert.rejects(f.store.readCode(owner,owner+'/attempts/missing.txt'),/unavailable/);
    await assert.rejects(f.store.snapshot(owner,'../a','bad'),/identifier/);
    state.attempts=['a','b'].map(id=>({id,provider:'leetcode',providerId:id,problemUrl:'https://leetcode.com/problems/two-sum/',
      title:'Two Sum',verdict:'Accepted',timestamp:'2026-10-15T10:00:00Z',language:'cpp',assistance:'Unknown',codeKey:id==='a'?first:changed}));
    state.chatTitles={'chat:one':'Keep this title'};
    state._credentials={GEMINI_API_KEY:'sealed-retired-key',CODEFORCES_API_KEY:'sealed-test-metadata'};
    state._extensionDevices=[{id:'device',extensionId:'extension',expiresAt:123}];
    await f.store.save(owner,state,1,'Captured work');
    const current:Workspace=await f.store.load(owner);
    assert.equal(current.revision,2);assert.equal(current.attempts.length,2);
    assert.equal(current.chatTitles?.['chat:one'],'Keep this title');
    assert.equal(current._credentials?.GEMINI_API_KEY,undefined);
    assert.equal(current._credentials?.CODEFORCES_API_KEY,'sealed-test-metadata');
    assert.equal((await f.store.load(other)).attempts.length,0);assert.equal((await f.store.load(other)).githubProjects,undefined);
    const response=await f.history.GET(new Request('http://orbit.invalid/api/history?kind=attempts&limit=1'));
    const pageSchema=z.object({records:z.array(z.object({id:z.string()})),next:z.string().nullable()});
    assert.equal(response.status,200);const page=pageSchema.parse(await response.json());assert.equal(page.records[0].id,'b');assert(page.next);
    const next=pageSchema.parse(await (await f.history.GET(new Request('http://orbit.invalid/api/history?kind=attempts&limit=1&before='+encodeURIComponent(page.next)))).json());
    assert.equal(next.records[0].id,'a');assert.equal(next.next,null);
    const stale=structuredClone(state);stale.settings.theme='light';
    await assert.rejects(f.store.save(owner,stale,1,'Stale write'),/changed on another device/);
    for(const query of ['kind=__proto__','kind=attempts&limit=1.5','kind=attempts&before=broken']) {
      assert.equal((await f.history.GET(new Request('http://orbit.invalid/api/history?'+query))).status,400);
    }
  } finally {await f.db.close();}
});

test('readiness inspects real catalog permissions and rejects browser grants or disabled RLS',async()=>{
  const f=await fixture();try {
    assert.deepEqual(await inspectPostgresStorage(f.sql),{tables:8,privateSchema:true,forcedRowSecurity:true});
    await f.db.exec('RESET ROLE; GRANT SELECT ON orbit_runtime.records TO authenticated; SET ROLE orbit_app;');
    await assert.rejects(inspectPostgresStorage(f.sql),/permissions/);
    await f.db.exec('RESET ROLE; REVOKE SELECT ON orbit_runtime.records FROM authenticated; ALTER TABLE orbit_runtime.records NO FORCE ROW LEVEL SECURITY; SET ROLE orbit_app;');
    await assert.rejects(inspectPostgresStorage(f.sql),/permissions/);
    await f.db.exec('RESET ROLE; ALTER TABLE orbit_runtime.records FORCE ROW LEVEL SECURITY; SET ROLE orbit_app;');
    assert.equal((await inspectPostgresStorage(f.sql)).tables,8);
    await f.db.exec("RESET ROLE; ALTER TABLE orbit_runtime.runtime_values DROP CONSTRAINT runtime_values_name_check; ALTER TABLE orbit_runtime.runtime_values ADD CONSTRAINT runtime_values_name_check CHECK(name IN ('speech-model','last-sync','last-reminders')); SET ROLE orbit_app;");
    await assert.rejects(inspectPostgresStorage(f.sql),/worker status schema/);
    await f.db.exec("RESET ROLE; ALTER TABLE orbit_runtime.runtime_values DROP CONSTRAINT runtime_values_name_check; ALTER TABLE orbit_runtime.runtime_values ADD CONSTRAINT runtime_values_name_check CHECK(name IN ('speech-model','last-sync','last-reminders','worker-status')); SET ROLE orbit_app;");
    await f.db.exec('RESET ROLE; ALTER TABLE orbit_runtime.editor_events DROP COLUMN provider; SET ROLE orbit_app;');
    await assert.rejects(inspectPostgresStorage(f.sql),/replay provenance schema/);
    await f.db.exec('RESET ROLE; ALTER TABLE orbit_runtime.editor_events ADD COLUMN provider text; SET ROLE orbit_app;');
    await f.db.exec('RESET ROLE; GRANT TRUNCATE ON orbit_runtime.records TO orbit_app; SET ROLE orbit_app;');
    await assert.rejects(inspectPostgresStorage(f.sql),/permissions/);
  } finally {await f.db.close();}
});

test('native backup and restore preserve code, allow empty setup, and retain current private grants',async()=>{
  const f=await fixture();try {
    const state:Workspace=await f.store.load(owner);
    // A user without availability configured can still restore their own export.
    const empty=await f.backup.exportBackup(owner,{...state,_captureReceipt:{digest:'private'}} as Workspace);
    assert.equal(Object.hasOwn(empty.workspace,'_captureReceipt'),false);
    const candidate=await f.backup.restoreBackup(owner,state,{...empty,workspace:{...empty.workspace,_captureReceipt:{digest:'forged'}}});
    assert.equal(Object.hasOwn(candidate,'_captureReceipt'),false);
    assert.deepEqual(candidate.githubProjects,[]);
    await f.store.save(owner,candidate,1,'Restore empty workspace');
    const current:Workspace=await f.store.load(owner);
    current.attempts=[{id:'a',provider:'leetcode',providerId:'1',problemUrl:'https://leetcode.com/problems/two-sum/',
      title:'Two Sum',verdict:'Accepted',timestamp:'2026-10-15T10:00:00Z',language:'cpp',assistance:'Unknown',
      codeKey:await f.store.snapshot(owner,'a','int answer = 42;')}];
    const resource={id:'theory-backup',track:'dsa',title:'Invariant theory',topic:'Windows',instructions:'Trace a window',criteria:'Explain the invariant',minimum:'Trace',resource:'https://example.org/theory',resourceTitle:'Theory',minutes:30,buffer:0,date:'2026-10-19',status:'not_started',logged:0,notes:'Keep theory notes',evidence:'',prerequisite:'',scope:'Core',type:'Theory',sourceRow:0} as Workspace['tasks'][number];
    updateLearningUnit(resource,{action:'configure',definition:{goal:'Explain the invariant',example:'Trace [1,2]',lessons:[{id:'lesson',title:'Theory',url:resource.resource,kind:'article',chapter:'Chapter 2',summary:'My summary'}],recall:[{id:'recall',prompt:'Explain shrink'}],practice:[]}},null);
    updateLearningUnit(resource,{action:'lesson',lessonId:'lesson',studied:true,resume:'Chapter 2'},resource.learningUnit!.version);updateLearningUnit(resource,{action:'answers',answers:{recall:'The invariant lets the left side shrink'}},resource.learningUnit!.version);current.tasks=[resource];addSavedResource(current,{title:'Saved course',url:'https://example.org/course',kind:'course',track:'web',topic:'Rendering',notes:'Keep library notes'});
    current.tasks.push({...resource,id:'build-backup',track:'web',type:'Build',learningUnit:undefined,resource:'https://github.com/sample/learning',evidence:''});
    current.development=[{id:'change-backup',sha:'abc',repo:'sample/learning',url:'https://github.com/sample/learning/commit/abc',message:'Add form validation',timestamp:'2026-10-19T08:00:00.000Z',files:[],taskIds:[]}];
    linkDevelopment(current,{changeId:'change-backup',taskId:'build-backup',reflection:'Preserve the keyboard focus explanation',expectedLink:{linked:false,reflection:''}});
    const projects=[{title:'Keyboard practice',url:'https://github.com/sample/learning',description:'An exercise in focus restoration.'}];
    current.githubProjects=projects;
    current._credentials={GEMINI_API_KEY:'sealed-current',GITHUB_TOKEN:'sealed-archived-github'};
    current._extensionDevices=[{id:'current-device',extensionId:'extension',expiresAt:456}];
    const bookmarked=addTrackedProblem(current,{url:'https://leetcode.com/problems/two-sum/',title:'Two Sum'},null).problem;
    changePracticeReview(current,practiceEditSchema.parse({action:'enroll',problemId:bookmarked.id,operationId:crypto.randomUUID(),expectedVersion:0,revision:current.revision}),new Date('2026-10-19T08:00:00.000Z'));
    const collection=changeRevisionList(current,{action:'create',name:'Keep for recall',problemId:bookmarked.id}).list;
    changeRevisionList(current,{action:'note',id:collection.id,expectedVersion:collection.version,itemId:collection.items[0].id,note:'Preserve my reminder'});
    current.insights=deriveInsights(current);const finding=current.insights[0];updateReviewFeedback(current,{id:finding.id,sourceVersion:finding.sourceVersion,expectedFeedbackVersion:0,correction:'Preserve my review correction',rating:'not_useful'});
    await f.store.save(owner,current,2,'Capture');
    const archive=await f.backup.exportBackup(owner,await f.store.load(owner));
    assert.equal(archive.workspace._credentials,undefined);assert.equal(archive.workspace._extensionDevices,undefined);
    assert.equal(archive.codes.a,'int answer = 42;');
    assert.deepEqual(archive.workspace.githubProjects,projects);
    const restored=await f.backup.restoreBackup(owner,await f.store.load(owner),archive);
    assert.equal(restored.tasks[0].learningUnit!.progress.lesson.resume,'Chapter 2');assert.equal(restored.tasks[0].learningUnit!.answers.recall,'The invariant lets the left side shrink');assert.equal(restored.tasks[0].notes,'Keep theory notes');
    await assert.rejects(f.backup.restoreBackup(owner,current,{...archive,workspace:{...archive.workspace,tasks:[{...archive.workspace.tasks[0],learningUnit:{...resource.learningUnit,progress:{missing:{resume:'lost'}}}}]}}),/missing lesson/);
    assert.equal(restored.tasks[1].date,'');assert.equal(restored.tasks[1].savedResource?.kind,'course');assert.equal(restored.tasks[1].notes,'Keep library notes');
    await assert.rejects(f.backup.restoreBackup(owner,current,{...archive,workspace:{...archive.workspace,tasks:[{...archive.workspace.tasks[0],date:''}]}}),/invalid task/);
    await assert.rejects(f.backup.restoreBackup(owner,current,{...archive,workspace:{...archive.workspace,tasks:[{...archive.workspace.tasks[1],sourceRow:5}]}}),/invalid task/);
    assert.deepEqual(restored.githubProjects,projects);
    const duplicates=[...projects,{title:'Same repository',url:'https://github.com/SAMPLE/LEARNING/'}];
    assert(!f.backup.backupSchema.safeParse({...archive,workspace:{...archive.workspace,githubProjects:duplicates}}).success);
    assert(!f.backup.backupSchema.safeParse({...archive,workspace:{...archive.workspace,githubProjects:[{title:'Wrong host',url:'https://github.com:443/sample/learning'}]}}).success);
    assert.equal(restored.development![0].learningLinks![0].reflection,'Preserve the keyboard focus explanation');
    await assert.rejects(f.backup.restoreBackup(owner,current,{...archive,workspace:{...archive.workspace,development:[{...archive.workspace.development![0],learningLinks:[{taskId:'missing',reflection:'Lost reference',updatedAt:'2026-10-19T08:00:00.000Z'}]}]}}),/unresolved development/);
    assert.equal(restored.revisionLists?.[0].items[0].note,'Preserve my reminder');
    assert.equal(practiceReview(restored,bookmarked)?.due,'2026-10-22');
    await assert.rejects(f.backup.restoreBackup(owner,current,{...archive,workspace:{...archive.workspace,practiceReviews:{[problemIdentity(bookmarked.url)]:{...practiceReview(restored,bookmarked),due:'2026-02-30'}}}}),/date/i);
    assert.equal(Object.values(restored.reviewFeedback||{})[0].correction,'Preserve my review correction');
    assert.equal(restored._credentials?.GEMINI_API_KEY,undefined);assert.equal(restored._credentials?.GITHUB_TOKEN,'sealed-archived-github');assert.equal(restored._extensionDevices?.[0].id,'current-device');
    await f.store.save(owner,restored,3,'Restore archive');
    const final:Workspace=await f.store.load(owner);
    assert.equal(await f.store.readCode(owner,final.attempts[0].codeKey),'int answer = 42;');
    assert.equal(final.revision,4);assert.equal((await f.store.load(other)).attempts.length,0);assert.equal((await f.store.load(other)).githubProjects,undefined);
    f.values.clear();const partial=await f.backup.exportBackup(owner,final);
    assert.equal(partial.sourceFiles.included,0);assert.equal(partial.sourceFiles.missing.length,1);
    assert.equal(partial.sourceFiles.replay,'not_included');assert.equal(partial.codes.a,undefined);
    const sameOwner=await f.backup.restoreBackup(owner,final,partial);
    assert.equal(sameOwner.attempts[0].codeKey,final.attempts[0].codeKey);
    await assert.rejects(f.backup.restoreBackup(other,await f.store.load(other),partial),/missing source files/);
  } finally {await f.db.close();}
});


test('backup exports each shared source once, includes empty source, and fails on outages or denied reads',async()=>{
 const f=await fixture();try{
  const s=await f.store.load(owner),key=await f.store.snapshot(owner,'source','int answer=42;');
  s.attempts=[{id:'attempt',provider:'leetcode',providerId:'1',problemUrl:'https://leetcode.com/problems/two-sum/',title:'Two Sum',verdict:'Accepted',timestamp:'2026-11-01T08:00:00Z',language:'cpp',assistance:'Unknown',codeKey:key}];
  s.messages=[{id:'question',role:'user',text:'Explain',timestamp:'2026-11-01T08:00:00Z',intent:'explain',evidenceIds:[],context:{codeKey:key}} as Workspace['messages'][number]];
  const get=f.objects.get;let reads=0;f.objects.get=async(user,key)=>{reads++;return get(user,key);};
  const archive=await f.backup.exportBackup(owner,s);assert.equal(reads,1);
  assert.equal(archive.codes.attempt,'int answer=42;');assert.equal(archive.codes['coach-question'],'int answer=42;');assert.equal(archive.sourceFiles.included,2);
  s.attempts[0].codeKey=await f.store.snapshot(owner,'empty','');
  const empty=await f.backup.exportBackup(owner,s);assert.equal(Object.hasOwn(empty.codes,'attempt'),true);assert.equal(empty.codes.attempt,'');
  const restored=await f.backup.restoreBackup(owner,s,empty);assert.equal(await f.store.readCode(owner,restored.attempts[0].codeKey),'');
  f.objects.get=async()=>{throw new Error('Database unavailable');};await assert.rejects(f.backup.exportBackup(owner,s),/Database unavailable/);
  f.objects.get=async()=>{throw new Error('Integrity check failed');};await assert.rejects(f.backup.exportBackup(owner,s),/Integrity check failed/);
  f.objects.get=get;await assert.rejects(f.backup.exportBackup(other,s),/denied/);
 }finally{await f.db.close();}
});

test('an incomplete backup cannot erase current sources or import a foreign reference before copying files',async()=>{
 const f=await fixture();try{
  const s=await f.store.load(owner),key=await f.store.snapshot(owner,'attempt','int answer=42;');
  s.attempts=[{id:'attempt',provider:'leetcode',providerId:'1',problemUrl:'https://leetcode.com/problems/two-sum/',title:'Two Sum',verdict:'Accepted',timestamp:'2026-11-01T08:00:00Z',language:'cpp',assistance:'Unknown',codeKey:key}];
  const archive=await f.backup.exportBackup(owner,s);delete archive.codes.attempt;
  // Even a legacy archive without coverage metadata cannot silently drop code.
  const restored=await f.backup.restoreBackup(owner,s,archive);assert.equal(restored.attempts[0].codeKey,key);
  const fresh=initialWorkspace();let writes=0;const put=f.objects.putImmutable;f.objects.putImmutable=async(...args)=>{writes++;return put(...args);};
  await assert.rejects(f.backup.restoreBackup(owner,fresh,archive),/missing source files/);assert.equal(writes,0);
  archive.workspace.attempts[0].codeKey=other+'/attempts/foreign.txt';
  await assert.rejects(f.backup.restoreBackup(owner,s,archive),/missing source files/);assert.equal(writes,0);
  assert.equal(s.attempts[0].codeKey,key);assert.equal(await f.store.readCode(owner,key),'int answer=42;');
 }finally{await f.db.close();}
});
