# Actionable reviews — 18 October 2026

## Working journey

Review now gives each finding direct actions derived from its owned evidence:
open the specific attempt comparison, open the related task or coaching message,
inspect a recorded development change, or save its problem to a named revision
list. A Review → bookmark → View list journey reaches the existing recall planner.
It creates no solve, task or date merely by collecting a problem.

Two primary actions remain visible; additional linked actions and confidence
limits are expandable. Search and a recoverable Dismissed findings view are
available. The page renders 20 findings at a time, with a Show more control.
Search-selected findings are brought to the front. The restored palette and
existing dialog/mobile slide are retained; this is a functional checkpoint.

Useful / Not useful, dismissal/restoration and corrections persist privately.
Feedback has its own version and a fingerprint of the finding plus its linked
source references. Unrelated workspace updates can continue; conflicting feedback
or a changed finding is rejected. A correction draft remains visible, shows the
new finding and requires an explicit compare/rebase or replacement before saving.
Closing an unsaved correction uses the existing draft guard.

Feedback survives background regeneration in separate workspace metadata rather
than relying on generated text retaining it. A changed finding resurfaces despite
an earlier dismissal. A correction from an earlier version stays visibly marked
as earlier; rating a new version does not silently reconfirm that correction.
Corrections and prior feedback are supplied to the next analysis of that attempt.
Saving feedback does not itself request AI or assert that a correction is true.
The existing journal editorial repair flow can request regeneration; this pass
adds no bulk automatic rewrite of historical reviews or dependent findings.

## Evidence and quality rules

- The journal opens the previous source explicitly referenced by a saved review.
  If that source is missing, it says so and does not substitute a different pair.
- New generated changes require quoted snippets that match captured current or
  previous source. Unsupported change claims are withheld, not presented as facts.
  If no supported change remains, the comparison is uncertain and its next step
  asks for inspection/trace rather than repeating the unsupported diagnosis.
- Identical full captured source is unchanged even if the model says fix/pivot or
  the platform verdict/runtime changes. This does not change a saved revision
  practice label, accepted verdict or learning outcome.
- Without earlier source, the result is a baseline without a change/improvement
  claim. Truncated source and missing statement/constraints retain explicit limits.
  A matching quote does **not** verify the model's interpretation or algorithm.
- Conflicting manual/platform source associations stop analysis before an AI
  request or budget spend. The original records remain preserved.
- Repeated final failures are actionable only after the latest captured acceptance,
  if any. Pending/running verdicts and failures already followed by acceptance are
  excluded from the unresolved-attempt finding. A confirmed independent recall
  can retire historical assistance until later captured help provides a new trigger.
- Exact duplicate advice for one problem is collapsed to the latest comparison.
  Unchanged resubmissions and zero-line diffs do not inflate the Review feed.
  Every attempt and its saved review remains available in its problem journal.
- Submitted C++ and personal editorial edits remain preserved. Generated reference
  algorithms and walkthroughs are unexecuted; this pass does not grade C++ or
  establish global optimality, reasoning ability or platform-wide proficiency.

Review metadata is indexed once per projection for evidence actions rather than
repeatedly scanning all records per card. Read projection derives current findings
without waiting for an agent, model request or a one-off repair by the assistant.

## Storage and compatibility

Uses the existing owned Postgres/workspace storage and root compare-and-swap.
No database schema, RLS, Auth, SDK, secret, paid service or hosting change.
Feedback is bounded to 500 findings, 4,000 correction characters each, with
validated shape/version/fingerprint on backup and restore. Older backups default
to no feedback. Existing per-attempt reviews, source snapshots, editorial editions,
private device grants and revision collections remain compatible.

The reviews route obtains the existing authenticated account, checks request
origin, rejects foreign finding IDs and unexpected owner fields, and never accepts
an arbitrary navigation target. Actions are resolved from the server's owned
records. Anonymous writes remain denied. The legacy correction request shape
retains strict root-version checking; new controls use feedback/source versions.

## Quality evaluation

| Case | Expected result / observed isolated check |
| --- | --- |
| Actual map-lifetime fix | Quotes identify map placement across the loop; next trace uses `[3,3]`, target `6`; opens exact WA → AC comparison |
| Accumulator-width change | Quotes match, but return-type overflow remains an explicit verification issue; matching a quote is not semantic proof |
| Method-pivot example | Actual quoted structures retained as an AI interpretation, with no mastery claim |
| Identical revision source, new verdict | Classification becomes unchanged, practice stays revision, no extra improvement card |
| Invented map / generic evidence | Claim withheld; uncertain comparison with an inspection step |
| Missing earlier code / truncated context | Baseline or uncertainty, not a fabricated improvement |
| Conflicting manual problem association | No AI request, no analysis budget spend |
| Repeated failures then acceptance | Unresolved-problem finding retires; history stays in the journal |
| Assisted history then confirmed recall | Opportunity retires until later help, without rewriting historical assistance |
| Changed finding during correction | Save rejects, draft stays, latest evidence can be explicitly adopted |

These are small, hand-reviewed synthetic cases plus actual route/worker tests.
They do not prove general Gemini response quality on the user's full history.

## Verification

389 automated checks pass. Native PostgreSQL-engine tests exercise owned feedback
save/reopen, concurrent progress, stale source/feedback rejection, foreign ownership,
background merge and regeneration. Actual backup/restore retains corrections and
private grants. Provider-output tests check source preservation, unchanged revision,
withheld invented snippets, context feedback and association conflicts without live
provider requests. Existing worker and capture checks remain passing.

Type checking, focused new-code lint and production web/worker builds pass.
Broader pre-existing lint findings are not claimed resolved.

The actual WorkspaceApp was browser-tested with synthetic records on desktop,
820×1180 tablet and 393×852 phone: exact comparison, journal feedback surface,
bookmark/create/View list, failed feedback save/retry, reload, dismiss/restore,
concurrent correction/rebase, saved correction and mobile unsaved-close guard.
Phone card width equals its scroll width (343px); page has no horizontal overflow.
Coaching/development action IDs are unit-checked against existing read routes;
a fresh installed CF, microphone/voice or real-account learning completion was
not tested here. No synthetic data was written to the real account.

Evidence: `work/review-actions-{regression,types,lint,build,worker-build}.log`,
`work/review-actions-desktop.jpg`, `work/review-actions-phone.jpg`.

## Skill decisions and remaining work

Applied read-only `ste` and `better-ui`; skills files remain unchanged. Existing
static status, focus/selection cues, 44px controls and guarded Dialog/mobile slide
are reused. No decorative animation, palette redesign or new icon system was added.

No actionable UI-polish findings on the inspected Review surfaces. Approve these
surfaces; Orby's animation frame pacing, physical keyboards and full-history model
accuracy are not covered by this approval.

Next checkpoint: Codeforces work/submit/journal acceptance and platform-profile/
contest reconciliation. Larger review-quality evaluation, compiled reference
solutions, user outcome/action usefulness over time and dependent-finding automatic
re-analysis remain further work. Structured resources/development discovery,
3D landing/interviewer mode and hosting decisions retain their deferred scope.
