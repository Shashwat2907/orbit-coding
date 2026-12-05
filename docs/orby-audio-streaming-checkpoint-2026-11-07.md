# Orby website audio delivery — 7 November 2026

The owner asked to continue from website text streaming to voice-start delay.
This checkpoint keeps the existing Gemini connection, model-selection policy,
Sulafat voice, consent, free-use caps and saved-answer-first turn order. It adds
no provider, subscription, database migration or new dependency.

## Change

The website explicitly opts into streamed speech. For an already selected Gemini
3.8 speech model, Orbit requests 24 kHz mono signed little-endian PCM through the
Interactions API. Selected 3.1 preview models use their existing Generate Content
API with streaming enabled. Google's [speech guide](https://ai.google.dev/gemini-api/docs/interactions/speech-generation)
and [streaming event reference](https://ai.google.dev/gemini-api/docs/streaming)
were checked before implementation. Only audio chunks and completion/error cues
reach the browser; provider metadata, thoughts and raw error bodies are excluded.

Older selected 2.5 models retain one ordinary WAV request. Existing installed
extensions also retain their JSON contract. Their background messaging/player
must opt into streaming in a separate extension update. This release does not
silently change them or require signing/re-pairing.

The browser schedules adjacent decoded samples on its audio clock instead of
waiting to download and decode the whole recording. One answer is still one
speech-generation request and one durable speech allowance reservation. Audio
chunks are parts of that same utterance, not separate sentence/word requests.
A short initial scheduling lead allows consecutive buffers to meet. Actual
playback drives the existing speaking/level cues. The next microphone turn waits
for both provider completion and the end of queued playback.

Interruption aborts the input stream, stops/disconnects queued sources and clears
late start/level cues. A provider failure before any audio can use the existing
device-voice fallback once. A failure after scheduling audio stops and exposes the
saved text; it never repeats the whole answer through fallback or requests a
second synthesis. Consent/config changes, concurrent allowance writes and quota
failures retain their guards. Streams are bounded to 9 MB decoded audio and
16 MB transport; unsupported formats/rates, odd samples and incomplete terminals
fail visibly. Audio remains in memory and is not added to workspace records,
exports or logs. Streaming adds small framing overhead; it does not promise a
lower total bandwidth bill.

## Evidence

All 751 automated tests and TypeScript pass. Focused transport/player lint has
zero errors; its one existing full-WAV finish-expression warning is unchanged.


- Actual service tests verify reservation before inference, first chunk before
  provider completion, one request/allowance, cancellation, quota errors and old
  model/WAV compatibility. Actual route tests verify authentication before
  dispatch and opt-in/default/warmup contracts.
- Provider parser tests split SSE/UTF-8 framing at every byte and exercise both
  current and preview API shapes, metadata exclusion, invalid samples/formats,
  partial recordings and normal terminal events.
- Player tests verify signed PCM conversion, contiguous scheduling, first start
  before input completion, playback draining, cancellation without late cues,
  no replay after a partial failure, one pre-audio fallback, and call turn order.
- A current WorkspaceApp browser fixture exercised the real AudioContext with a
  simulated microphone and zero-gain output. Playback entered Speaking while
  provider completion was deliberately held. Interrupt closed the stream and
  resumed Listening; releasing an old completion could not revive speech. A new
  turn returned to Listening normally after stream completion. End call returned
  to the text composer. Desktop, tablet (820×1180) and phone (390×844) states were
  checked; no horizontal overflow, and phone call controls remained visible.
- This is functional delivery work, with no production UI/CSS redesign. STE
  guidance keeps progress/failure explanations separate from unverified claims.
  Existing listening/speaking visuals and reduced-motion behavior are retained.

Receipts and screenshots: `work/orby-audio-streaming-2026-11-07/`. No real account,
Gemini request, microphone capture or audible test was used. The temporary
preview, browser tab and viewport override were cleaned up.

## Limits

This removes the whole-recording wait where the selected model supports audio
streaming. Text generation, the first provider audio chunk, network conditions
and audio-device startup still take time. The complete written answer is saved
before synthesis; this is not simultaneous text-and-speech generation. Real
Safari/Zen/Chrome audible latency, output quality and installed-extension
streaming remain unverified. Voice animation polishing stays a later checkpoint.

## Release

Production deployment `dpl_USowHvN94jCYm5SvkvBTbyQULQSP` is live at
https://orbit-coding.vercel.app. The canonical alias resolves to this exact READY
build on the existing project. Rollback is
`dpl_2GLPZ9kp7v5Cpm5jMiYkyNsSyNUE`.

All 751 tests, TypeScript and the production build pass. All 28 staged checks
pass (25 route/access and 3 signed artifact checks); all 21 live checks pass
(9 access/redirect, 9 browser/download/security and 3 unsigned voice/text requests).
Mozilla's signed artifact retains its approved hash. The new deployment's
30-minute error/fatal scan returned no matching records; this limited scan does
not establish long-term reliability. No installed Safari session or owner/provider
latency measurement was performed. No signing, reinstall or re-pair action is
needed to use website streaming. The installed extension retains its old path.
