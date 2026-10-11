# Chats review checkpoint — 11 October 2026

Status: implemented and checked locally; user design review pending.

## Scope and working journey

This checkpoint rebuilds the website's Chats view. It removes the oversized
standalone page heading and nested rounded chat frame. History, active thread
and composer now share one full-height workspace below the existing topbar.
The global sidebar, Dashboard, Tracker, extension, provider integrations and
voice engine are outside this checkpoint.

The history rail groups conversations by date, searches saved message contents,
shows provider identity and pending responses, and opens the selected thread.
Explicit test threads are hidden by default before server pagination. Show test
chats includes them again without deleting messages. A thread created with a
known QA marker remains labelled through its follow-ups; captured real problem
context can put a mixed thread back into the ordinary history.

The transcript scrolls independently of the fixed composer. User messages sit
on the right; Orby responses sit on the left and retain the existing safe
Markdown, math and code renderer. Reading older messages exposes Latest
messages. Resizing or expanding context keeps the latest message in view when
the reader is already at the bottom; it does not pull a reader away from older
messages. Reopening the selected conversation preserves its transcript.

Drafts survive switching conversations while Chats remains mounted. They are
not persisted across reloads or navigation out of Chats. Full-solution consent,
editable titles, pending responses and provider errors remain visible. Late
responses cannot replace another conversation's error state. Earlier pages are
merged by message identity to prevent duplicate turns.

On a phone, history and the active conversation occupy separate sliding views.
Only the visible pane participates in focus and accessibility navigation. Back
returns focus to the selected history row, or New conversation for a direct
link. The composer stays above the existing bottom navigation. Unsent starter
prompts only fill the composer; they do not send a request.

## How the attached skills were applied

All instructions were read from `/Users/shashwat/vscode/Skills`; no file in that
folder was edited. Project output stays in this repository.

| Skill | Concrete application | Reason |
| --- | --- | --- |
| better-ui | One workspace with structural pane dividers; reading column and composer share a 740px maximum width | Keeps the input connected to the conversation and removes competing frames |
| better-ui | Separate input-boundary token; 20px composer radius, 12px send radius, 7px padding and 1px border | Makes boundaries visible and nested radii concentric |
| better-ui | Current-color Lucide controls at 1.5px stroke, existing provider logos, gated hover, disabled-state handling, thin custom scrollbars | Makes controls consistent without changing platform identity |
| better-ui | Enabled occasional action buttons compress to 0.96 over 150ms ease-out; chat rows never scale | Gives press feedback without making repeated history navigation move |
| animate | History selection is immediate; hover/selection color takes 120ms | This interaction is frequent and should not delay reading |
| animate | Phone history/thread views retarget CSS transform transitions over 240ms with cubic-bezier(.32,.72,0,1) | Preserves a clear spatial relationship during opening and returning |
| animate | Base UI context disclosure uses a 200ms height transition with cubic-bezier(.23,1,.32,1), plus 150ms opacity | Reveals supporting detail without an abrupt size jump |
| animate | Reduced motion replaces pane movement with 120ms opacity, suppresses button scaling and thinking pulses | Preserves state changes without moving the reading surface |
| STE | Updates lead with the changed behavior, name limitations directly and separate local checks from device verification | Gives the user a reviewable account without claiming the whole product is finished |

Motion lives in `app/chats.css`; interactive controls use transitions, not
staged entrance keyframes. The optional status ellipsis pulses; conversation
rows and historical replies do not play entrance animations. The existing
animated 3D Orby is reused in the welcome and call states. Its model, intelligence,
voice reliability and extension movement have not been rebuilt in this pass.

## Validation

- Six chat-library tests pass, including canonical thread separation, content
  search, tied-timestamp history pagination, pending messages, saved titles,
  explicit QA markers and legacy test-thread grouping.
- The wider TypeScript test suite passes: 77 tests. TypeScript and the production
  build pass. The pre-existing large-client-chunk warning remains.
- Browser checks used existing saved conversations, without sending AI requests
  or altering learning notes, editorials, task completion or message history.
- Checked normal desktop, 820×1180 tablet and 390×844 phone layouts. DOM
  measurements showed no horizontal overflow at each size.
- Verified a 20-message thread, independently scrolling transcript, fixed
  composer, jump-to-latest, reopening the same thread, draft restoration after
  switching threads, saved code disclosure, real math rendering and test-chat
  visibility. A test draft was cleared without sending.
- Verified phone Back focus restoration and hidden-pane `inert` state. The phone
  transition computes to 240ms and the disclosure to 200ms in the live browser.
- Checked light and dark surfaces. An existing shared-state revision conflict
  correctly rejected the first theme write; refresh and retry succeeded.
- Reduced-motion styles were inspected in code; an actual OS reduced-motion
  device and frame-rate measurements are not verified. Native microphone,
  speech quality and installed Arc extension behavior remain unverified here.
- Hash comparison confirmed all 29 previously catalogued skill files remain
  byte-for-byte unchanged. Two Finder `.DS_Store` metadata files have appeared
  since the older baseline; no skill or metadata file was edited in this pass.

Screenshots are in ignored `outputs/chats-redesign/`. The local preview remains
available; nothing was deployed. User review is the next gate.

## Subsequent checkpoints

After Chats feedback, select one feature and finish its whole working journey
before changing another. Dashboard is the proposed next checkpoint: what to do
now, actual available time, recognized work and one clear path into a task.
Later checkpoints cover problem journals/tracking, Roadmap recovery, Profile,
and Orby's website/extension interactions. Each needs its own functional and
visual review; this list does not authorize treating them as one redesign pass.

The active backend is still D1/R2. Supabase application cutover, production
sync, connected Sheets/iCloud and release verification retain their existing
unfinished status. This UI checkpoint establishes none of those capabilities.
