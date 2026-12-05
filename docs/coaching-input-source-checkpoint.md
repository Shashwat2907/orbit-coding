# Coaching input origin — 20 October 2026

The owner showed a typed Count Good Numbers conversation beginning “Loud and clear
on the voice check!” The system prompt unconditionally called all input
transcribed text. Saved messages did not retain origin, and the clients based
response mode on the whole call-view flag rather than the submitted turn.

Each new request now identifies typed, dictated or voice-call origin. The backend
normalizes typed/dictated input to written response mode even if a stale call flag
is sent, and persists origin/mode in the job and both messages. Older clients
without the new field retain their explicit text/voice compatibility. Known
historical turns receive source labels in the model context; unknown older turns
are not retrospectively labelled. Conversation content is preserved across modes.

The prompt treats current-turn metadata as authoritative and forbids repeating
an older greeting/voice-check acknowledgement in later coding responses. A
current delivery check can acknowledge text receipt; it cannot establish that
a microphone works or that audio was loud/clear. Website and extension composers
track dictation/typing explicitly, including confirmation and subsequent editing.
The legacy website bridge forwards the mode fields too. No visual redesign,
microphone permissions or audio engine changes were required.

Verification: request/prompt/storage/queued-worker tests cover stale voice flags,
legacy compatibility, typed follow-ups after a voice check and source forwarding.
A real request using saved Count Good Numbers context returned inputSource=typed,
responseMode=text and no voice acknowledgement, while retaining problem/code
context. The verification consumed one normal coaching allowance and left saved
chat messages unchanged. This is one provider sample, not a universal model
quality guarantee. Extension v0.8.16 is packaged; installed-device interaction
and physical microphone behavior are not certified by these checks.

Final validation: all 470 tests pass, TypeScript and focused lint pass, and the
production app, independent worker and extension package build successfully.
The package validates all 19 extension scripts for UTF-8 and JavaScript syntax.
After restoring the local app and worker, the app returned its normal sign-in
redirect and two worker passes completed with zero failures. This verifies the
restored runtime, not continuous operation across the earlier process gap.
