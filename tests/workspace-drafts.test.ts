import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspaceDraftStore,hasWorkspaceDrafts} from '../lib/client/workspace-drafts.ts';
test('workspace drafts stay separate by note, conversation and workspace instance',()=>{
 const store=createWorkspaceDraftStore(),other=createWorkspaceDraftStore();store.saveNote('same','Note draft','Baseline');store.setChat('same','Chat draft');assert.equal(store.note('same')?.text,'Note draft');assert.equal(store.chat('same')?.text,'Chat draft');assert.deepEqual(other.getSnapshot(),{});assert.equal(hasWorkspaceDrafts(store.getSnapshot()),true);
});
test('a successful send clears only the matching submitted text and source',()=>{
 const store=createWorkspaceDraftStore();store.setChat('a','First');store.setChat('a','Later');store.sentChat('a','First','typed');assert.equal(store.chat('a')?.text,'Later');store.setChat('a','Later','dictation');store.sentChat('a','Later','typed');assert.equal(store.chat('a')?.source,'dictation');store.sentChat('a','Later','dictation');assert.equal(store.chat('a'),undefined);
});
test('an unchanged failed request reuses its ID, while another payload gets a new one',()=>{
 const store=createWorkspaceDraftStore(),first=store.beginSend('a','payload one')!;assert.equal(store.beginSend('a','payload one'),null);store.finishSend('a',first,false);assert.equal(store.beginSend('a','payload one'),first);store.finishSend('a',first,false);const changed=store.beginSend('a','payload two')!;assert.notEqual(changed,first);store.finishSend('a',changed,true);assert.notEqual(store.beginSend('a','payload two'),changed);
});
test('stale completion cannot unlock a newer request, and pending work survives a view unmount',()=>{
 const store=createWorkspaceDraftStore(),first=store.beginSend('a','old')!;store.finishSend('a',first,false);const second=store.beginSend('a','new')!;store.finishSend('a',first,true);assert.equal(store.pending(),true);assert.equal(store.beginSend('b','other'),null);assert.equal(hasWorkspaceDrafts(store.getSnapshot()),true);store.finishSend('a',second,true);assert.equal(store.pending(),false);
});
test('saved/discarded notes remove only their own draft and listeners see immutable snapshots',()=>{
 const store=createWorkspaceDraftStore();let updates=0;const stop=store.subscribe(()=>updates++),initial=store.getSnapshot();store.saveNote('a','draft','base');const changed=store.getSnapshot();store.saveNote('a','draft','base');assert.equal(updates,1);assert.deepEqual(initial,{});store.setChat('b','question');store.discardNote('a');assert.equal(store.chat('b')?.text,'question');assert.equal(Object.keys(changed).length,1);stop();store.saveNote('a','saved','saved');assert.equal(store.note('a'),undefined);
});
test('a reverted note remains protected during a pending save and keeps later text after acknowledgement',()=>{
 const store=createWorkspaceDraftStore();store.saveNote('a','base','base',true);assert.equal(hasWorkspaceDrafts(store.getSnapshot()),true);store.saveNote('a','base','submitted',false);assert.equal(store.note('a')?.text,'base');assert.equal(store.note('a')?.saved,'submitted');store.saveNote('a','submitted','submitted');assert.equal(hasWorkspaceDrafts(store.getSnapshot()),false);
});
