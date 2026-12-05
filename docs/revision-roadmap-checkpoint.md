# Native revision and roadmap audit — 17 October 2026

This is a functional verification checkpoint. The restored UI, skills folder,
user schedule and saved outcomes were not redesigned or changed.

## Read-only native findings

The production Postgres repository and profile reader loaded the real mapped
workspace without writing records. It contains 739 tasks: 734 not started and
5 confirmed independent outcomes. There are no duplicate task IDs, missing/cyclic
prerequisites or reused completion evidence. All five completed tasks have a
confirmation record. No current task is awaiting a solved-to-learning confirmation.

The learning queue contains 96 recall opportunities: 36 have existing task slots
and 60 have no slot. Initial schedule approval is false; the queue therefore does
not invent missed approved work. Undated opportunities currently open the problem
journal and say to use a revision slot; a complete proposal action for those
opportunities still needs implementation. Do not label this auto-scheduling complete.

There are 112 saved attempts, 66 accepted verdicts, no missing linked tasks and no
linked task/problem conflicts. Eight attempts have stored timing, six of them
accepted learning attempts. None verifies a fresh accepted solve today after the
native extension cutover. Prior timing is not discarded or represented as absent.

Saved profile reads show 51 LeetCode attempts/27 observed unique solves and 59
Codeforces attempts/37 observed unique solves. These are captured/imported coverage,
not full lifetime platform totals. LeetCode has two saved contests without rank,
so neither is verified rated performance; Codeforces has no returned rated contest
entries. Both connections are partial. Contest IDs are not duplicated. These reads
do not replace a fresh comparison with the platforms or prove complete history.

Private evidence: `work/native-learning-journey-audit.json`. No code, credentials,
private notes or conversations were printed during the audit.

## Fixed: deliberately practising a future revision early

Previously submission matching filtered by planned date before considering the
selected task session. An early accepted solve could therefore attach to an older
same-problem task or remain unlinked to the intended revision. Completion evidence
also rejected any acceptance before the revision's planned day.

The matcher now gives an explicitly started, open matching session priority over
the date fallback. A future task without that session remains ineligible. Early
completion evidence must carry both the exact task ID and a saved matching session
ID, with the submission inside its start/end interval. Criteria, prerequisites,
assistance confirmation, evidence ownership and reuse checks remain required.
The planned date is preserved, and old imported acceptance cannot qualify merely
because it has the same problem URL.

This does not automatically infer a revision from every resubmission. Historical
captures delivered after a session closes still need deliberate association rules;
there is no bulk retroactive reassignment. No real task was completed during tests.

## Validation and remaining work

All 350 regression tests pass, including the real capture function → explicit early
revision → accepted outcome → evidence → independent/assisted confirmation flow in
isolated state. Negative cases cover unrelated/missing sessions, before-start and
after-end timestamps, unrelated problems and no explicit session. Type checking,
focused production-code lint, worker build and production rebuild pass. The local
preview and previously approved worker were restarted with this patch. Sign-in
responds and anonymous task-evidence reads remain denied. Logs are under
`work/revision-release-*`.

No controls or layout changed, so this patch does not claim fresh browser/mobile
or installed-device completion acceptance. The next revision implementation is an
actionable, capacity-aware proposal for an undated recall opportunity, reusing
suitable slots and requiring approval before dates change. Then finish profile/
contest source reconciliation. Follow [the release plan](implementation-through-deployment.md).
