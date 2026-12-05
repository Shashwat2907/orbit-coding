# Roadmap weekly flow — 6 November 2026

## Scope and working journey

Roadmap now groups the selected date into a Monday–Sunday week, consistent with
Dashboard. Previous/next week shifts the selected date by seven days, preserving its weekday when returning to Dashboard. This week returns to today.
Both/DSA/Dev filters affect only the display. Weekly totals count unique tasks,
including approved continuation work, and completed learning outcomes remain
separate from an accepted solve. The former empty-day check ignored study
blocks: a continuation task could appear beside “No tasks scheduled.” Both the
rows and empty state now use the same grouped result.

A single weekly ledger replaces stacked day containers. Dates, daily study
budget, task status and the existing task inspector remain accessible. Study
budget means total daily capacity, not unallocated time. Opening a task exposes
its existing progress/completion journey. Plan revisions opens the existing
revision lists, where selected problems can be previewed and accepted as
recalls. Recovery still previews before changing dates. Schedule history keeps
its guarded Undo action; no new completion shortcut bypasses learning checks.

Extracted RoadmapWorkspace and a pure week-grouping helper from WorkspaceApp.
A date-to-task index replaces repeated block scans per task. TaskRow's optional
action label is used only here. No authentication, API, database, worker,
polling, provider call, package or extension change. Editorial generation stays
on; editorial polish and interviewer mode remain deferred.

## Skills and design decisions

Read-only project STE/better-ui guidance: plain action labels, current status
always visible, consistent graphite/porcelain surfaces and amber state cues,
44px controls and no decorative animation on filtering or weekly navigation.
Impeccable Operate/layout: work leads, supporting budget stays beside its date,
one ledger with separators, responsive stacking and existing system typography.
AGENTS.md and docs/design-system.md supersede historical green design notes.
The React review finds derived data computed without effects or new listeners,
memoized grouping, stable task/date keys, and native buttons without nested
interactive controls. The existing dialog motion remains unchanged.

## Verification and limits

720 automated tests pass, including new regressions for Monday/Sunday and
cross-year boundaries, continuation-only days, duplicate blocks, track filters,
unique outcome counts and input immutability. Existing revision-plan and task
completion persistence/concurrency protections pass. Type check and focused
lint pass. WorkspaceApp retains its pre-existing 30 lint errors and 2 warnings;
before/after counts match. No whole-repository clean-lint claim. The scoped
layout detector reports no findings.

The actual WorkspaceApp and components were checked against isolated sample
responses at desktop 1440×1000, tablet 820×1180, phone 393×852 and narrow light
320×800. Checked week navigation/return, filters, continuation visibility, empty
weeks, long titles, task and accepted-task learning entry, and the entire list
selection → preview → accept → Roadmap → Undo journey. Acceptance adds two
recalls; Undo removes those recalls and preserves the original tasks. No owner
records or real provider calls were involved. The sample task inspector uses
its existing cached-evidence fallback because its linked-evidence API is outside
the fixture; route regressions verify completion persistence. Console scan has
no errors. Native reduced-motion preference was not toggled; no new motion was
introduced. Evidence: work/roadmap-layout-2026-11-06/.

## Release

The tested production build `dpl_DtHo248tveiE3oNdiAXZUR2YMezh` is live at
https://orbit-coding.vercel.app. All 25 staged and 19 live page/access/signed-
download checks pass. The canonical alias resolves to the tested build. A
30-minute error/fatal scan returned no matching logs; this is limited observation,
not owner-session acceptance. The previous Dashboard build remains the rollback
target. No extension update is required. An earlier unpromoted stage was
superseded to preserve the selected weekday during navigation; type/lint and
source-hash checks were repeated before releasing the final build. The isolated
preview/tab are closed and viewport override reset. Review this checkpoint before
broadening the website UI pass.
