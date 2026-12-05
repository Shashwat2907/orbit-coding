import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile, readdir} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import {editorEvent} from '../lib/domain/editor-event.ts';
import {problemIdentity} from '../lib/domain/problem-history.ts';
import {solveTiming} from '../lib/domain/solve-timing.ts';
import {activeMilliseconds, mergeIntervals} from '../shared/replay.mjs';
async function fixture() {
  const sqlite = new DatabaseSync(':memory:'); sqlite.exec('PRAGMA foreign_keys=ON');
  for (const file of (await readdir(new URL('../drizzle/', import.meta.url))).filter(file => file.endsWith('.sql')).sort()) sqlite.exec(await readFile(new URL('../drizzle/' + file, import.meta.url), 'utf8'));
  for (const owner of ['first', 'second']) sqlite.prepare('INSERT INTO workspaces(owner,revision,data,updated_at) VALUES(?,?,?,?)').run(owner, 1, '{}', new Date().toISOString());
  const db = {prepare(sql) {let args = []; return {
    bind(...values) {args = values; return this;},
    async first() {return sqlite.prepare(sql).get(...args) || null;},
    async all() {return {results: sqlite.prepare(sql).all(...args)};},
    async run() {return {meta: {changes: Number(sqlite.prepare(sql).run(...args).changes)}};},
  };}};
  const objects = new Map();
  const bucket = {async put(key, value) {objects.set(key, value);}, async get(key) {return objects.has(key) ? {text: async () => objects.get(key)} : null;}, async delete(key) {for (const item of Array.isArray(key) ? key : [key]) objects.delete(item);}};
  const source = await readFile(new URL('../lib/server/editor-evidence.ts', import.meta.url), 'utf8');
  const script = ts.transpileModule(source, {compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext}}).outputText
    .replace(/^import .*;$/gm, '').replace(/^export \{.*\};?$/gm, '').replace(/\bexport /g, '').replace(/const \{ solveTiming \} = await import\([^;]+;/, '');
  const context = vm.createContext({editorEvent, crypto, TextEncoder, Date, Intl, activeMilliseconds, mergeIntervals, problemIdentity, solveTiming,
    environment: () => ({DB: db, BUCKET: bucket}), HttpError: class extends Error {constructor(status, text) {super(text); this.status = status;}}});
  vm.runInContext(script, context);
  return {sqlite, objects, schema: vm.runInContext('editorEvent', context), record: vm.runInContext('recordEditorEvents', context), settle: vm.runInContext('settleAttemptTiming', context), replay: vm.runInContext('editorReplay', context)};
}
const origin = Date.now() - 120000;
function event(sequence, activeMs, engagedMs) {
  return {eventId: crypto.randomUUID(), deviceId: 'd0000000-0000-4000-8000-000000000000', episodeId: 'e0000000-0000-4000-8000-000000000000', sequence,
    provider: 'leetcode', problemUrl: 'https://leetcode.com/problems/two-sum/', title: 'Two Sum', language: 'Unknown',
    occurredAt: new Date(origin + sequence * 5000).toISOString(), activeMs, ...(engagedMs === undefined ? {} : {engagedMs}), kind: 'focus', payload: {}};
}
test('real timing ingestion remains idempotent, owner scoped and backward compatible', async () => {
  const f = await fixture();
  try {
    const old = event(0, 2000), reading = event(1, 0, 5000), editing = event(2, 3000, 5000);
    const parsed = [old, reading, editing].map(value => f.schema.parse(value));
    await f.record('first', parsed); await f.record('first', parsed);
    assert.equal(f.sqlite.prepare('SELECT count(*) AS n FROM editor_events WHERE owner=?').get('first').n, 3);
    assert.equal(f.sqlite.prepare('SELECT engaged_ms FROM editor_events WHERE id=?').get(old.eventId).engaged_ms, null);
    assert.equal(f.sqlite.prepare('SELECT engaged_ms FROM editor_events WHERE id=?').get(reading.eventId).engaged_ms, 5000);
    assert.equal(f.sqlite.prepare('SELECT seconds FROM editing_activity WHERE owner=?').get('first').seconds, 5);
    assert.equal(f.sqlite.prepare('SELECT count(*) AS n FROM editor_events WHERE owner=?').get('second').n, 0);
    assert.equal(f.objects.size, 3);
    const attempts = [{id: 'attempt', provider: 'leetcode', providerId: '123', problemUrl: editing.problemUrl, title: 'Two Sum', verdict: 'Accepted', timestamp: editing.occurredAt, editorEpisodeId: editing.episodeId, language: 'cpp', assistance: 'Unknown'}];
    await f.settle({attempts}, 'first'); assert.equal(attempts[0].timing.observedSeconds, 5); assert.equal(attempts[0].timing.engagedSeconds, 10);
    const other = structuredClone(attempts); delete other[0].timing; await f.settle({attempts: other}, 'second'); assert.equal(other[0].timing, undefined);
    await assert.rejects(f.record('first', [{...reading, engagedMs: 4000}]), /reused with different content/);
    assert.equal(f.objects.size, 3);
  } finally {f.sqlite.close();}
});
test('new activity validation rejects inflated or contradictory durations but accepts old extension events', async () => {
  const f = await fixture();
  try {
    assert.equal(f.schema.safeParse(event(0, 2000)).success, true);
    assert.equal(f.schema.safeParse(event(1, 3000, 2000)).success, false);
    assert.equal(f.schema.safeParse(event(2, 0, 5001)).success, false);
    assert.equal(f.schema.safeParse(event(3, 0, -1)).success, false);
  } finally {f.sqlite.close();}
});

