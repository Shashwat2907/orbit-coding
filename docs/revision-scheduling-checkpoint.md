# Revision-list scheduling — 18 October 2026

The [4 November rescheduling extension](revision-rescheduling-checkpoint-2026-11-04.md)
adds an explicit opt-in exception for untouched allocated recalls. The behavior
below remains the default.

## Working journey

In Tracker → Revision lists, select up to 30 problems and choose **Plan selected
recalls**. Set a future start, a 1–90 day window and a 15–120 minute estimate for
new recalls. Preview exact study blocks before accepting. Adjusting replaces the
pending preview; dismissal changes no tasks, dates or bookmarks. A saved pending
preview can be reopened after reload, including from Roadmap.

The allocator protects existing blocks and unallocated dated work, absences,
calendar busy intervals, available windows, homework/exam limits and the existing
weekly DSA share. It does not move unrelated work or recover overdue work. A
problem that cannot fit stays visibly unplaced; acceptance schedules only entries
shown as new/reused. Failed partial allocations consume no capacity.

An unstarted, unallocated, ready recall for the same canonical problem is reused
with its ID, criteria, notes and remaining effort preserved. A recall with work,
linked observations/sessions, an allocated block, unfinished prerequisites, or a
blocked/deferred/solved state stays in place with an Open recall action. Several
open recalls for a problem also require deliberate review. No duplicate open
recall is created from another list. Missing problem references remain unplaced.

New recalls are private Orbit tasks without a Google Sheets source row. Their
edits, session completion and accepted captures do not enqueue invalid sheet jobs.
Imported tasks still use the existing mapped mirror checks. Accepted recalls are
available in Dashboard/Roadmap and open the existing learning-outcome interface.
Acceptance alone does not record mastery or a platform solve. Fresh evidence and
confirmation follow the existing rules, and bookmarks remain in the collection.

Undo restores earlier blocks/dates and removes only the new tasks created by the
plan. It refuses to overwrite later task edits, sessions, same-problem submissions,
linked coaching, completion or changed availability/calendar. Unrelated provider
metadata, theme changes and workspace revision advances do not invalidate a plan.
Changing a selected list before approval requires a fresh adjusted preview.

## Persistence and isolation

Uses existing owner-scoped workspace/task/proposal storage and root compare-and-
swap commits. No schema, Auth, policy, SDK, credential, paid service or hosting
change. `/api/revision-plans` accepts bounded inputs, obtains the current account
through the existing write-origin/Auth check, and never accepts an owner or task
payload from the browser. The general plan route rejects recall-specific proposals
so they cannot bypass recall approval/undo rules. Each preview stores a compact
schedule fingerprint; full task text is not duplicated in the fingerprint.

Original backup compatibility is retained: proposal fields pass through the
existing record schema, and pending restored previews are rejected until rebuilt.
The existing three-way background merge preserves accepted tasks, blocks and
proposal status. No demonstration plan or task was written to the real account.

## Verification

- 373 automated checks pass. New tests cover clock overlaps, daily/weekly capacity,
  protected dated work, calendar/absence handling, full rollback of unplaced effort,
  fractional imported durations, same-problem reuse, blocked/begun work, stale
  approvals, undo safety, completion evidence and bookmark retention.
- The actual route persists LC/CF preview → adjust → accept → reload/background
  merge → undo through the native Postgres repository on an isolated PostgreSQL
  engine. Foreign owner/proposal/list, arbitrary owner payloads and stale schedule
  approval are rejected. Local tasks create no sheet job; imported capture still
  does. These are isolated checks, not a fresh signed-in installed-device solve.
- Type checking, focused changed-code lint and production web/worker builds pass.
- Browser checks use the actual WorkspaceApp and domain allocator with synthetic
  records. Desktop, 820×1180 tablet and 393×852 phone checks cover selection,
  persistent pending preview, adjustment, a partially fitting plan, acceptance,
  task opening, reload, undo, dismissal, failed preview preservation and retry.
  Mobile preview has no horizontal overflow (393px client/scroll/viewport width).
- Real account schedule changes, a fresh browser-to-extension accepted recall,
  physical phone keyboards and animation frame pacing remain unverified. Existing
  capture/completion safeguards are retained; builds do not prove those journeys.

Evidence: `work/revision-planning-{regression,types,lint,build,worker-build}.log`,
`work/revision-plan-phone.jpg` and `work/revision-plan-desktop.jpg` (synthetic UI).

## Skills and UI review

Applied the attached read-only `ste` and `better-ui` skills. Preserve the existing
palette, checkbox/control patterns, Dialog/mobile slide and its reduced-motion
behavior. Selection has a static count and an explicit Clear selection action;
missing references cannot be selected through the bulk control. This checkpoint
adds no decorative animation or icon system. Supabase's JSONB documentation was
reviewed; the changelog markdown endpoint remained unavailable. No Supabase API or
schema change was made. [JSONB guidance](https://supabase.com/docs/guides/database/json).

No actionable UI-polish findings on the inspected scheduling surfaces. Approve
those surfaces; general Orby animation smoothness was not inspected or approved.

## Next checkpoint

Review usefulness: link a specific code change and evidence to a concrete next
practice action, then evaluate representative fixes, pivots, unchanged attempts,
missing code and fresh recalls. Broader unscheduled review-opportunity planning,
resource bookmarks, full live CF acceptance and profile/contest reconciliation
remain in the release plan. Hosting decisions, the 3D landing and interviewer mode
remain deferred.
