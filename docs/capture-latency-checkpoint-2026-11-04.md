# Capture latency checkpoint — 4 November 2026

Story: a genuine platform verdict enters the existing durable extension queue,
is saved through the authenticated device endpoint, and appears in Tracker.
Owner reports complete captures with noticeable delay. This checkpoint removes
two demonstrated sources of avoidable work; it does not certify all live latency.

## Findings and changes

1. The device route authenticated, then called the website capture handler,
   which authenticated again and built a complete public workspace response.
   The device route immediately parsed/discarded that response and sent an
   acknowledgement. The new shared capture service runs after the entry point
   authenticates. Device callers get an acknowledgement directly; website
   callers keep the existing full response.
2. Orbit listened for window focus and a 30-second visible-tab poll, but not
   document visibility changes. Switching back to a tab in the same browser
   could miss the focus path. Returning to a visible Orbit tab now triggers the
   existing coalesced, revision-conditional read immediately. Poll frequency is
   unchanged, hidden tabs do not refresh, and event cleanup is retained.

Capture schema, owner header guard, source storage, domain capture logic,
idempotency, conflict retries and queued automatic analysis stay intact. No
auth account, database schema, provider, quota or browser package is changed.
Old signed Zen and Safari packages can use the server optimization immediately.

## Measurement

An isolated synthetic large-history request through the actual device route:

| Measurement | Before | After |
| --- | ---: | ---: |
| Authorization calls | 2 | 1 |
| Capture service workspace loads | 1 | 1 |
| Full public workspace projections | 1 | 0 |
| JSON bytes serialized inside the route | 4,500,076 | 11 |
| Device response bytes | 11 | 11 |

The large temporary response was inside the server, not network output to the
extension. These numbers do not imply a measured database-egress or seconds
improvement: repository caching and actual records determine query transfer.
No production history was fetched or fake solve inserted for this measurement.

The Vercel verification and Neon egress-optimizer skills guided the flow and
unnecessary-read review. Existing architecture and restricted access remain.

## Verification and remaining checks

Tests cover the real shared request path, compact versus website responses,
duplicate acknowledgement, owner mismatch, invalid/oversized data, rejection
before storage without authorization, and concurrent-edit retries. The actual
workspace effect is tested for immediate visible-tab refresh, hidden-tab
suppression and cleanup; existing refresh tests check request coalescing and
conditional reads. Evidence is under `work/capture-latency-2026-11-04/`.

Still needed: a natural live capture with time attribution across platform
observation, queue, upload, save and view refresh, including Safari acceptance.
No millisecond target or end-to-end improvement is claimed from isolated tests.
Orby text/voice speed is the next separate checkpoint.

Safari screenshot shows the app installed but a pairing rejection. Native
Safari inspection was not approved. A clarification about whether rejection
happens during pairing or later is pending. Do not remove origin binding or
copy browser state to bypass the diagnostic gap. WebKit documents per-launch
Safari extension origins; runtime changes need a safe re-pair, not a wildcard
origin allowance: https://bugs.webkit.org/show_bug.cgi?id=244576.

## Release result

The fixes are live at https://orbit-coding.vercel.app in production deployment
`dpl_Av1tPXcYdJvZkKEG4sEuuydfvpeM`, after staging 650 reviewed source files
and checking upload contents for private configuration. All 659 automated tests,
TypeScript checks, changed-server-source lint and four release-package tests
passed. The production Next.js build passed. Thirteen staged access checks,
three staged signed-download checks, nine general live checks and nine live
browser/security checks passed. The new deployment's preceding 30-minute
error/fatal log scan returned no records; this is a limited check window.

No extension package update is required. Existing website tabs need one normal
reload to receive the visibility listener change; uploaded submissions use the
server acknowledgement improvement immediately. Saved drafts are not forcibly
reloaded or discarded. Actual paired Safari use and live solve timing are still
pending and are not covered by unauthenticated release checks.
