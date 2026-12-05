# Orby server latency checkpoint — 4 November 2026

Safari pairing and syncing are accepted by the owner's installed-device report:
“Stays paired and syncs.” This checkpoint moves to the owner's slow text/voice
reply report. It changes the existing server; it does not require reinstalling,
re-signing or re-pairing the browser extension.

## Journey and confirmed overhead

A coding-page question goes through the paired extension, the device endpoint,
the durable coaching request, Gemini and the saved reply. Speech then makes a
separate synthesis request, downloads a complete audio response and plays it.
The website uses the same durable coaching request but still needs its full
workspace response. Speech-model discovery already has an owner/key-scoped
cache and the call controller warms it; these remain in place.

The device coaching endpoint previously called the website route, repeated
owner/device verification, generated a full public workspace response, serialized
it, parsed it and discarded everything except the selected reply. The actual
route baseline with a synthetic 500-message workspace serialized 4,574,701 JSON
bytes internally and performed two authorization checks. The revised path
serializes 144 bytes and verifies access once. The device response remains the
same 144 bytes. This is removed internal processing, not a measured database
transfer saving or a claim about real seconds on the owner's device.

## Changes

- Extract the existing durable request into `lib/server/coaching-request.ts`.
  The website retains its full workspace response. The already-authenticated
  device endpoint directly requests the compact saved reply, including pending
  reasons and duplicate delivery. Guards for changed owner, explicit solution
  confirmation, active request leases, quota reservation, consent, saved source,
  conflict retries and final persistence remain.
- Read the previous question's source and up to three matching submission
  snapshots concurrently. A request-local map avoids re-reading a shared source
  key. Completion order cannot reorder the prompt's chronological evidence.
  No cross-owner cache or expanded context is introduced.
- Reserve speech allowance from the workspace already loaded for configuration.
  A successful uncontended request uses one full workspace load instead of two.
  Concurrent writes still reload and retry. Consent or credential changes during
  preparation abort before generating audio. Warmup consumes no speech turn;
  provider quota errors remain visible and reserved usage is preserved.

The read-only STE guidance informs explanations. Existing provider/key/model and
free-plan limits are preserved; no AI SDK/provider migration, paid service,
credential change or schema migration is part of this checkpoint.

## Verification

All 668 automated tests pass. Added integration coverage exercises the actual
website/device/shared handlers: one authorization, no public projection for the
extension, identical successful duplicate response, a single model call/allowance,
durable deferred requests, wrong-owner and unconfirmed-solution rejection.
Controlled source reads prove concurrent start, key deduplication and stable
chronological output. Speech tests check reservation before inference, one initial
load, conflict reload, revoked consent, provider quota and identity redaction.

Evidence is under `work/orby-latency-2026-11-04/`. Model/audio responses in these
tests are isolated fixtures: no real question was added to the owner's progress,
no external Gemini call was made and no browser session was copied.

## Remaining boundary

Gemini still returns a complete text answer before the current clients start
speech synthesis, and playback waits for complete audio. This pass removes
avoidable server overhead; it does not implement streaming or prove an audible
latency target. Natural-device submit-to-text and text-to-first-speech timing is
still open. Streaming text/audio and interruption-safe playback require a later
coordinated client/protocol change, checked against the installed browsers.

## Release result

Production deployment `dpl_BwmqfY9FaDVLJ2s58ZPQwhSqpZXs` is live at
https://orbit-coding.vercel.app. Canonical alias identity was checked after
promotion. The production build, sixteen staged access/page checks, three staged
signed-download checks, nine live access/redirect checks and nine live
browser/download/security checks pass. The new deployment's 30-minute error/fatal
log scan returned no records; that limited scan is not a long-term guarantee.

All changes run on the server. Existing signed Zen/Safari/Chrome builds keep the
same request and response contracts. No extension installation or pairing action
is needed. Actual perceived text/voice speed remains to be measured during
normal use; the owner's Safari acceptance predates this latency release.
