# Complete a task and finish its focus — 4 November 2026

The owner asked to move to the next features. This is the first everyday-use
checkpoint, scoped to task completion from Dashboard/Roadmap. Existing revision
lists, manual tracking, filters, notes and saved-chat features already have
implementations and isolated tests; this checkpoint does not claim fresh owner
acceptance for all of them.

## Reproduced failure and result

The real task PATCH handler confirmed a learning outcome while leaving its open
focus session running. TaskWorkspace then closed and discarded the unsaved
closing reflection. The isolated Postgres route regression failed on the running
timer before the repair.

Completion now saves the outcome, task notes/steps, closing reflection and the
matching focus-session end in one workspace commit. The confirmation explains
this and its action reads **Complete task & finish session** when a focus is open.
Completing a task without focus retains the existing confirmation. Finishing only
the focus session remains a separate action and does not complete the task.

The shared finish operation retains existing focus-time accounting, minute
rounding, assistance attribution and reflection appending. This is the optional
focus timer; captured solve/reading/editing time remains separate and unchanged.
No platform acceptance, solve, mastery or AI job is invented by this action.

## Safeguards

- Criteria, prerequisite, assistance, current resource-unit version and captured
  versus explicitly self-reported evidence requirements remain enforced.
- The client identifies the focus session it expects to finish. The server rejects
  a replacement, a remotely closed session or an old client omitting that guard
  while focus is open. Unrelated tasks' open sessions are untouched.
- A reflection keeps the identity of the session for which it was typed; a later
  save cannot silently attach it to a replacement timer.
- Duplicate completion, rejected concurrent commits, invalid criteria and another
  owner's request do not add time or partially persist a task outcome. Existing
  guarded workspace-conflict retries retain the original field/session guards.
- A failed save leaves notes, reflection and confirmation choices in the form.
  No credential, schema, browser pairing or paid-service change is required.

## Verification

The isolated route tests use the real handlers and a local Postgres engine, with
fixture accounts only. They cover active/paused focus, standalone finish, accepted
submission evidence, self-reporting, assistance, reflection, repeated completion,
wrong owner, failed criteria, replaced/closed sessions and optimistic-write
failure followed by a guarded retry.

The actual TaskWorkspace, shared dialog, controls and current app CSS were rendered
in a temporary browser preview with synthetic data. Desktop 1440×900, tablet
820×1180 and phone 393×852 were checked. Completion changed the outcome and ended
the timer; a simulated failed save retained both drafts, and retry saved them.
The phone/tablet completion button remains 44px tall, all content stays within the
viewport, and the tablet assisted outcome was checked separately. The preview's
console contained no errors. The viewport override and temporary server were
removed afterwards. This is isolated UI verification, not an action on the
owner's real task history or a physical Safari/iPhone test.

STE, the project's read-only better-ui guidance and Impeccable's narrow-copy
workflow guided the change. Preserve the incumbent palette/layout; context loaded
a historical design file, superseded by `AGENTS.md` and `docs/design-system.md`.
The mechanical detector returned no findings for the changed component. Full UI
redesign stays separate; `/impeccable init` can document product context for that
later pass without blocking this repair.

| Severity | Location | Before | After | Why |
| --- | --- | --- | --- | --- |
| Medium | `components/TaskWorkspace.tsx` completion action | Did not explain the open timer/reflection consequence | Explicit combined action and nearby explanation | Users can predict what confirmation saves |

The inspected completion control is approved. Wider UI redesign and real-device
motion/keyboard behavior are not certified by this scoped pass.

Evidence: `work/task-completion-2026-11-04/`. Broader revision-list, Tracker and
saved-chat checks remain next; Orby streaming and editorial polish stay deferred.

## Release result

All 676 automated tests, type checking, scoped lint and four release-package tests
pass. The production build completed successfully. Eighteen staged access/page
checks plus three signed-download checks passed before promotion. Nine live
access/redirect checks and nine live browser/download/security checks passed after
promotion. The canonical domain points to deployment
`dpl_CanudhRK9pFxroeH5wpKRbZ9dCkV` at https://orbit-coding.vercel.app.

A normal website refresh loads the combined completion action. No extension
update, re-pairing, account migration or local server is needed. The owner has not
yet confirmed this task-completion journey on real progress; no fake outcome was
written to obtain that acceptance. Other everyday controls remain next.
