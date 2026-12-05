# Editorial and coaching quality checkpoint — 20 October 2026

## What changed

Quality policy version 4 now rejects several concrete defects found in saved
editorials: missing class terminators, literal escaped newlines outside C++ string
literals, an isolated undeclared loop increment name, and inverted time-bound
ordering when the bounds are directly comparable. Quadratic-search titles cannot
claim a lower polynomial bound without correction. Unknown/multivariable bounds
are not automatically ordered; these checks do not prove algorithmic correctness.

The generator must place the captured method in the appropriate part of the
progression rather than forcing it into Optimal. It receives explicit guidance
about exact dry runs, equal-bound variants, sorting stack-space assumptions and
checking previous code before diagnosing an overflow repair. Captured submitted
and previous C++ remain exact source evidence. Personal editorial editions remain
separate and protected.

First-attempt reviews now retain useful descriptions of the actual method when
the model supplied a baseline description without invented comparisons. Quotes
shared by both snapshots no longer establish a change. Coaching prompts now
explicitly reject attributing a measured judge runtime to a specific allocation
without a controlled comparison. An integration check confirms current editor
source, saved statement, earlier conversation, voice delivery and requested help
level reach the model together. Live conversational quality is not certified by
that payload check.

A failed regeneration now shows a visible journal notice even when the older
draft passed the completeness checks. The older generated draft and personal
edition remain readable. Retry limits, quota waits and source ownership checks
remain enforced.

## Automatic processing

The live repair check exposed a reservation comparison based on JSON serialization
order. Database JSON objects can reorder keys, so unchanged jobs could be delayed
before inference. The guard now compares job data independent of object-key
order while detecting actual payload, status and array-order changes. An actual
worker/storage integration check covers a newly queued job with reordered keys.
[PostgreSQL documents the JSONB ordering behavior](https://www.postgresql.org/docs/13/datatype-json.html).

Normal background synchronization automatically queues drafts failing the new
checks and passes the prior error into the next generation. It processes at most
one due AI job per pass under the existing allowance and durable reservation.
This checkpoint does not install or execute a compiler on the application server.
Arbitrary captured code is not executed during normal product operation.

## Real saved-data audit

The read-only audit exported 49 learning reviews / 147 editorial entries. The old
local validation fixture was excluded and preserved in the workspace. The export
and source snapshots remain in ignored private `work/editorial-quality/` files.

The initial compile pass found eight failing reference snippets. After targeted
repairs and one automatic worker correction, all 147/147 snippets compiled in a local C++17 judge-style harness. Standard
headers, required node declarations and a compatibility header for
`bits/stdc++.h` were supplied by the harness; this is not a claim that all snippets
are standalone portable programs. The last failure was in an older failed
attempt's draft, separate from the accepted attempt already repaired: its loop
incremented undeclared `ipx` instead of `i`. The worker repaired that exact draft
automatically, and a fresh read-back plus full compile pass confirmed the fix.
The source check now detects the pattern automatically.

Eight targeted drafts regenerated successfully through the configured unpaid
Gemini project. Each receipt confirmed that personal editions were unchanged.
Move Zeroes first produced an inconsistent replacement, which was rejected; its
next bounded correction succeeded. The old draft was retained during failure.
One follow-up for the target-indices sorting-space explanation was also rejected
for inverted method ordering and safely queued again. Neither retry counter nor
provider allowance was bypassed. Receipts: `work/editorial-quality/repair-receipts.json`.

Local execution with undefined-behavior checks:

| Problem | Implementations | Bounded case executions | Result |
| --- | --- | --- | --- |
| Jump Game | 3 | 65,532 | Pass |
| Remove Duplicates from Sorted Array | 3 | 16,380 | Pass |
| Find Target Indices After Sorting Array | 3 | 81,900 | Pass |
| Pow(x, n), including actual previous source | 4 | 420 | Pass |

These are repeated case executions across implementations, not 164,232 distinct
problems or a proof of correctness. Jump Game used arrays up to length 7;
deduplication and target indices used arrays up to length 6. Power tests included
small positive/negative exponents and INT_MIN/INT_MAX for bases -1 and 1 where
feasible. The brute loop was not run for billion-step exponents.

The saved Jump Game dry run incorrectly returned true for `[3,2,1,0,4]` despite
the captured implementation returning false. That trace was regenerated. The
power review incorrectly alleged missing 64-bit promotion although its previous
source already promoted before negation; the replacement corrects the diagnosis.
Target indices now places sorting in Brute instead of implying that its O(n log n)
time beats the linear counting variants. Its stack-space follow-up remains
explicitly tracked until the replacement passes validation.

## Verification and skills

- 450 automated tests pass; type checking, focused lint, production app/worker
  builds and diff-whitespace checks pass.
- Native worker/storage tests exercise durable reservations, automatic generation,
  preservation of concurrent personal edits, retry/quota behavior and JSON key
  reordering. Thirteen tests were added in this checkpoint.
- Actual signed-in journal inspected at 1280×1000, 820×1180 and 393×852. The
  correction notice wraps and the document has no horizontal overflow. Code and
  journal-tab strips retain their existing local scrolling behavior. Screenshots:
  `work/editorial-quality/desktop.jpg` and `phone.jpg`.
- Local app restored on 5173. Worker restarted and a completion tick was observed
  with zero reported failures in its first completed tick. A subsequent tick
  reported a failure and later ticks waited on the account lease. These observations,
  preceding long inactivity and contention remain operational/reliability work,
  not a solved release gate.

Read-only STE guided concise method/coverage explanations. Better UI's principle
that a broken interaction outranks polish guided reuse of the existing journal
status surface rather than a redesign. Skills files were not modified; no new
motion was introduced.

| Severity | Location | Before | After | Why |
| --- | --- | --- | --- | --- |
| MEDIUM | `components/PersonalEditorial.tsx` | Rejected regeneration can be invisible when the prior draft is structurally complete | Status notice explains the rejection and preserves the prior draft | A visible static state tells the user why the requested replacement did not appear |

Approve only the inspected notice and journal layout scope. Arc animation pacing,
physical-phone behavior, every editorial's semantics, generated C++ outside the
bounded sample and live spoken response quality remain unverified.

## Remaining

The precise older compile failure is repaired and compile-verified. The
sorting-space refinement remains queued after its replacement failed the ordering
check twice; the prior valid draft is retained. That refinement is not a completed
repair. Future generation is still fallible;
source quotation and completeness checks cannot establish correctness. The
compiler exercise is local release QA, not a hosted grading service. Model output
can exhaust retries and must remain visibly pending/failed without replacing a
saved edition.

Next independent checkpoint: sustained background reliability, account-lease wait
time, repeated setup-dependent jobs and processing freshness. Codeforces device
acceptance remains deferred at the user's request. Hosting selection, the 3D
landing page and Orby's interviewer mode remain deferred.
