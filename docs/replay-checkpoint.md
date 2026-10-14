# Problem replay — 14 October 2026

This checkpoint repairs the problem journal's Replay tab in the local preview.
It preserves the restored porcelain/graphite presentation and existing capture,
timing, notes, editorial drafts and submission history.

## Diagnosis and resulting behavior

The journal opened the most recent editing period rather than the recording
linked to the selected submission. For Maximize Sum of Squares of Digits, that
meant a later single code snapshot instead of the solving recording containing
53 activity events. A stationary snapshot looked like failed playback.

Replay now starts from the selected attempt's `editorEpisodeId`. Its default
view excludes events after that attempt's submission timestamp. The real saved
solve loads 52 events through submission, including 37 readable source states;
playback advances from the initial blank C++ function to the final recorded code.
The period selector still summarizes the whole period, so its 53-event count can
exceed the 52 events before the submission cutoff. Another period can be selected
explicitly and is labelled as such. Selecting a different attempt resets replay
to that attempt while normal background journal refresh preserves selection.

The API retains owner, problem, episode and 90-day expiry constraints. An
explicitly selected retained episode remains discoverable beyond the latest
30-period list. Reads remain bounded to 500 events per page, with explicit
continuation; missing object/checkpoint gaps are not fabricated. Aborted or
superseded fetches cannot replace the current selection.

Timing-only capture, a single readable snapshot, missing checkpoints and expired
recordings have different explanations. Playback is disabled when fewer than two
readable source states exist. Scrubbing still inspects retained events. Playback
runs at four captured events per second; this is compressed source-state playback,
not a video or a reconstruction of unrecorded typing. Submitted code stays in
Attempts independently of detailed replay retention.

## Skill decisions and validation

Read the project's **better-ui** and **STE** skills from the read-only attached
folder. Applied explicit state labels, a bounded custom selector, keyboard
controls and explanations that distinguish recorded evidence from unavailable
history. Read **animate** for the separately requested speaking-motion work; no
unrelated character or voice changes were included in this replay checkpoint.
No skill files were changed.

- All **212 tests pass**, including the real SQL/object ingestion and replay
  retrieval fixture, linked attempt cutoff, owner/problem isolation, older
  retained periods, timing-only states and checkpoint recovery.
- Typecheck and production build pass. Focused lint passes outside the replay
  component; Replay retains one existing hook-rule lint finding at its fetch
  effect, with the previous dependency warnings removed. Whole-repository lint
  is not claimed clean. The unused-code audit finds no unreachable authored files;
  React DOM remains a framework dependency.
- In the authenticated local preview, playback visibly reached 52/52 and changed
  the blank function into the recorded source. Keyboard End scrubbing works. The
  later single-snapshot period explains its limitation and disables playback.
- Desktop, 820px tablet and 390px phone layouts checked. The replay surface has no
  horizontal overflow; the long period label truncates in its custom selector.
  Phone controls remain reachable in the existing full-screen journal sheet.
- Local screenshots: `outputs/replay-checkpoint/desktop.png`, `tablet.png` and
  `phone.png`. These owner-data screenshots remain ignored by Git.

No new extension reload is required for this website/API repair. Packaging copied
the shared replay helper into the existing v0.8.8 archive and its 18 scripts passed
syntax/UTF-8 checks; this does not establish installed-extension behavior on every
device. No coaching requests, synthetic practice records, source-sheet writes,
roadmap approvals, remote migrations or deployment were made for QA. The active
runtime remains D1/R2; this is not a Supabase/Postgres cutover.

## Following checkpoints

**Editorial quality remains incomplete.** The real generated Brute and Better
sections for this problem contain placeholder implementations returning an empty
string. The summary incorrectly describes the squared-digit contribution as
exponential; the dry run also needs grounding in the submitted control flow.
The next checkpoint should generate complete C++ references, intuition and checked
traces, reject obvious placeholders, preserve user edits and respect provider
budgets. Coaching should not infer the cause of a 40ms judge result from one run;
`reserve()` may affect constants, not the output-length lower bound.

**Voice remains a separate checkpoint.** The user confirms capture and spoken
replies now work, but reports manually ending turns and weak speaking motion.
Existing 1100ms silence logic is not evidence that endpoint detection works on
their microphone/browser. Verify the actual signal/noise behavior and automatic
turn handoff, then drive mouth/gesture and listening waveform from audio levels.
Do not claim physical-microphone acceptance from synthetic voice tests.

Per AGENTS.md, obtain feedback on this reviewable replay checkpoint before
broadening to the editorial and voice work.
