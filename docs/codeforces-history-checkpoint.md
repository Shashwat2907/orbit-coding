# Codeforces history checkpoint — 19 October 2026

## Implemented

The background provider refresh no longer derives the solved total from only the
latest 100 entries. It refreshes the latest 100 submissions and processes at most
one additional 100-entry history page per pass. The saved cursor carries a handle,
head ID, boundary ID and offset. Both anchors must still agree before backfill
advances; new submissions shift the offset, while missing anchors restart safely.
An interrupted older-page request retains the cursor and captured head. API pages
are validated before importing them; unsupported identities never become an
`undefined` problem link. Imports use the existing canonical journal/capture path.

A completed sweep restarts at the head, so historical rejudges are revisited over
subsequent passes. Latest verdicts refresh on each provider pass; old verdicts are
not instantly observable. With the existing 15-minute platform cadence, large
histories take several passes. Continuous new activity or disappearing anchors can
restart a sweep; coverage is conservative, not guaranteed instantaneous.

Solved counts come from all retained, non-test Codeforces attempts and canonical
accepted problem identities. Reimports do not add duplicate attempts or counts.
A delayed submitted/testing state cannot erase an accepted result. Final verdict
updates refresh runtime/memory too; these values are judge execution statistics,
not active solve time. Historical timing, replay and source are never invented.

Public profile, rating history and submissions fail independently. A failed rating
request preserves previous contests and no longer blocks valid submissions. Error
messages do not echo signed request URLs, API secrets or raw provider diagnostics.
Authenticated own-source requests still sign all pagination parameters, as allowed
by the documented `user.status` endpoint. No new third-party data destination.

Gym/mashup IDs use the Gym problem route; regular IDs use the problemset route.
This uses Codeforces' established ID convention (100000+); private/group paths and
new route conventions remain a separate installed-site check.

Codeforces zero and negative ratings remain numeric. Its contest dates are labeled
as rating update dates rather than contest start dates. A failed contest refresh
cannot turn a retained list into a verified complete count. The current contest
view remains **rated history only**; virtual, practice, unrated and Gym participation
must not be inferred from this list.

## Automation and storage

The normal provider refresh calls the new module; no assistant-run repair is
required for future backfill. Existing leases, account checks, source snapshots,
optimistic saves, background intervals and worker receipts remain in place.
Cursor/coverage use existing per-owner connection metadata. No database schema,
Auth, RLS, SDK, paid service, hosting or extension permission change.

The scoped real-account verification uses the existing sync lease and guarded
three-way save; it checks the handle/credentials again before persisting. The
verification script is diagnostic, not part of normal background operation.

## Verification and limits

- **398 automated tests pass**, including actual capture behavior with bounded
  pagination, additions between passes, duplicate pages, historical rejudge,
  interrupted backfill, missing anchors, unsupported identity, Gym URL, pending →
  final, delayed submitted status, final runtime/memory, preserved sources/tags,
  optional rating failure and own-source request signatures.
- A PostgreSQL-engine repository test saves/reopens the cursor, continues backfill,
  retains all attempts and verifies another owner's metadata is separate.
- Type checks, focused new-code lint, production website and worker builds pass.
  Existing explicit-any lint findings in the older provider/profile modules are
  not represented as a clean whole-repository lint result.
- Live account verification on 18 October: **59 retained Codeforces submissions,
  37 accepted canonical problems, zero returned rated-contest entries**. The API
  history was traversed; submission and rating requests both succeeded. This is
  coverage of data exposed by this API/account, not proof of private/missing work.
- Desktop, 820×1180 tablet and 393×852 phone checks used the actual ProfileSolves
  and ProfileContests components with clearly labeled synthetic records. Platform
  controls, zero rating and coverage text render without horizontal page overflow.
  No synthetic profile data was saved to the real account.

Applied the read-only STE and better-ui skills: clear source limits, existing
platform controls and responsive layout, no decorative redesign or new motion.
No actionable UI-polish findings on the inspected profile surfaces. Approve these
surfaces only; live motion and the remaining screens were not part of this check.

Evidence: `work/codeforces-{regression,types,focused-lint,build,worker-build}.log`,
`work/codeforces-live-check.json`, `work/codeforces-profile-{desktop,phone}.jpg`.

## Remaining Codeforces acceptance

This is the history/profile checkpoint, **not** complete Codeforces support.
Still required: a real installed-extension problem → submit → final verdict →
source/replay/time → journal/bookmark journey with Orbit closed; modern editor,
file-upload, stale navigation and queued capture checks; participant-type storage
and separate official/virtual/practice/Gym participation. API source access depends
on the user's actual key/permissions, not a test signature. Local IDE time and
unexposed private/group activity remain explicit coverage gaps.

## Primary references checked

- [API methods](https://codeforces.com/apiHelp/methods?locale=en&mobile=false):
  `user.status` paging and own-source support; `user.rating` history scope.
- [API introduction](https://codeforces.com/apiHelp?locale=en): two-second request
  limit and SHA-512 request signing. The existing 2.1-second in-process limiter is
  retained; a shared limiter across multiple hosted replicas is a scaling gate.
- [Return objects](https://codeforces.com/apiHelp/objects?locale=en): submission,
  participant type and rating-change fields.
- [Gym route example](https://codeforces.com/gym/104420/problem/C?locale=en).
