# Availability preferences — 7 November 2026

## Working journey

Availability now saves in explicit sections: one date, the normal week, recurring
study windows and reminders. Planned absences and companion motion remain direct
controls. Typing or leaving a field no longer submits a partial normal-week form.
Daily saves merge only that date’s college/homework values, preserving captured
capacity overrides and every other date.

Every section carries the saved values it was based on. Unrelated captures or
other dated edits can be safely retried after a workspace revision conflict.
Changes to the same section produce a visible conflict instead of overwriting the
other device. Repeating an already-saved value is safe after a lost acknowledgement.
Existing legacy PATCH calls, onboarding, appearance saving and authentication are
preserved. No database migration, provider change or new polling was introduced.

Failed saves retain drafts and show feedback within the modal. A delayed reply
updates the saved baseline without replacing newer typing. Date drafts remain
separate while the dialog is open. Reset explicitly loads the latest saved values.
One action is in flight per dialog. Recovery preview/restore require saved or reset
sections. Dialog Back/Close/Escape protect unsaved changes; full browser navigation,
reload and process termination do not persist these local preference drafts.

## Design decisions

Applied the read-only STE/better-ui guidance, Impeccable hardening/craft floor and
React quality checklist. Preserve the existing graphite/porcelain modal, entrance,
close, focus return and reduced-motion behavior. Clear section saves replace
unpredictable blur writes. Feedback uses text, controls wrap, inputs are 16px and
actions have 44px minimum targets. This refines one operating surface; it is not
the requested entire-website redesign.

## Verification

- 804 automated tests pass; 16 focused preference tests cover actual component,
  domain helper, client retry and authenticated route behavior with mocks.
- Daily merge preservation, zero/empty initial baselines, repeated acknowledgements,
  genuine field conflicts, strict dates/times/ranges, overlap validation, legacy
  calls and mixed-payload rejection are covered. No real owner preferences changed.
- TypeScript and focused ESLint pass. Impeccable detector reports no findings.
- Actual WorkspaceApp/current CSS in an isolated synthetic fixture: desktop
  1280×720, tablet 820×1180 and phone 390×844. Failed save/retry, native date
  switching, invalid block rejection, seven-second delayed save/newer typing,
  unsaved dismissal and reset/recovery enablement checked. Tablet/phone modal
  scroll width equals client width; phone input text 16px and save action 44px.
- Preview stopped, agent-created tab closed and temporary viewport reset.

Receipts and phone evidence: `work/availability-preferences-2026-11-07/`.
Real-device acceptance and real-owner schedule changes are not claimed from
synthetic checks. Initial empty study windows and zero setup targets remain valid
comparison baselines; newly saved values keep the existing configured ranges.

## Scope remaining

Identity overflow outside forms, remaining account surfaces and the full website
redesign are separate checkpoints. Real-device capture/reply latency remains open.
Automatic editorial generation stays on; editorial polishing and Resources stay
on hold. Chrome v0.8.25, signed Zen v0.8.24 and installed Safari remain unchanged.

## Live release

Live at https://orbit-coding.vercel.app/?view=dashboard. Deployment
`dpl_GXEFMAg2JkYqs486VwjHJVQSrve4` is READY and assigned to the canonical domain.
41 staged checks and 36 live checks passed. Rollback deployment:
`dpl_7TnHB1GCL5QVbSFe92d6HkT6yzfd`. The 30-minute error/fatal log query returned
no matches; this is a limited observation, not an availability guarantee.
Release receipt: `work/availability-preferences-2026-11-07/release.json`.
