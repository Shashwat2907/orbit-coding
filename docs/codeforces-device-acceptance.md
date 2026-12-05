# Codeforces installed-device acceptance — prepared 19 October 2026

Follow-through: the user tested the general Submit page with 2276E on v0.8.11.
Only an earlier 2275A reading event arrived. [v0.8.14 fixes general-form problem
recognition](codeforces-general-submit-checkpoint.md); installed recording and
submission acceptance await rechecking after reload. The original zero-event
baseline below is historical, not the current event count.

This is a pending acceptance check, not a claim that the installed extension works
on Codeforces. The participation/profile checkpoint is already verified separately.

## Baseline and readiness

A read-only check of the approved account found 59 historical Codeforces attempts,
with zero source snapshots, timing associations or replay associations. There are
zero Codeforces editor events. Three unexpired pairing records exist, but the
backend does not establish which extension version is currently installed in Arc.
The current downloadable local extension package is v0.8.13. Do not replace or
remove an installed extension's local queue to perform this check.

Only supported browser editor activity can be recorded. Work in VS Code or another
local IDE and file uploads do not establish editor-replay/active-time coverage.
The website tab may close after direct pairing; the local backend and computer
must remain running. Submitted code, judge runtime and active solve time are
different evidence and must not substitute for one another.

Private aggregate evidence: `work/codeforces-capture-baseline.json`. The ignored
`work/check-codeforces-capture.mjs` reads metadata only, prints no code or secrets,
and can be rerun against the same explicitly allowlisted account.

## First device step — awaiting user

1. In Arc, open the chosen Codeforces problem's Submit page and use the website's
   editor for this test. Check the selected problem matches the intended one.
2. Confirm Local Orbit pairing and enable “Editor replay & active editing time”
   in the popup. Refresh Codeforces after any extension reload.
3. Close Orbit website tabs while leaving its backend running. Read/edit normally
   for about 30 seconds, without submitting yet.
4. Supply the problem URL and popup version. Inspect new backend events, correct
   canonical problem identity, multiple source states, replay gaps and captured
   foreground/editing/engagement periods before progressing to submission.

Do not claim source playback from a single unchanged snapshot or infer historical
time from submission timestamps. No real coding submission is made by the agent.

## Subsequent acceptance

After recording is verified, use a normal user-authored submission and its exact
submission URL to check own-submission association, final verdict, source and
episode linkage. Verify the correct journal opens, timing settles through the
accepted verdict, repeated submissions preserve earlier attempts, and background
analysis/editorials arrive without an Orbit tab. Confirm applicable free-budget
deferrals visibly remain pending. Preserve user editorial edits.

Still required: actual modern editor behavior, form navigation, file-upload
coverage limits, pending/final verdict handling, own-row association, offline
queue replay, expiry/revocation and authentic independent revision acceptance.

## Worker diagnostics added during preparation

The completion receipt again became stale while a live worker logged generic
waiting ticks. An isolated read found no active lease, which alone cannot determine
why an earlier tick waited. The worker now logs its tick time, missing-workspace,
not-due and busy/rescheduled counts and maximum schedule lateness, without owner
IDs, credentials or provider text. A busy/rescheduled tick is not reported as
successful processing. The return contract and scheduling/retry/lease policy are
unchanged. No schedule, date or learning record was changed for diagnostics.

The worker was rebuilt/restarted; the first instrumented tick completed with zero
failures and no wait reason. This is current liveness evidence, not a long-duration
root-cause or reliability certification. Follow later diagnostic ticks rather than
restarting repeatedly without understanding the cause.

423 automated checks, type checking, focused worker lint and the worker build
pass. Evidence uses `work/cf-capture-{regression,worker-tests,types,worker-lint,worker-build}.log`.
The read-only attached STE skill guides instructions; no visual change or skills
folder edit was made. Website sign-in/session and the installed extension remain
unchanged by this preparation.
