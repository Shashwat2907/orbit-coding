# Reschedule unstarted recalls — 4 November 2026

Tracker → Revision lists already supports bookmarks, selection and capacity-aware
recall previews. Its existing planner deliberately kept an allocated recall in
place. This checkpoint adds an explicit way to move untouched, scheduled recalls
into a new planning window, without creating duplicate open tasks.

## User journey

Select problems, choose **Plan selected recalls**, and enable **Reschedule
unstarted recalls**. The option is off by default. Start date, window and new-task
estimate use the existing controls. A saved pending preview can also be adjusted
to enable or disable rescheduling. Its choice survives reload and adjustments.

The preview labels rescheduled recalls and shows their original and proposed
dates, exact work blocks and any reserved buffer. Accepting applies only the
shown allocations. A problem that cannot fit keeps its original schedule. New
recalls still use the estimate; an existing recall keeps its identity, notes,
criteria, remaining effort and buffer reservation. Bookmarks and solve counts stay
separate from scheduling. No dates change while creating the preview.

An in-progress, solved, blocked/deferred or otherwise begun open recall stays in
place. Logged effort, saved instruction steps, task-linked coaching, sessions,
submissions, unfinished prerequisites and multiple open recalls prevent moving
that work. Completed outcomes remain intact; selecting their bookmark can still
create a separate future recall through the existing flow.

## Allocation and persistence

For an eligible recall, release only its existing reservations in the private
preview, then allocate its work and recorded buffer within the selected window.
Other tasks, absences, calendar busy time, daily capacity and weekly DSA share
remain protected. If a full placement fails, restore its original reservations
before considering the next selected problem. This prevents another entry from
using capacity that still belongs to the unplaced recall.

The accepted plan uses the existing guarded commit and undo rules. Undo restores
the exact previous blocks and dates; later task work or schedule changes still
prevent destructive undo. The optional `reschedule` field is stored on the
existing proposal record. Missing fields retain old behavior. No database schema,
authentication, provider, credential, extension or paid-service change is needed.
There is no new polling or automatic rescheduling.

## Verification and boundaries

All 682 automated tests pass. Regression coverage includes default-off behavior,
allocated/unallocated reservation accounting, partial-placement rollback,
protected work, buffers, exact undo, option preservation and explicit opt-out.
The actual owner-scoped route was exercised against an isolated Postgres engine:
create/accept/reload/undo retains the flag, task ID, notes and bookmarks; foreign
ownership, changed schedules and invalid boolean inputs are rejected. An absence
in that fixture remained protected when choosing the new date.

The actual RevisionLists, RevisionPlanDialog and TaskWorkspace components were
rendered with current CSS and synthetic records. Desktop 1440×900, tablet
820×1180 and phone 393×852 checks cover default-off preview, adjustment, saved
preview reload, failed acceptance, retry, accepted-date reload, undo and reopening
the same recall with its notes intact. The started recall remained on its old day.
The phone checkbox label is 44px tall; phone/tablet widths have no horizontal
overflow. A joined date/criteria line found on phone was separated into its own
paragraph. The inspected preview's console had no errors. Viewport overrides and
the temporary local server were removed after checking.

These are isolated domain/API/UI checks. No real owner task or bookmark was
created, moved, completed or deleted to obtain acceptance. Physical Safari/iPhone
keyboard behavior, motion frame pacing and owner use of the new option remain
unverified.

## Skill decisions

Use the project's read-only STE and better-ui skills plus Impeccable's scoped
copy/refinement guidance. Preserve the incumbent design, checkbox pattern,
responsive Dialog and reduced-motion behavior. The earlier context loader's
historical design text does not override `AGENTS.md` or `docs/design-system.md`.
The mechanical detector returned no findings on the changed component. A full
website redesign stays separate; `/impeccable init` remains available for that
later product/design pass.

| Severity | Location | Before | After | Why |
| --- | --- | --- | --- | --- |
| Medium | `components/RevisionPlanDialog.tsx` move details | New date text joined the criteria line on phone | Separate date paragraph | The proposed change must be readable before acceptance |

Approve the inspected rescheduling controls. No broader UI or motion approval is
claimed. Evidence is in `work/revision-rescheduling-2026-11-04/`.

## Release result

Production deployment `dpl_AzNqPXeC1WvGFbynMVE7aFHDCd8A` is live at
https://orbit-coding.vercel.app; the canonical alias was verified after promotion.
The production build and four source-release tests passed. Nineteen staged
page/access checks and three staged signed-download checks passed before
promotion, followed by nine live access/redirect checks and nine live
browser/download/security checks. The new deployment's 30-minute error/fatal log
scan returned no records; it is not a long-term monitoring guarantee.

Refresh the website normally to load the option. No extension update or pairing
action is required. No real schedule was moved during verification. Tracker
controls and saved-chat checks remain next; editorial polishing and Orby
streaming remain deferred as previously recorded.
