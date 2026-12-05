import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readMigrationArchive} from './migration-archive.mjs';
import {createPostgresConnection} from '../lib/server/postgres-connection.ts';
import {privateObjectsFromEnvironment} from '../lib/server/private-objects.ts';
import {readPostgresSnapshot} from '../lib/server/postgres-migration.ts';
import {canonical,evidenceDigest} from '../lib/server/migration-snapshot.ts';
import {PostgresLearningReads} from '../lib/server/postgres-learning-reads.ts';
import {PostgresReplayRepository} from '../lib/server/postgres-replay.ts';
import {problemIdentity} from '../lib/domain/problem-history.ts';
import {sheetContext} from '../lib/server/sheet-context-node.ts';
import {PostgresWorkspaceRepository} from '../lib/server/postgres-repository.ts';

// Read-only acceptance of the actual migrated records, before starting new work.
// It does not authenticate a browser session or contact learning/AI providers.
let db,stage='plan';
try {
 const [path,...extra]=process.argv.slice(2);if(!path||extra.length)throw new Error('Private plan required.');
 const plan=JSON.parse(await readFile(path,'utf8')),owner=plan.targetOwner;
 if(!(process.env.ORBIT_ALLOWED_USER_IDS||'').split(',').map(v=>v.trim()).includes(owner))throw new Error('Unapproved account.');
 const archive=await readMigrationArchive(plan.archiveDirectory);assert.equal(archive.archiveSha256,plan.archiveSha256);
 db=createPostgresConnection(process.env);const objects=privateObjectsFromEnvironment(process.env,db),reads=new PostgresLearningReads(db);
 const before=await readPostgresSnapshot(db,owner);assert(before);
 stage='tracker-profile';const tracker=await reads.tracker(owner);
 const rows=kind=>archive.snapshot.records.filter(row=>row.kind===kind).sort((a,b)=>a.position-b.position).map(row=>row.data);
 assert.equal(canonical(tracker.problems),canonical(rows('problems')));assert.equal(canonical(tracker.tasks),canonical(rows('tasks')));
 assert.equal(tracker.attempts.length,rows('attempts').length);
 for(const provider of ['all','leetcode','codeforces']) {
  const profile=await reads.profile(owner,provider);
  const expected=rows('attempts').filter(row=>['leetcode','codeforces'].includes(row.provider)&&(provider==='all'||row.provider===provider))
   .sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp)||b.id.localeCompare(a.id)).slice(0,8).map(row=>row.id);
  assert.deepEqual(profile.recent.map(row=>row.id),expected);
 }
 stage='journal-code';
 const attempt=tracker.attempts.filter(row=>row.codeKey&&row.provider!=='manual').sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp))
  .find(row=>tracker.problems.some(problem=>problemIdentity(problem.url)===problemIdentity(row.problemUrl)));
 assert(attempt);const problem=tracker.problems.find(problem=>problemIdentity(problem.url)===problemIdentity(attempt.problemUrl));
 const journal=await reads.journal(owner,problem.id);assert(journal?.attempts.some(row=>row.id===attempt.id));
 const sourceAttempt=rows('attempts').find(row=>row.id===attempt.id);
 assert.deepEqual(await objects.get(owner,attempt.codeKey),await archive.readObject(sourceAttempt.codeKey));
 stage='replay';const replay=new PostgresReplayRepository(db,objects),groups=new Map();
 for(const event of archive.snapshot.events){const group=groups.get(event.episodeId)||[];group.push(event);groups.set(event.episodeId,group);}
 const group=[...groups.values()].filter(group=>group.length<=30&&group.some(event=>event.kind==='checkpoint')&&group[0].problemUrl&&Date.parse(group[0].expiresAt)>Date.now())
  .sort((a,b)=>b.length-a.length)[0];assert(group,'A retained checkpoint episode is required.');
 const periods=await replay.periods(owner,group[0].problemUrl,group[0].episodeId);assert(periods.some(period=>period.id===group[0].episodeId));
 const recording=await replay.replay(owner,group[0].problemUrl,group[0].episodeId);
 const sourceEvents=await Promise.all(group.sort((a,b)=>a.sequence-b.sequence).map(async event=>JSON.parse(new TextDecoder().decode(await archive.readObject(event.objectKey)))));
 assert.equal(canonical(recording.events),canonical(sourceEvents));
 stage='sheet-origins';const state=await new PostgresWorkspaceRepository(db).load(owner);assert.equal(canonical(sheetContext(state)),canonical(plan.sheetMapping));
 const after=await readPostgresSnapshot(db,owner);assert.equal(evidenceDigest(before),evidenceDigest(after));
 console.log(JSON.stringify({trackerProblems:tracker.problems.length,attempts:tracker.attempts.length,tasks:tracker.tasks.length,
  platformProfileFilters:true,latestAttemptJournal:true,submittedCodeVerified:true,replayEventsVerified:recording.events.length,
  sheetOriginsVerified:true,readOnly:true,browserSessionVerified:false}));
}catch(error){console.error(JSON.stringify({migrationJourneyFailed:true,stage,code:/^[A-Z0-9_]{2,64}$/.test(error?.code||'')?error.code:undefined}));process.exitCode=1;}
finally{await db?.close();}
