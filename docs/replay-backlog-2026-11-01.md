# Replay backlog repair — 1 November 2026

The owner showed an accepted submission alongside an extension popup with
**4,085 captured events waiting to sync**, and a separate “Queued 0 recent
attempts” history message. These counted different things. The saved attempt
timestamp matched the screenshot; the replay backlog was uploading events from
23 October. No queue was cleared, and pairing was not reset.

## Delivery changes

- v0.8.20 sends up to **30 recording events per packet**, bounded at approximately
  450 KB, instead of two. It re-reads priority before each packet, putting new
  submissions ahead of old replay events. Successful submission delivery
  notifies the open website immediately, before continuing the replay drain.
- Each pass yields after at most 120 events or ten seconds between requests.
  Successful passes schedule another pass after a short yield while their own
  queue remains nonempty. Network failures retain the queue and fall back to
  normal retries; empty queues do not cause constant database polling.
- Concurrent flush requests coalesce instead of creating a long chain of
  redundant upload jobs. Queue writes stay independent from network delivery.
  Only acknowledged unchanged entries are removed, and other owners/targets
  remain untouched. The minute alarm remains a durable fallback if the browser
  suspends a short continuation timer.
- The popup separates submissions, replay events and profile updates, shows
  syncing/waiting state, and labels the old history count as a **last history
  scan**. Its count updates from storage changes. Existing visual styling stays.

## Database changes

Replay capture now saves immutable files through bounded object batches, then
inserts event metadata and merges activity intervals in one owner-scoped
transaction. Thirty new events take **five transactions instead of 91** with the
old per-event path. The same root lock still serializes deletion/capture; owner
isolation, content hashes, episode identity, unique sequences and retention
remain enforced. Serialization conflicts retry without repeating file uploads.
Acknowledgement is returned only after the batch settles.

An identical queued event can also repair a private file missing after migration:
database storage inventories keys without returning source bytes, saves only
missing files and rechecks deletion under the root lock. Existing event IDs do
not increase recorded time again. Unsupported inventory adapters retain their
previous idempotent behavior.

## Evidence and current state

- **591 tests pass**, none skipped. Coverage includes a 4,085-event queue,
  continuation without another alarm, Unicode packet-size limits, new-submission
  priority, failure retention, atomic rollback, time deduplication, missing-file
  repair, episode deletion races and reconstruction.
- Production web and independent worker builds, TypeScript, focused server lint
  and `git diff --check` pass. All 21 packaged extension scripts pass Chromium
  UTF-8/syntax checks. The existing whole-codebase lint backlog is unchanged.
- An isolated Neon test branch acknowledged thirty disposable events in
  **4,351 ms / five transactions**; the identical retry took **885 ms / two
  transactions**. This measures the repository against hosted PostgreSQL, not
  the complete browser/API path or guaranteed queue-clearing time. The test
  endpoint was suspended afterward and verified idle. Real learning records
  were not modified by this benchmark.
- Source, ZIP and the already-authorized Downloads folder contain v0.8.20.
  Browser activation and the actual popup's decreasing queue remain unverified.
  Automatic reload deliberately waits for coding tabs and the popup to close;
  a manual extension Reload can activate it sooner between problems, retaining
  pairing and queued entries. No reinstall is needed.
- Local services were no longer running at continuation. The rebuilt app and
  worker now run through the existing personal supervisor: PID **7661**, web
  **7664**, worker **7665**. This supersedes older separate PID files. Current
  process metadata is in private `personal-runtime-state.json`, and combined
  output is `personal.log` under `work/online-restore-2026-10-31/`. No duplicate
  service or operating-system startup service was installed.
- Live checks: sign-in/Auth health 200; unauthenticated private reads 401. The
  existing owner session remains active. A worker pass completed with one
  completion and zero failures. At 04:09 UTC / 09:39 IST there were **189 attempts**,
  **4,129 replay metadata events**, revision 18173 and 50 pending analysis jobs.
  These counters establish saved data, not an observed fresh v0.8.20 device test.

Still pending: actual updated-extension backlog drain and fresh capture → page
acceptance in Arc; historical file recovery reconciliation; daily resource
observations; public deployment. No new sign-in or fake solve is required to
check the current backlog.
