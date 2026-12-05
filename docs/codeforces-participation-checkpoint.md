# Codeforces participation checkpoint — 19 October 2026

## Behavior

Codeforces API submissions now retain their author participation type: official,
virtual, practice, out of competition or manager. Unsupported/missing types remain
unclassified; verdict, elapsed contest time and rating history never imply a type.
A later API refresh enriches an existing extension/imported submission without
duplicating it, discarding code/timing or generating analysis just for metadata.
Missing author data in a later response does not erase a previously observed type.

The profile now separates rated results from observed participation. Custom
participation and venue selectors filter the retained history; Gym/mashups remain
an independent venue because they can contain virtual or practice submissions.
Rows show accepted distinct problems and submission counts, not invented ranks.
Known virtual start times separate sessions; missing start times explicitly warn
that sessions may be combined. Ghost parties remain labeled as external activity
and are excluded from the headline participation counts. Practice counts refer to
contest problemsets with observed submissions, not contest attendance.

The aggregation uses all retained attempts during normal provider refresh, before
the public workspace's 200-attempt display bound. It updates automatically through
the existing worker/provider cadence. Full groups remain accessible through
progressive display and filters. Counts across types can overlap; they are not
added to canonical profile solves. No new API request, database schema, auth rule,
extension permission, AI request or paid service is required.

The implementation follows the documented Codeforces [Party and Submission
objects](https://codeforces.com/apiHelp/objects) and [user.status/user.rating
methods](https://codeforces.com/apiHelp/methods). Rating history remains a separate
source and cannot establish virtual/unrated attendance.

## Operational recovery

Live verification exposed an unhandled `ECONNRESET` event on a checked-out database
client, terminating the local worker. The existing pool listener only covered idle
clients. A scoped transaction listener now marks the checked-out connection broken,
prevents further statements/commit, returns a sanitized failure and discards the
client. The next transaction can acquire a fresh connection. The listener is
removed when the client is released; there is no global uncaught-error suppression.
Normal SQL/application failures retain their existing rollback/conflict behavior.
This follows the driver's [client error-event contract](https://node-postgres.com/apis/client)
and [pool lifecycle](https://node-postgres.com/apis/pool).

The app and worker were rebuilt and restarted with their existing configuration.
Later successful automatic passes were observed. Fault-injection tests establish
the recovery path; sustained hosted/network-failure operation is still a release
acceptance item. No database failover or destructive real-account fault injection
was performed.

## Verification

- **422 automated tests pass**, including classification validation, same-contest
  official/practice separation, repeated virtual sessions, Gym venue, missing
  starts, unknown types, ghost metadata, duplicates, repeated acceptance,
  full-history backfill and preservation through owner-isolated PostgreSQL storage.
- Connection-reset tests cover a dropped checked-out client, a disconnect between
  statements, no accidental COMMIT, sanitized errors, listener cleanup and a
  successful subsequent transaction. Existing rollback/ownership tests still pass.
- Type checking, focused lint, production website and independent worker builds
  pass. `git diff --check` passes. This is not a whole-repository lint certification.
- Live connected-account refresh: **59 attempts before/after, 37 accepted problems,
  59 classified PRACTICE submissions, zero unclassified, 37 practice contest
  problemsets, zero Gym groups and zero returned rated-history entries**. Both
  submission and rating requests succeeded. No missing activity was fabricated.
- User completed sign-in in the Codex preview. The new profile was then verified
  in the actual signed-in app, including Codeforces-only selection. Desktop
  1280×1000, tablet 820×1180 and phone 393×852 had no horizontal page overflow;
  phone custom selectors measure 44px high. Existing responsive sidebar identity
  remains contained at tablet size. Physical mobile is not certified by emulation.
- Synthetic component checks additionally exercised virtual and Gym filters,
  combined-filter empty results, progressively revealing older groups and Escape
  dismissal. No fixture records were added to the real account. The live resource,
  revision-list and development empty states also loaded; these reads do not verify
  their create/save/import journeys or represent all-screen design approval.

Evidence: `work/cf-participation-{regression,types,lint,connection-lint,build,worker-build}.log`,
`work/cf-participation-live-check.json`, and
`work/cf-participation-live-{desktop,phone}.jpg`. Source uses the read-only attached
STE/better-ui skills: clear source limits, existing palette and custom controls,
44px touch controls, visible labels/empty states, no decorative motion added.
No actionable UI-polish finding on the new participation surface. **Approve this
surface only**; broad Orby motion and the earlier audit findings remain open.

## Remaining acceptance

Real installed Codeforces problem → submit → final verdict → source/replay/active
time → journal/bookmark, with Orbit's tab closed, is still required. File-upload,
modern editor, navigation and offline queued captures need device checks too.
Attendance without a submission, inaccessible private/group work, local IDE time
and standings/rank outside rated history are not covered by this implementation.
LeetCode's existing missing-rank contest records remain unverified; this checkpoint
does not repair upstream LeetCode result coverage. No extension update is required
for the participation metadata, which is fetched on the backend.
