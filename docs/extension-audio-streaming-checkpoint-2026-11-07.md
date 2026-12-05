# Chrome voice delivery — 7 November 2026

The owner requested an updated Chrome download before the next feature.
The existing live v0.8.24 archive was downloaded and checked first. This checkpoint
adds the installed guide's adapter to the website's existing audio-streaming
pipeline, packaged as v0.8.25. It does not change the interface or animation.

## Behavior

- The guide uses an internal extension port for speech. Its worker selects the
  configured workspace and holds the existing paired token privately. Only this
  installation's top-frame HTTPS LeetCode/Codeforces content scripts can connect.
  The page cannot supply a destination, token or account identifier.
- The same authenticated device speech route opts into NDJSON only when asked.
  Existing JSON/WAV and warmup requests remain compatible. The existing selected
  Gemini model, voice, consent, reservation and provider timeout are retained;
  one spoken reply still makes one synthesis request. No new paid service,
  permissions, database polling or identity migration is introduced.
- The worker forwards at most one requested PCM packet at a time, no larger than
  64,000 base64 characters. Packet boundaries preserve signed 16-bit samples.
  The shared player schedules consecutive samples and waits for playback to
  drain before listening again. Older selected voices keep whole-WAV playback.
- Closing/interruption disconnects the port and aborts the original request.
  Pre-audio errors can use the existing device-voice fallback once; a partial
  spoken answer is never replayed through that fallback. Provider/network errors
  and malformed or incomplete streams stop safely with the text answer saved.
- A bounded heartbeat exists only during this speech request. It exchanges
  extension messages, makes no backend requests, and is removed on every exit.
  Chrome documents that port messages keep an active service worker alive:
  https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle
  The worker activity counter also protects against a development reload while
  speaking, without taking the capture queue's storage/network lock.

## Evidence and limits

All 763 automated tests pass. TypeScript and focused lint pass with no output.
Tests exercise the actual worker and the guide's shared request/player modules:
first audio before provider completion, pull-based flow control, even sample
boundaries, interruption before headers and during playback, lost connections,
missing terminal events, timeout/heartbeat cleanup, sender rejection, private
credentials, legacy WAV, a single fallback and independent capture settings.
The actual device route is tested for authentication before synthesis, one
dispatch, streaming/default/warmup contracts and its existing CORS wrapper.
Generated Chrome and Firefox packages pass UTF-8 and JavaScript validation;
Firefox and Safari background conversion tests retain their existing behavior.

No real account, Gemini synthesis, microphone, audible output or installed Chrome
extension was used in these checks. There are no production layout/CSS changes;
the previously checked desktop/tablet/phone layouts are retained, not newly
claimed as installed-browser verification. STE guides concise explanations.

The complete written answer is still saved before synthesis. This removes the
whole-recording wait for supported selected voices; it cannot remove generation,
first-chunk or network time. Real installed-browser speed/quality and voice
animation improvements remain open. The signed Mozilla v0.8.24 release/feed and
installed Safari app are preserved; they do not gain this adapter automatically.

## Delivery

The stable Chrome ZIP is `/orbit-extension.zip`. Existing Chrome users replace
files in the same loaded folder, click Reload in `chrome://extensions`, then
refresh the coding page. A new Chrome installation uses Load unpacked on the
extracted folder, then pairs with signed-in hosted Orbit. Pairing/queued data
must not be reset. An unsigned unpacked Chrome extension is not a Web Store
automatic-update channel.

Release verification is recorded under `work/extension-streaming-2026-11-07/`.

## Published release

Deployment `dpl_Cwoc5bz7zxRFteYZHhbWz9MMqAma` is READY and is the exact
build behind https://orbit-coding.vercel.app. Rollback is
`dpl_USowHvN94jCYm5SvkvBTbyQULQSP`. The production build, 35 staged checks
and 28 live checks pass. The downloaded live Chrome ZIP contains v0.8.25,
retains the prior permissions/injection scope, has valid CRCs, and matches the
tested worker, bundled guide and shared streaming sources. Its SHA-256 is
`73b77627b88505b7119d47b180022af3eef2b7570d2239f0cccaeb2df0ffa0c3`.
The approved Zen v0.8.24 XPI/feed retain their exact expected hash. The new
deployment's 30-minute error/fatal log scan returned no matching records; this
limited observation does not establish long-term reliability. No owner session,
provider request or installed Chrome audible timing was used for verification.