test('replay opens the linked solve and excludes later editor work instead of substituting a newer recording',async()=>{
 const f=await fixture();try{
  const start={...event(0,0),kind:'checkpoint',payload:{code:'int result = 0;'}},edited={...event(1,3000),kind:'edit',payload:{prefix:13,remove:1,insert:'1',baseSequence:0}},after={...event(2,0),kind:'checkpoint',payload:{code:'// work after submission'}},newer={...event(0,0),episodeId:crypto.randomUUID(),occurredAt:new Date(origin+20000).toISOString(),kind:'checkpoint',payload:{code:'// later single snapshot'}};
  await f.record('first',[start,edited,after,newer]);
  const latest=await f.replay('first',start.problemUrl);assert.equal(latest.episodeId,newer.episodeId);
  const linked=await f.replay('first',start.problemUrl,start.episodeId,undefined,edited.occurredAt);assert.equal(linked.episodeId,start.episodeId);assert.deepEqual(Array.from(linked.events,e=>e.sequence),[0,1]);assert.equal(linked.periods.find(p=>p.id===start.episodeId).sourceEvents,3);
  assert.equal((await f.replay('second',start.problemUrl,start.episodeId)).events.length,0);assert.equal((await f.replay('first','https://leetcode.com/problems/three-sum/',start.episodeId)).events.length,0);
 }finally{f.sqlite.close();}
});

test('an explicitly selected retained recording remains available outside the recent-period list',async()=>{
 const f=await fixture();try{const selected={...event(0,0),kind:'checkpoint',payload:{code:'selected source'}};await f.record('first',[selected]);for(let i=1;i<=31;i++){const newer={...event(0,0),episodeId:crypto.randomUUID(),occurredAt:new Date(origin+i*1000).toISOString(),kind:'checkpoint',payload:{code:'later '+i}};await f.record('first',[newer]);}
 const linked=await f.replay('first',selected.problemUrl,selected.episodeId);assert(linked.periods.some(p=>p.id===selected.episodeId));assert.equal(linked.events[0].payload.code,'selected source');
 }finally{f.sqlite.close();}
});
