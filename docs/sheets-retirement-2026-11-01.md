# Sheets retirement and current backup — 1 November 2026

The owner removed Google Sheets updates from scope and deferred editorial
polishing. No editorials, analysis jobs, coaching functionality or imported
learning records were deleted. Automatic editorial generation remains unchanged
while an optional question about also pausing generation awaits the owner.

## Removed

- Google Sheets connection card, credential inputs, retry button and obsolete
  scheduling copy. The existing palette, layout and motion are preserved.
- Sheets integration API/provider support, Google token refresh and external
  spreadsheet writer. The built worker contains no Sheets API/token endpoint.
- Queue creation from task edits/completion, sessions, tracked-problem notes and
  assessments, resource progress, plans, revision plans, captured solves and
  development outcome links. These actions still save their own progress.
- The actual owner's 26 Sheets jobs and one Sheets connection, with optimistic
  revision protection and equality checks on all preserved learning collections,
  settings, AI usage, credentials for other services and extension grants.

Legacy job/type and import mapping compatibility remain for archives. The store
normalizes old Sheets data on load/save, public state excludes it, new accounts
do not offer it and processing aggregates ignore old retired jobs. Stale requests
cannot configure or retry Sheets through the real integration endpoint.
Original Google spreadsheets are untouched. Imported source rows/provenance,
roadmap items, notes, schedules and progress remain intact.

## Validation and activation

599 tests pass, none skipped; TypeScript, focused lint, web and independent worker
builds and whitespace checks pass. Tests cover imported/local solve confirmation,
revision scheduling, session/task edits, development reflection persistence,
legacy migration provenance, API rejection of the retired provider and safe
retirement of old state. Five pre-existing any-type lint findings remain in the
untouched provider refresh implementation; no whole-codebase lint-clean claim.

Current runtime: supervisor 17842, web 17845, worker 17846. Auth readiness passed,
Firefox/Chromium download routing passed, the Firefox ZIP returns 200, and private
workspace requests remain 401 without sign-in. The real owner has one active Zen
grant; queued analysis is 21 and Sheets is zero. The signed extension is unchanged
and needs no reinstall. Refresh the website to load the updated UI bundle.
No normal Zen browser/profile access or preview sign-in was requested.

## Backup/recovery work completed next

Before removal, a private current backup preserved 3,319 records, 2,430 available
private file references and 1,846 unavailable historical references. Available
bytes total 1,168,723; hashes and a stable source snapshot were checked.
A separate offline local database restored the backup, closed/reopened, then
verified the records and all available bytes. The 26 retired jobs remain in this
private pre-change archive for rollback; they cannot reactivate the removed
writer. Original source/backups remain untouched.

This is **partial historical file recovery**, not a claim that every old replay
or source file is available. Actual login hashes are not copied into this
rehearsal: it uses a synthetic ownership row and preserves the original UUID.
The original encryption key and private account recovery procedure are still
required. An off-machine backup, automatic unattended backup schedule, full
historical byte recovery, web/worker hosting and two-device hosted acceptance
remain separate work. The web app still depends on the owner's Mac.

Private evidence: work/remove-sheets/{retirement-receipt.json,
pre-change-backup-rehearsal.json,live-readiness.log,all-tests-final.log}.
Skills folders were read only and were not changed.
