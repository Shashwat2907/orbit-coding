# Voice checkpoint — 14 October 2026

This checkpoint follows the completed Replay and editorial checkpoints. It changes
voice turn detection and feedback in the command surface, Chats and the coding-page
extension. It preserves the restored graphite/porcelain/amber UI and the existing
coaching, transcription, speech-provider, budget and saving paths.

## What changed

Recorded turns use a shared local energy detector. It measures a 240 ms room-noise
baseline, requires 180 ms of sustained audio above its speech threshold, and ends
a turn after approximately 1.2 seconds below its release threshold. Separate
attack/release thresholds reduce flicker; short clicks cannot accumulate into a
question. The noise floor continues adapting after speech. Start with the visible
microphone-ready phase, then speak when the listening label appears.

Audio sampling runs every 40 ms independently of character rendering. Optional
browser captions remain previews: a final caption cannot stop a recorded turn
while the audio detector still hears speech. The recorded transcript remains
authoritative. A missing or suspended audio meter visibly offers manual finish;
the existing 20-second recording limit still applies. Dictation inserts words into
the draft; a call sends the finalized turn and speaks its reply automatically.

Fast audio updates bypass React state. Waveform bars receive direct transform and
opacity updates, and the shared 3D renderer receives an amplitude event or its
existing imperative setter. Conversation lists, dialogs and messages no longer
rerender for each microphone/audio sample. Bars represent a volume envelope, not
separate frequency bands.

Orby's speaking mouth follows measured playback amplitude and closes during quiet
passages. Its hand gesture also follows amplitude. The arbitrary mouth oscillator
and repeating extension voice ring were removed. Preparing audio remains a
thinking state; speaking begins when playback actually starts. If the speech
provider falls back to the operating system voice, word-boundary events produce
short cues that reset, rather than leaving the character at a permanent peak.
Those fallback cues approximate speech timing; they do not measure device audio.

The microphone changes to a waveform while listening; call waveforms also show
reply amplitude. Labels and controls distinguish preparation, listening, thinking,
transcription, speaking and a paused call. Finish now remains an optional fallback.
End call releases recording and playback, and stale callbacks cannot resume a call.
The website footer now explains automatic sending in call mode.

## Skills and motion decisions

Read, without modifying, the attached `animate` and `ste` skills. Frequency is
repeated daily: motion stays subtle. Purpose is **Feedback** and **State indication**.
Microphone/waveform transitions use transform and opacity over 150 ms with the
existing strong ease-out token. Audio envelopes use 80 ms linear retargeting;
the existing rig interpolates the measured mouth pose. No new animation library,
parent-driven inherited audio CSS variable or layout animation was introduced.
Reduced motion keeps stationary bars/character poses and the same state labels.
This is a voice refinement, not approval of a new design across the whole product.

## Verification

- 246 automated tests pass across JavaScript and TypeScript. New cases cover quiet
  speech, steady room noise, short clicks, breath pauses, resumed speech, changing
  background noise, delayed samples, caption/audio disagreement, direct feedback,
  reduced motion, quiet mouth poses and device-voice cue cleanup.
- Typecheck and production build pass. Newly added source lint passes. Existing
  modified files are compared with their pre-checkpoint lint baseline; this is not
  a claim that every legacy lint finding is resolved. The build retains its existing
  large client chunk and framework deprecation warnings.
- Unused-code audit finds no unreachable source. The existing React DOM dependency
  remains required by the framework/preview tooling.
- Extension v0.8.9 is rebuilt. Packaging validates all 18 scripts for compatible
  UTF-8 and JavaScript syntax. The ZIP is the installable checkpoint artifact.
- Actual CommandWorkspace and ChatsWorkspace components were rendered in isolated
  fixtures with synthetic audio and disabled API/microphone services. Listening,
  speaking and controls were inspected at 1440×1000, 820×1180 and 390×844. There
  was no horizontal overflow. Phone call buttons are 44 px high. The guide preview
  also fits those viewports with its character and controls visible.
- One local 120-frame speaking render sample measured median 8.3 ms, p95 9 ms,
  and no intervals above 33 ms. This measures this preview/browser sample, not
  installed Arc, microphone activity under load or all devices.
- A saved generic WAV exercised the shared player in the browser: measured audio
  cues appeared and interruption released playback. One unattended in-app preview
  run reached the existing playback watchdog rather than normal completion. That
  run does not establish a completed spoken turn in Arc; installed playback
  completion remains part of the acceptance check. No new speech request was made.
- Screenshots and the isolated fixtures are ignored local QA artifacts under
  `outputs/voice-checkpoint`, `work/voice-preview`, and `public/guide-preview`.
  They make no real coaching requests and create no learning records.

## Remaining acceptance and limits

Energy detection is not a speech classifier or a semantic end-of-sentence model.
TV audio, changing background noise, exceptionally quiet speech or a deliberate
long pause can still need Finish now. Background tabs may throttle timers. This
remains a turn-based call, not full-duplex streamed audio with speech barge-in.
Recorded audio is transient and still goes only through the configured
transcription path; no new audio retention or broad browser capture was added.

Reload the installed extension from the v0.8.9 package and refresh LeetCode before
testing. The user's physical Arc microphone, automatic turn end, natural voice
quality and subjective motion feel remain the acceptance check. Quota/provider
failures can still use the clearly announced device voice. Neither previews nor
unit tests establish those installed-device capabilities. No Supabase cutover,
deployment, changed budget limits or new AI-provider requests occurred.
