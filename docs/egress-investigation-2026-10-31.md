# Egress investigation — 31 October 2026

Orbit's backend repeatedly downloaded whole workspace histories. This is an
application data-access problem; changing the hosting provider alone would carry
the same behavior to the new provider. Fixes are implemented and verified locally.
The retired app and worker remain stopped. No cloud records, authentication,
billing settings, credentials or database schema were changed by this audit.

## Evidence and attribution

The owner's screenshot reports **209.88 GB uncached egress** for **all projects**
in the organization, for 20 October–20 November. This is transferred data, not
database size. The same screenshot shows about 52 MB of stored database data.

Asked to select Orbit and expand Egress, the owner reported Database API usage
of **49 MB**, Storage in kilobytes, and approximate daily Shared Pooler figures
of **41, 2, 5, 35, 75, 18, 15, 1, 5 GB**. Those figures total approximately
**197 GB**. They confirm Shared Pooler as the dominant reported service; rounded
daily figures do not reconcile every byte of the organization total. Other
projects' historical contributions and the exact billing export remain unknown.

[Supabase's egress documentation](https://supabase.com/docs/guides/platform/manage-your-usage/egress)
distinguishes PostgREST's **Database Egress** from **Shared Pooler Egress** for
backend SQL connections through Supavisor. The small Database API number therefore
does not mean SQL traffic was small. Pooler traffic is not double-counted as
Database API traffic.

Read-only SQL statistics on Orbit confirmed the following queries, all under
the restricted **orbit_app** database role:

| Query path | Calls | Rows returned |
| --- | ---: | ---: |
| Full workspace record load | 74,015 | 219,727,493 |
| Download all saved records before comparing a commit | 13,275 | 38,416,663 |

Statistics last reset on **10 October at 00:37 UTC**, with zero statement-entry
evictions. The database started on 10 October at 00:39 UTC. These counters cover
a longer period than the screenshot's billing cycle, so they are not an exact
byte reconciliation of its 209.88 GB. A second read during the audit showed the
same counts; the stopped runtime was not continuing those queries.

At inspection, one workspace contained **3,224 records**, **3,717,140 JSON bytes**
and **1,930 bytes of root metadata**. Largest current collections were problems
(1,172,609 bytes), the search index (571,731), schedule proposals (530,546), tasks
(524,671) and attempts (445,159). Stored row width changes over time. Multiplying
historical returned rows by today's average JSON width estimates about **298 GB**
across both query patterns since 10 October. This is a scale estimate, not metered
egress: it excludes protocol overhead and uses current rather than historical
row widths. The actual provider attribution above is the stronger billing evidence.

Only aggregated counts, sizes, normalized query patterns and role names were
retrieved. No full learning-history download or SQL statistics reset was needed.

## Cause in the code

- The minute-based background pass starts by loading the whole workspace.
  Four unconditional checkpoints also reloaded it when their stage did nothing.
  Changed stages loaded it again for a three-way merge.
- Each commit additionally selected all old record JSON into Node just to find
  changed/deleted rows. A tiny preference edit could download the entire history.
- The native service constructed a fresh repository on each call, with no shared
  revision-checked snapshot. Idle passes repeated the same transfer.
- Browser refresh already has revision-based HTTP conditional responses. That
  protection did not stop the worker's own database reads and commit comparisons.

At today's record size, five full reads per minute would transfer roughly
26.8 GB of record JSON per 24 running hours, before commit comparisons or protocol
overhead. This is an illustrative rate for the identified path, not an observed
24-hour measurement or a claim that the worker ran continuously every day.

## Implemented repair

1. Unchanged synchronization checkpoints read the small revision value and load
   fresh state only when it changes. Observation merges reuse the unchanged base;
   stale commits still retry against current state.
2. Commit comparison executes inside PostgreSQL under the existing root lock.
   It returns only changed/deleted identities instead of every old JSON document.
   SQL JSONB comparison also avoids writes caused solely by object key order.
3. Each native process shares a repository with detached, revision-checked owner
   snapshots. A database root read still runs inside an owner-scoped transaction
   on every load. Another process's revision invalidates the snapshot. Successful
   commits publish a new snapshot only after the transaction commits.
4. Snapshot storage is capped at four owners and 16 MiB of serialized UTF-16
   payload per repository. Oversized snapshots are not retained. Closing storage
   discards the repository. This is an in-process optimization, not a new external
   cache service or durable data store.

Owner isolation, row-level security, transaction boundaries, optimistic versions,
lease fencing, retries, history, deletions, replay, source files, AI reservations
and user-written editorial content remain in place. No feature was removed.

## Verification

- **561 tests pass**, no skipped tests. Production Next build, standalone worker
  build, TypeScript and focused lint pass.
- With **2,000 synthetic historical records**, unchanged save responses contained
  **81 JSON bytes** across SQL result rows; a one-record edit returned **137**.
  These measure serialized result JSON, not total wire traffic or upload volume.
- With approximately **3.7 MB of synthetic history**, **60 idle synchronization
  passes fetched full history once**: **3,712,205 returned JSON bytes** total for
  that full-history query. The former path performed five full loads per idle
  pass, or 300 reads for this scenario. Revision/status and other small query
  responses are additional traffic and are not included in this measurement.
- Tests cover a separate reader seeing another process's commit, mutation
  isolation, owner isolation, insertion, deletion/reordering, stale writes,
  transactional rollback and a concurrent user edit arriving after a revision
  check. Existing lease loss, provider-account changes, deadlines, AI allowance
  reservation and editorial-edit preservation tests also pass.
- Built-worker process checks pass crash/resume, durable editorial completion,
  restart without duplicate inference, shutdown, failed-tick exit status and
  execution deadline. They use disposable SQL and blocked external transports.

Local evidence is in `work/personal-release-2026-10-31/egress-tests.log`,
`egress-measurements.log`, `egress-build.log` and `egress-built-worker.log`.
Tests are `tests/sync-egress.test.ts` and `tests/postgres-workspace.test.ts`.

## What remains before resuming normal online use

- This repair does **not** reset Supabase's exhausted allowance or repair the
  blocked Auth service. Existing quota restrictions and the owner's separate
  own-auth/database decision still apply.
- Verify the repaired real workload's daily pooler transfer after an authorized
  runtime/database target becomes available. Do not restart the retired worker
  merely to collect a billing experiment. The local fixtures do not prove a live
  monthly usage total or that the entire app will fit any free allowance.
- Cache misses, restarts and revisions committed by another process can still
  require a full workspace read. Saves still upload the candidate state for the
  database-side comparison. Further incremental reads/writes should be driven by
  measured use, especially if adopting short-lived serverless instances.
- Timing reconciliation separately fetched about five million compact event rows
  across 2,584 calls. It is a smaller additional source and remains a candidate
  for targeted queries. It was not silently removed or mixed into this repair.
- The owner clarified that **a managed database is acceptable** while Orbit keeps
  its own backend/authentication. No replacement provider has been provisioned,
  and the rejected Supabase auth migration remains rejected.
