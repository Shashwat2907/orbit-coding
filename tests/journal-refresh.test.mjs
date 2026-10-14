import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
async function reader(records, wanted, failOffset) {
  const source = await readFile(new URL('../components/ProblemWorkspace.tsx', import.meta.url), 'utf8');
  const body = source.match(/async function refresh\(\)\{(.*?)\}void refresh\(\)/s)?.[1];
  assert.ok(body, 'Use the actual journal refresh implementation.');
  const script = ts.transpileModule('async function refresh(){' + body + '}', {compilerOptions: {target: ts.ScriptTarget.ES2022}}).outputText;
  const requests = [], controller = new AbortController(); let saved = null, selected = 'already-selected';
  const context = vm.createContext({controller, historyCountRef: {current: wanted}, p: {id: 'problem'}, Map, encodeURIComponent,
    setData: value => {saved = value;}, setSelected: update => {selected = update(selected);},
    fetch: async input => {
      const q = new URL(input, 'https://orbit.test').searchParams, offset = Number(q.get('offset')), limit = Number(q.get('limit'));
      requests.push({offset, limit}); if (offset === failOffset) throw new Error('History read unavailable');
      return {ok: true, json: async () => ({attempts: records.slice(offset, offset + limit), total: records.length, next: offset + limit < records.length ? offset + limit : null})};
    },
  });
  vm.runInContext(script, context);
  return {run: vm.runInContext('refresh', context), controller, requests, state: () => ({saved, selected})};
}
test('journal refresh re-reads the viewed range so new middle records do not create pagination gaps', async () => {
  const records = Array.from({length: 701}, (_, i) => ({id: 'a-' + i, verdict: 'Accepted'})); records.splice(150, 0, {id: 'new-middle', verdict: 'Wrong Answer'});
  const h = await reader(records, 600); await h.run();
  assert.deepEqual(h.requests, [{offset: 0, limit: 500}, {offset: 500, limit: 100}]);
  assert.deepEqual(Array.from(h.state().saved.attempts, a => a.id), records.slice(0, 600).map(a => a.id));
  assert.equal(h.state().saved.next, 600); assert.equal(h.state().selected, 'already-selected');
});
test('a failed later page leaves the existing view untouched rather than replacing it with partial history', async () => {
  const h = await reader(Array.from({length: 700}, (_, i) => ({id: String(i)})), 600, 500);
  await assert.rejects(h.run(), /History read unavailable/); assert.equal(h.state().saved, null); assert.equal(h.state().selected, 'already-selected');
});
test('a closed journal cannot apply a completed background refresh', async () => {
  const h = await reader([{id: 'new'}], 100); h.controller.abort(); await h.run();
  assert.equal(h.state().saved, null); assert.equal(h.state().selected, 'already-selected');
});
