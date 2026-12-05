# Native storage cutover — 17 October 2026

The local preview now runs the independent Next.js/Node app against Supabase
Postgres and private Storage. Its address is http://localhost:5173. This is a
local cutover, not a hosted release. The legacy workspace remains preserved and
its normal runtime is frozen to prevent competing writers.

## Migration evidence

The revision-4770 source archive was captured with both local previews stopped.
It contained 2,822 domain records across 15 kinds: 739 tasks, 250 problems, 23
checks, 108 attempts, 2 sessions, 111 messages, 43 insights, 3 proposals, 54 jobs,
6 connections, 1,283 search entries and 200 audit records. Three other kinds were
empty. It also contained 1,307 replay events, 7 activity days and 1,370 referenced
objects totalling 651,813 bytes.

The target was the exact existing Supabase Auth account verified during setup.
Every imported record, position, version, event, activity value and object byte
was reconciled against the archive. The explicit Sheets mapping was attached to
its existing connection, preserving the two original spreadsheet identities and
source row mappings. No spreadsheet or AI-provider request was made.

The source remains unchanged. The native recovery archive is at revision 4774;
a network-disabled disposable database restored it and accepted an identical
retry. A further comparison verified original record preservation, allowing only
the explicit Sheets mapping and system revision/timestamp changes. The original
encrypted credential still decrypts with the preserved server key. These checks
never printed its value.

Private archives, receipts and configuration are ignored under `work/` and must
not be published. They contain private learning data. The active server settings
are in ignored `.env.local`; `.dev.vars` retains the original key and the legacy
freeze flag. Never run legacy integration scripts against the native workspace.

## Working checks and limitations

- Direct native reads verified Tracker, profile filters, latest-attempt journal,
  submitted code, a 26-event replay and migrated sheet origins.
- Two independent real database clients submitted the same revision: one won,
  one was rejected as stale; user fields and record versions were unchanged.
- Unchanged saves now skip record inserts/deletes. Lock contention returns a
  conflict after a bounded wait instead of occupying the whole statement timeout.
- The native app, worker bundle and 331-test suite passed at migration time.
  The isolated Auth checks use fake accounts; they do not prove browser login.
- The real worker's check-only run verified connectivity for the mapped owner.
  That check did not process jobs; the approved live pass and running local
  loop are documented below.
- Real account sign-in is now confirmed: the user reports Tracker opens, and
  server diagnostics show an accepted credential request, a written session
  cookie, a verified completion request and authorized subsequent data requests.
  The preceding failures were Supabase `invalid_credentials`, not data loss.
  The automation browser has a separate unsigned session; no password or session
  was copied between browsers.
- A read-only current queue inspection found 37 complete reviews, no due analysis
  or coaching jobs and three Sheets jobs awaiting credentials. The attempted live
  worker pass was rejected by automatic approval review because broad processing
  can send additional saved code/chat context to Gemini. That rejected command did not run. The user subsequently explicitly approved
  automatic processing of existing/future captured code, problem context, previous
  attempts and up to six related coaching messages through the configured unpaid
  Gemini project, with private saved results, one due AI job per pass and preserved
  user edits. This does not authorize paid services, deployment or secret uploads.
  The approved bounded pass completed: exit 0, durable status `completed`, zero
  failures and revision 4833 → 4838. Existing attempts, notes and personal editions
  were preserved. It found no due AI request and consumed no coaching/analysis
  allowance; three Sheets setup jobs remain. This proves the real native worker
  path and receipt, not a fresh generated editorial or hosted closed-tabs run.


The disposable recovery rehearsal is not a hosted disaster-recovery drill or a
reverse migration into D1. The later sections record recovery after new writes,
installed extension pairing, fresh replay and automatic editorial generation.
Fresh accepted-attempt timing, hosted operation and closed-tabs worker acceptance
remain release gates.

## Next release gates, in order

1. On the next genuine accepted submission, verify captured timing is attached to
   the correct attempt. Fresh replay, pairing, journal reads and one automatic
   generated editorial are verified below; full algorithm correctness is not.
2. Verify connected platform/contest reconciliation and remaining learning journeys.
   Sheets credentials remain absent; do not describe that integration as verified.
3. Verify the prepared HTTPS device pairing at the real deployment origin,
   retaining signed-in pairing, device ownership and request-origin checks.
   Source preparation is complete; see the hosted-device checkpoint below.
4. Configure the prepared free web host and gated scheduler only after the free
   budget and concrete deployment settings are reviewed. No hosted service exists.
5. Verify ownership isolation, deployment health, hosted recovery and browser/Codex-
   closed operation before describing the release as complete. The local archive
   containing fresh native writes already passed a disposable restore.

