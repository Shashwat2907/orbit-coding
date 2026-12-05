# Orbit recovery and solve delivery · 5 December 2026

## Baseline and recovery

Vercel reported that the live address serves the Ready 8 November deployment, `dpl_Fk5TUysrFBvLyg4LjrR3ud55d6cc`. Before editing, 82 presentation paths matched the archived release manifest. The extension background script, relay, Tracker route and capture request service also matched the staged sources. [November release record](tracker-journal-reliability-checkpoint-2026-11-08.md)

The November 3 encrypted package matched its recorded hash and restored in a fresh local database. A new read-only snapshot and separate restricted account export were then encrypted, read back and restored to another fresh local database. After reopening that database, account identity, password hash, learning records, available file bytes and credential decryption verified.

| Snapshot | Records restored | Files restored | Unavailable file references |
| --- | ---: | ---: | ---: |
| 3 November | 3,313 | 2,432 | 1,846 |
| 5 December, workspace updated 08:28 IST | 3,918 | 5,169 | 1,846 |

The December package is stored privately at `work/recovery-recheck-2026-12-05.32DkI4/orbit-recovery-2026-12-05.orbit-backup`. It is 4,726,805 bytes. Its SHA-256 is `85c2c7aa586bda5ac8d3f77726cb5d171ca483c4b5d4c61b509d75c5df992d62`. The restore excluded active sessions and reset tokens. The test compared the password hash without using the owner's password. Off-machine readback and independent recovery-key access are still unverified. The 1,846 references are listed in the private backup inventory.

## Solve delivery

Keep the sequence verifiable from platform verdict to durable queue, upload, commit and first matching Tracker row. The existing Chrome extension asks the site to refresh after an acknowledgement. If a workspace save is in progress, the existing refresh guard returns early. The old page discarded that notification. Tracker then depended on the next refresh from focus, visibility or its existing 30-second fallback.

The site now remembers the queued refresh during a save. When the save settles, a visible site performs its existing coalesced, authenticated refresh. Hidden tabs catch up on return. Filters and pagination continue to apply. The site uses the existing extension notification and polling cadence.

The direct capture acknowledgement now reports the load, preparation and commit durations in the `Server-Timing` header, with durations accumulated across conflict retries. The Tracker list reports its data-read and response-building durations. The metrics carry durations only. A duplicate acknowledgement with no save reports zero commit time. Capture timing starts after validation and omits device authentication and pre-request queueing. Browser request durations and the time to the first visible row cover other parts of the wait.

The regression failed on the old code and passed after the change. The isolated Chrome preview exercised the real WorkspaceApp and Tracker components with synthetic responses and no real account. Its warm example showed the row 380 milliseconds after the acknowledgement hint, including an injected 120 ms workspace response, 180 ms list debounce and an injected 80 ms Tracker response. Those numbers describe the fixture. Real Chrome verdict-to-row timing, the five-second target, and database egress per real solve need measurements during normal use. A production solve was not created for this check.

All 831 tests and the TypeScript and production build checks passed. Changed-file lint reported the same 24 diagnostics as the baseline, all in WorkspaceApp. The synthetic Tracker update also rendered at 1,440, 834 and 390 pixels without horizontal overflow.
