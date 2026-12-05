# Active-use database transfer repair — 1 November 2026

Part of milestone 1b in the [personal product map](product-map.md). The owner
asked to continue functional work and stop the server when it is unnecessary.
The local website and worker are stopped; do not restart them just to poll usage.
Automatic editorial generation remains enabled for the next normal runtime start;
the owner explicitly deferred polishing only.

## Problem and repair

The previous fix reused an unchanged workspace snapshot. However, a newer
workspace revision from another process still downloaded every record body.
This matters when the website, capture handler and background worker overlap.
Changing one attempt should not transfer years of saved history again.

The repository now retains a bounded manifest of record identities, positions,
versions and database-generated content fingerprints alongside its detached
snapshot. When the root revision changes, PostgreSQL compares that manifest
against the owner's current records and returns:

- Bodies only for new or changed content.
- Small position/version changes for reordered but unchanged content.
- Tombstones for deleted identities, so removed records do not reappear.
- Fresh root metadata in the same repeatable-read transaction.

Content fingerprints also detect deletion/reinsertion of the same ID when a
per-row version restarts at one. A successful writer keeps known stamps for
unchanged rows and marks new/changed stamps as unknown until verified. Unknown
stamps remain explicit, allowing a later deletion to be detected. A failed or
stale write never publishes its candidate snapshot.

Owner validation, transaction-local access restrictions, optimistic root versions,
job fencing, immutable files, stored unknown fields and detached caller copies
are preserved. The four-owner/16 MiB serialized-cache bounds now include the
stamp manifest. A cold process or an evicted/oversized snapshot still requires
an initial complete read; there is no persistent external cache.

No database schema, role, authentication, provider-plan or user-data migration
was performed. No live production writes, AI calls or statistics resets were
needed for the fixture-based verification.

## Measurements

These are serialized SQL-result JSON sizes from the actual repository running on
an isolated PostgreSQL engine, not provider billing figures or full wire traffic.
All histories, captures and account IDs in these tests are synthetic.

| Scenario | Measured behavior |
| --- | --- |
| Initial read with 500 large historical messages | 3,757,153 returned JSON bytes, including root/configuration results and record fingerprints. |
| 30 small captures committed by another repository/process | 33,204 returned JSON bytes across the 30 refreshes; exactly 30 new record bodies. The full history is not fetched again. |
| Reverse the 500-message collection | 90,993 returned JSON bytes for position/stamp changes and metadata, without unchanged message text. |
| Compact manifests sent to the database | 2,453,977 JSON bytes total across the 30 capture refreshes plus the reorder. This is counted separately from database-to-app responses. |
| Cold reader after those changes | One complete initial history read, followed by normal revision checks. Cold-start transfer is not eliminated. |
| 60 idle background passes | One history read, no progress writes and no external provider calls. |

For scale only, the old changed-revision path could download roughly 3.7 MB of
history thirty times for the capture scenario. That estimate is not a live
before/after billing measurement. Metadata, auth, source/replay objects, protocol
overhead, retries and other projects can add usage beyond these tests.

Database-side fingerprinting exchanges some CPU work for reduced returned data.
The manifest also uses upload bandwidth and cache memory. Check actual compute,
transfer and latency under the intended host's cold-start/ordinary-use pattern;
do not claim this guarantees the whole app fits a free plan.

## Verification

606 tests pass with no skipped tests. New coverage includes:

- Active external changes to large histories; metadata-only edits; reorder and
  cold restart equivalence.
- Delete/reinsert with an identical ID, position and version.
- Writer-cache unknown stamps followed by an external removal or edit.
- Read failure followed by a clean retry, detached edits, and two owners using
  the same record ID without leaking or mixing data.

Existing rollback, concurrent editing, source/replay storage, queue, restore,
auth, capture and worker tests remain passing. TypeScript, focused lint, web build
and worker build pass. No frontend components or visual styles changed.

Evidence is kept in ignored `work/transfer-guard-2026-11-01`: `all-tests.log`,
`types-final.log`, `lint-final.json`, `web-build.log`, `worker-build-final.log`.
The built fix is ready for the next local start. It is not publicly deployed.

## Remaining release gate

1. Durable usage accounting, early warnings and optional-work backoff are now
   [implemented and enabled](usage-budget-checkpoint-2026-11-01.md). Capture queues,
   saved progress and bounded replay-retention maintenance are preserved.
2. Compare with actual provider measurements over normal use, including auth,
   replay/source downloads and cold starts. Do not measure by repeated full exports.
3. Complete one real new Zen solve through visible Tracker, timing and replay.
4. Proceed to private HTTPS hosting before the later feature/polish backlog.

Free-plan exhaustion is not ruled out by these tests. There is no new monthly
quota limiter or live usage dashboard in this checkpoint; those remain explicit
work rather than being inferred from a smaller synthetic transfer figure.

## Skills and references

Applied the user's read-only STE guidance and Neon's egress-optimizer workflow:
identify the repeated read, fix the query path, preserve behavior and measure.
No skills-folder files were changed. Built-in fingerprint functions are described
in [PostgreSQL's binary-string documentation](https://www.postgresql.org/docs/18/functions-binarystring.html);
no hashing extension or extra database privilege was installed.