See [free-tier hosting](free-tier-hosting.md) and
[the delivery backlog](completion-backlog.md). Interviewer mode remains deferred.

## Recovery after real writes and local automatic processing

The first active-writer export correctly failed its consistency check and was
not used. The local web writer was then paused for a new export and restarted
immediately after validation. The stable revision-4852 archive has 2,827 records,
1,307 replay events, 7 activity days and 1,371 objects / 651,894 bytes. Its SHA-256
is `b78f9409ec697c17570f6dcadd866aa7bb25ff13bd61948ad9c8c11ec72f3f45`.

A network-disabled disposable restore verified every record/event/object and an
identical retry. This archive includes new native writes after the initial move;
it is still a local restore rehearsal, not an online disaster-recovery drill.
Private evidence is in `work/native-after-worker-stable-archive.log`,
`work/native-after-worker-recovery.log` and its ignored archive directory.

After this recovery check, the approved local worker was enabled for the single
verified owner in private `.env.local` and started with `npm run start:worker`.
Its live log shows readiness and a completed tick with no failed accounts. The
loop checks once a minute and saves its own receipts. No browser tab or agent
request dispatches those ticks. The computer and local Node process must stay
running; this is not hosted or independently verified with Codex fully closed.
The free hosted schedule remains disabled. Temporary login diagnostics are off.

## Native re-pairing package — v0.8.11

The installed-device check needs re-pairing to the migrated owner. The queue
previously stopped at an old-owner event, so even new-owner events could be
blocked after reconnect. The new package selects only the paired owner/origin's
events, retains every older/unknown event untouched and shows the held count
separately. It never relabels or sends old events to the new owner. Successful
reconnect clears stale connection errors and the previous owner's relay date;
a fresh local pairing prefers the canonical localhost tab.

Eight queue tests and 25 related capture/device/package/workflow checks pass.
Packaging validated all 18 scripts for Chromium-compatible encoding and syntax;
the served ZIP at that checkpoint was v0.8.11 and matched the local package size.
The user subsequently confirmed installed re-pairing; a fresh device grant and
captured events verify that path. No old queue was deleted.
An explicit held-capture review/export interface remains a public-account
readiness item; held events still count toward the existing queue capacity bound.

## Installed recording and automatic editorial acceptance — 17 October

The installed v0.8.11 extension paired with the real native account. A recovered
accepted submission for “Divide Intervals Into Minimum Number of Groups” reached
the correct journal with its source preserved. The local worker automatically
completed one analysis job using one analysis allowance. Its generated Brute,
Better and Optimal sections pass the editorial completeness checks; the submitted
C++ section exactly matches the captured source. This verifies automatic generation
and persistence, not compilation or proof of each generated algorithm.

The user's subsequent Jump Game typing test produced five fresh events in one
recording: checkpoint, edit and three focus pulses. Reading the real private files
through the production replay repository reconstructed two distinct code states
without a sequence gap. The replay is playable. Interval-union measurements are
505 ms of editor activity and 18,793 ms of engaged problem time. No private source
was printed. This test contains no new accepted submission, so final solve-time
attachment to a genuine attempt remains unverified. Evidence is in ignored
`work/native-jump-game-replay-check.json` and `work/native-capture-journal-check.json`.
Arc computer-use permission was unavailable; these are backend/source checks,
not a claim of observing the installed replay controls on screen.

The additional v0.8.12 package separates local queue storage from network delivery,
so a waiting sync cannot hold up settings or recording messages. Acknowledgements
preserve items enriched during an earlier request. Ten queue regressions and 33
focused capture/device/replay tests pass; packaging validates 18 scripts and focused
lint passes. v0.8.12 is prepared, but installed behavior is only confirmed for
v0.8.11. Do not ask the user to repeat the successful typing test solely to install
this protection. Existing permissions, owner binding and held-event retention remain.

## Hosted device preparation — v0.8.13

[The hosted-device checkpoint](hosted-device-checkpoint.md) replaces the earlier
loopback-only release blocker with exact configured HTTPS audience/host checks,
verified-session pairing/revocation and origin-specific extension packaging. It
removes the old hard-coded Sites host from the extension. All 348 regression
checks, production sign-in fixtures, type/lint and web/worker builds pass. The
local preview has restarted; the local download keeps hosted selection disabled.
No deployment or real hosted pairing occurred. Existing installed acceptance is
still v0.8.11, so another user reload is not required just to finish this source
checkpoint. Hosted proxy behavior, installed capture and closed-tabs processing
remain deployment acceptance gates.
