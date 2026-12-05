import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moduleAt} from './fixtures/module-at.ts';
import {initialWorkspace} from '../lib/server/initial-workspace-node.ts';
import {sheetContext} from '../lib/server/sheet-context-node.ts';
import type {Workspace} from '../lib/domain/types';

test('legacy sheet mapping preserves its original source rows while native mappings have no fallback',()=>{
  const seed={tasks:[{id:'task',date:'2026-10-15',dateDerived:true}],problems:[{id:'problem',difficulty:'Medium',pattern:'Window',revision:'Yes',assistance:'Partial'}],checks:[{id:'check'}]};
  const legacy=moduleAt<{sheetContext(s:Workspace):ReturnType<typeof sheetContext>}>('lib/server/sheet-context.ts',{'./legacy-seed':{default:seed}});
  const mapping=legacy.sheetContext(initialWorkspace());assert.equal(mapping.checkRows.check,7);assert.equal(mapping.taskOrigins.task.dateDerived,true);
  assert.equal(mapping.problemOrigins.problem.difficulty,'Medium');
  assert.throws(()=>sheetContext(initialWorkspace()),/not connected/);
});
