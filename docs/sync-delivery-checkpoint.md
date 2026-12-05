# Submission delivery checkpoint — 20 October 2026

The owner reported two missing new LeetCode solves: Generate Parentheses and
Subsets. Both subsequently arrived through extension capture with Accepted
verdicts and code snapshots. No synthetic submission, guessed code or manually
fabricated solve time was used. The signed-in Tracker displays both records.
The completed background pass subsequently saved observed timing for both; both
also have generated reviews. Timing settlement remains separate from submission
delivery.

## Confirmed bottlenecks

- The extension delivered queued entries in arrival order and sent up to fifteen
  editor events in one request. A replay backlog could therefore precede a new
  verdict. Delivery has a twenty-second timeout, while the server saves each
  editor event through private object storage and owned database transactions.
- A retry of a partially completed editor batch uploaded and checked every saved
  event again before returning its acknowledgement.
- Ten disconnected Sheets jobs repeatedly wrote individual setup failures. Live
  audit receipts showed successive whole-workspace writes over a minute despite
  the account having no Sheets credentials. These writes also competed with new
  captures' optimistic save revisions.
- Worker failures previously reported only a failed count. The old process also
  left an expiring lease during restart; the new worker respects that lease and
  does not steal or delete it.

## Changes

Extension v0.8.15 prioritizes submission verdicts, then profiles, then recordings.
It rereads the queue between deliveries so a newly queued verdict passes an
existing replay backlog. Recording batches contain at most two events. A failed
item stays saved but does not prevent unrelated pending submissions from being
attempted. Owner/origin filtering, exact payload acknowledgements and preserved
old-owner captures remain enforced.

Postgres replay capture checks existing event IDs/hashes in one owner-scoped
read, acknowledges identical saved bytes without another upload, and rejects
changed bytes using a previously saved ID. New events retain the existing
transaction, activity merging and deletion safeguards.

Submission capture retries up to three optimistic conflicts using freshly loaded
progress. Duplicate delivery remains idempotent. Sheets checks missing setup
once, checkpoints only when setup state changes, and limits configured writes to
three jobs per pass. Connecting the account resumes retained jobs automatically.
The sync request's cancellation signal now reaches the lease runner. Worker
failure receipts expose fixed stage labels and bounded error codes without raw
provider responses, source, credentials or account IDs.

## Verification

- 456 tests pass, including a new verdict passing a replay backlog, a new verdict
  arriving during a failed replay request, retry acknowledgements while private
  object storage is unavailable, setup reconnection, concurrent capture saves,
  owner isolation and sanitized worker failures.
- Type checking, focused lint, production app and worker builds, extension UTF-8/
  JavaScript validation and whitespace checks pass.
- Both real submission records have Accepted verdicts, private source keys,
  observed timing and generated reviews.
- One normal owned worker tick completed successfully in 26.7 seconds after
  the old lease expired; its durable completion receipt was saved. This is one
  cycle, not sustained uptime certification.
- The owner confirmed reloading v0.8.15. A new extension pairing and later real
  recording events were observed. This is not yet a measured latency guarantee
  for the next genuine submission or complete replay-backlog drainage.
- LeetCode's public recent-accepted response was empty for the connected handle
  during this check; public polling cannot recover source/replay or guarantee a
  fallback for submissions the public response does not expose.

The next real solve should verify verdict-to-Tracker latency. Do not require a
fake/resubmitted solution to manufacture that acceptance evidence. Codeforces'
installed-device check, voice quality, release hosting and late interviewer/
landing-page work remain separate checkpoints.
