import assert from 'node:assert/strict';
import {test} from 'node:test';
import {dashboardActivity} from '../lib/domain/dashboard.ts';
import type {Attempt} from '../lib/domain/types';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {ownedTransaction} from '../lib/server/postgres-repository.ts';
import {alice,bob,learningStorage} from './fixtures/learning-storage.ts';

const day='2026-12-08';
const url='https://leetcode.com/problems/two-sum/';
function attempt(id:string,timestamp:string,overrides:Partial<Attempt>={}):Attempt {
  return {id,timestamp,providerId:id,provider:'leetcode',problemUrl:url,title:'Two Sum',
    verdict:'Accepted',language:'cpp',assistance:'Unknown',...overrides};
}

for(const backend of ['d1','postgres'] as const)test(backend+' selected day retains exact totals and preview with only owned attempt fields',async t=>{
  const state=initialWorkspace(),other=initialWorkspace();
  state.attempts=[
    attempt('before','2026-12-07T18:29:59.9999999Z'),
    attempt('start','2026-12-07T18:30:00Z'),
    attempt('end','2026-12-08T18:29:59.9999999Z',{problemUrl:url+'description/'}),
    attempt('after','2026-12-08T18:30:00Z'),
    attempt('offset','2026-12-08T08:30:00+0530',{provider:'manual',verdict:'wrong answer'}),
    attempt('legacy-rfc','Tue, 08 Dec 2026 12:30:00 GMT',{provider:'codeforces',verdict:'OK',problemUrl:'https://codeforces.com/contest/1/problem/A'}),
    attempt('fixture','2026-12-08T17:00:00Z',{title:'Local validation fixture'}),
    attempt('local-test-old','2026-12-08T17:00:00Z'),
    ...Array.from({length:241},(_,i)=>attempt('same-'+i,'2026-12-08T13:00:00Z')),
  ];
  other.attempts=[attempt('bob-capture','2026-12-08T17:00:00Z')];
  const f=await learningStorage(backend,state,other);t.after(f.close);
  if(f.sql)await ownedTransaction(f.sql,alice,tx=>tx.query(
    "UPDATE orbit_runtime.records SET occurred_at=NULL WHERE owner=$1 AND kind='attempts' AND id IN ('legacy-rfc','end')",[alice]));
  const projected=(await f.reader.dashboardDay(alice,day))!;
  assert.deepEqual(dashboardActivity(projected,day),dashboardActivity(state,day));
  assert.equal(dashboardActivity(projected,day).submissions,245);
  assert.equal(dashboardActivity(projected,day).acceptedSubmissions,244);
  assert.equal(dashboardActivity(projected,day).solvedProblems,2);
  assert.equal(dashboardActivity(projected,day).recentAttempts.length,4);
  assert.deepEqual(Object.keys(projected.attempts[0]).sort(),['id','problemUrl','provider','providerId','timestamp','title','verdict']);
  assert.deepEqual(dashboardActivity((await f.reader.dashboardDay(bob,day))!,day),dashboardActivity(other,day));
  const empty='2026-12-10';
  assert.deepEqual(dashboardActivity((await f.reader.dashboardDay(alice,empty))!,empty),
    dashboardActivity({revision:state.revision,attempts:[]},empty));
  assert.equal(await f.reader.dashboardDay('00000000-0000-4000-8000-000000000003',day),null);
});

test('D1 selected day reads the original workspace layout without migrating it',async t=>{
  const state=initialWorkspace(),other=initialWorkspace();
  const f=await learningStorage('d1',state,other);t.after(f.close);
  const {d1}=f;
  assert.ok(d1);
  // A stale normalized child row is ignored while the legacy root is active.
  await d1.prepare('INSERT INTO attempts(owner,id,position,data,updated_at) VALUES(?,?,?,?,?)')
    .bind(alice,'normalized',0,JSON.stringify(attempt('normalized','2026-12-08T10:00:00Z')),'2026-12-08T10:00:00Z').run();
  state.attempts=[attempt('legacy','2026-12-08T00:00:00+05:30'),attempt('previous','2026-12-07T12:00:00Z')];
  await d1.prepare('UPDATE workspaces SET storage_version=1,data=? WHERE owner=?')
    .bind(JSON.stringify(state),alice).run();
  assert.deepEqual(dashboardActivity((await f.reader.dashboardDay(alice,day))!,day),dashboardActivity(state,day));
  const root=await d1.prepare('SELECT storage_version FROM workspaces WHERE owner=?').bind(alice)
    .first<{storage_version:number}>();
  assert.equal(root?.storage_version,1);
});
