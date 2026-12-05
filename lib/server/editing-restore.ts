import type {Workspace} from '../domain/types';
export type EditingActivityRow = {day: string; seconds: number; intervals: [number, number][]};
export type ActivityVersion = {day: string; version: number};
const restores = new WeakMap<Workspace, {rows: EditingActivityRow[]; expected: ActivityVersion[]}>();
// Both backends apply this plan atomically with the workspace revision update.
export function stageEditingActivityRestore(state: Workspace, rows: EditingActivityRow[], expected: ActivityVersion[]) {
  restores.set(state, {rows, expected});
}
export function editingActivityRestore(state: Workspace) {return restores.get(state);}
