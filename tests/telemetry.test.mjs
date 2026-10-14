import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createProblemClock} from '../shared/problem-clock.mjs';
import {editBetween} from '../shared/replay.mjs';
async function harness() {
  let at = Date.parse('2026-10-14T09:00:00Z');
  let tick = at;
  const events = [], messages = [], documentListeners = new Map(), windowListeners = new Map(), timers = [];
  const editor = {closest: selector => selector.includes('monaco-editor') ? editor : null};
  const statement = {closest: selector => selector.includes('description_content') ? statement : null};
  const page = {provider: 'leetcode', problemUrl: 'https://leetcode.com/problems/two-sum/', title: 'Two Sum'};
  const document = {hidden: false, activeElement: null, hasFocus: () => !document.hidden,
    querySelector: () => null, addEventListener: (type, handler) => documentListeners.set(type, handler)};
  const window = {addEventListener: (type, handler) => windowListeners.set(type, handler), postMessage: data => messages.push(data)};
  const location = {origin: 'https://leetcode.com', href: 'https://leetcode.com/problems/two-sum/'};
  const sandbox = vm.createContext({document, window, location, OrbitProblemContext: {read: () => page},
    createProblemClock, editBetween, performance: {now: () => tick}, Date: class extends Date {static now() {return at;}}, crypto,
    chrome: {runtime: {sendMessage: async message => {
      if (message.type === 'capture-settings') return {ownerId: 'owner', deviceId: 'device', replayEnabled: false};
      events.push(message.payload); return {ok: true};
    }}, storage: {local: {set: async () => {}}}},
    setInterval: fn => timers.push(fn), setTimeout, clearTimeout});
  const script = (await readFile(new URL('../extension/telemetry.js', import.meta.url), 'utf8')).replace(/^  const \{.*\} = await import\(.*\);$/gm, '');
  await vm.runInContext(script, sandbox); await new Promise(resolve => setTimeout(resolve, 0));
  const settle = () => new Promise(resolve => setTimeout(resolve, 0));
  return {events, messages, page, location, document, editor, statement,
    at: delta => {at += delta; tick += delta;}, jumpWall: delta => {at += delta;},
    async interact(target) {document.activeElement = target === editor ? editor : null; documentListeners.get('pointerdown')({target}); await settle();},
    async pulse() {await timers[0](); await settle();},
    async hide(hidden) {document.hidden = hidden; documentListeners.get('visibilitychange')(); await settle();},
    async verdict(verdict) {windowListeners.get('message')({source: window, origin: 'https://leetcode.com', data: {channel: 'orbit-platform', type: 'verdict', payload: {...page, verdict}}}); await settle();},
  };
}
test('actual content script measures reading without code requests or replay and stops in a hidden tab', async () => {
  const h = await harness(); assert.equal(h.events.length, 0);
  h.at(1000); await h.interact(h.statement); h.at(4000); await h.pulse();
  assert.equal(h.events[0].engagedMs, 4000); assert.equal(h.events[0].activeMs, 0);
  assert.deepEqual(Object.keys(h.events[0].payload), []);
  assert.equal(h.messages.some(m => m.channel === 'orbit-editor-request'), false);
  h.at(1000); await h.interact(h.editor); h.at(4000); await h.pulse();
  assert.equal(h.events[1].activeMs, 4000); assert.equal(h.events[1].engagedMs, 5000);
  h.at(1000); await h.hide(true); h.at(4000); await h.pulse();
  assert.equal(h.events[2].activeMs, 1000);
  h.at(5000); await h.pulse(); assert.equal(h.events.length, 3);
});
test('actual content script uses a new period for another problem and ends post-acceptance idle counting', async () => {
  const h = await harness(); h.at(1000); await h.interact(h.editor); h.at(4000); await h.pulse();
  const first = h.events[0]; await h.verdict('Accepted'); h.at(5000); await h.pulse();
  assert.equal(h.events.length, 1);
  h.page.problemUrl = 'https://leetcode.com/problems/three-sum/'; h.page.title = '3Sum'; h.location.href = h.page.problemUrl;
  h.at(1000); await h.interact(h.statement); h.at(4000); await h.pulse();
  assert.notEqual(h.events[1].episodeId, first.episodeId); assert.equal(h.events[1].problemUrl, h.page.problemUrl); assert.equal(h.events[1].activeMs, 0);
});

test('system clock changes cannot inflate the content script activity duration',async()=>{
 const h=await harness();h.at(1000);await h.interact(h.editor);h.jumpWall(60000);h.at(4000);await h.pulse();
 assert.equal(h.events[0].activeMs,4000);assert.equal(h.events[0].engagedMs,4000);
});
