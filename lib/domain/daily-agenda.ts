import type { Workspace, Task } from './types';
import { blocks, complete, capacity } from './planning.ts';
import { minute } from './academic.ts';

export type AgendaEntry = { id: string; start: string; end: string; minutes: number; task?: Task; buffer: boolean; continuation: boolean };
export const clock = (n: number) => n === 1440 ? '24:00' : `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

// Only approved studyBlocks are presented as scheduled. Dates on imported tasks
// are not permission to invent exact times or silently repair the schedule.
export function dailyAgenda(s: Workspace, day: string) {
  const allocated = (s.studyBlocks || []).filter(b => b.date === day && /^\d{2}:\d{2}$/.test(b.time))
    .map(b => ({ ...b, start: b.time, end: clock(minute(b.time) + b.minutes), task: s.tasks.find(t => t.id === b.taskId) }))
    .filter(b => b.task && b.minutes > 0).sort((a, b) => a.start.localeCompare(b.start));
  const entries: AgendaEntry[] = [];
  for (const window of blocks(s, day)) {
    const start = minute(window.time), end = start + window.minutes;
    let cursor = start;
    for (const b of allocated.filter(b => minute(b.start) < end && minute(b.end) > start)) {
      const from = Math.max(start, minute(b.start)), to = Math.min(end, minute(b.end));
      if (from > cursor) entries.push({ id: `free-${day}-${cursor}`, start: clock(cursor), end: clock(from), minutes: from - cursor, buffer: false, continuation: false });
      cursor = Math.max(cursor, to);
    }
    if (cursor < end) entries.push({ id: `free-${day}-${cursor}`, start: clock(cursor), end: clock(end), minutes: end - cursor, buffer: false, continuation: false });
  }
  entries.push(...allocated);
  entries.sort((a, b) => a.start.localeCompare(b.start));
  const ids = new Set(allocated.map(b => b.taskId));
  return {
    entries,
    capacityMinutes: capacity(s, day),
    plannedMinutes: allocated.reduce((n, b) => n + b.minutes, 0),
    remainingMinutes: allocated.filter(b => !complete(b.task!)).reduce((n, b) => n + b.minutes, 0),
    unallocated: s.tasks.filter(t => t.date === day && !ids.has(t.id)),
  };
}
