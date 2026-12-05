# Orby website streaming — 7 November 2026

Resources/structured learning is deferred at the owner's request. This checkpoint
reduces the website's wait for useful text without changing the configured Gemini
provider, free-project allowances, authentication, database or installed extensions.

## Working journey

Saved Chats and Search or ask Orby explicitly request a streamed response. The
server saves the pending question and request claim, then reserves allowance
before opening Gemini's streaming text endpoint. Only public candidate text is
forwarded. Reasoning parts, signatures, metadata and raw provider error bodies
are excluded. The parser handles arbitrary UTF-8/CRLF boundaries and bounded
input. A truncated, blocked, malformed or interrupted response cannot become a
saved assistant answer.

Incoming text is labelled “Receiving answer…” and is an inert plain-text preview,
updated at most once per 80ms batch. Formatting and clickable references appear
on the final saved reply. The final acknowledgement is emitted only after the
existing guarded save succeeds. Failed saves remove the preview and retain the
question/draft. The shared workspace draft store preserves the same unacknowledged request ID
on retry in saved Chats and quick questions, including closing and reopening the
quick-question surface. Duplicate requests return the existing saved/queued outcome without
another model call. Existing extension and worker callers retain their JSON
contract; no extension reinstall, signing or re-pairing is required.

Previews are bound to their originating conversation. Navigation/unmount does
not turn an unfinished preview into history. Later typing is preserved in both
chat and the quick-question composer. Final text does not replay an artificial
word-reveal animation after it has already arrived. Client disconnect aborts the
provider request; final request-state persistence retains the existing claim,
quota and conflict protections.

## Verification

- 735 automated tests pass, including actual shared handler + disposable native
  storage, first delta before final save, one allowance/provider request,
  idempotent duplicate, quota/deferred results and replaced-lease conflicts.
- Provider parsing tests split UTF-8 and CRLF at every byte, exclude thoughts and
  other candidates, and reject incomplete/safety/max-token results.
- Client tests require a final result acknowledgement, batch previews, discard
  queued UI updates after completion and preserve legacy JSON/error responses.
- Chat component tests cover thread isolation, failed preview removal, draft
  preservation and reuse of the original request ID.
- TypeScript passes; server/client transport lint passes. Existing component
  lint findings are compared with the previous staged release: Chats falls from
  3 errors to 1, Command from 6 to 2; WorkspaceApp remains at 30 errors and
  2 warnings. No new lint rule finding was introduced. The repository is not
  described as lint-clean.
- Actual current WorkspaceApp renders checked at desktop 1280×720, tablet
  820×1180 and phone 390×844 using isolated responses. No horizontal document
  overflow at phone/tablet sizes; composer remains visible. Failure removes the
  incomplete answer and keeps the draft; quick-question later typing survives
  final delivery. No real account, solve or Gemini quota was used for these checks.
- STE, better-ui and Impeccable hardening/craft guidance informed concise status
  copy, stable layout and inert previews without per-token motion or live-region
  chatter. Existing graphite/amber surfaces are retained. The detector's existing
  history-selection border finding is outside this transport checkpoint.

Evidence: `work/orby-streaming-2026-11-06/` (work began 6 November). One unrelated
revision-route fixture now freezes its test clock: it crossed a capacity/date
boundary overnight. The hook test harness now accepts React's optional dependency
argument. Neither correction changes product scheduling logic.

## Explicit limits and next checkpoint

This removes the wait for the entire generated answer on the **website**. It does
not prove a seconds-based improvement on the owner's installed device. Existing
browser extensions still return complete JSON answers, and voice playback still
waits for a complete saved reply followed by complete synthesized audio. These
are not reported as fixed. Next is interruption-safe first-audio delivery and a
separate real-device timing check, preserving one speech reservation per answer.
Resources and editorial polishing remain deferred; automatic generation stays on.

## Release

Production deployment `dpl_2GLPZ9kp7v5Cpm5jMiYkyNsSyNUE` is live at
https://orbit-coding.vercel.app. The canonical alias points to this exact READY
build on the existing personal project. Rollback remains
`dpl_HMiRe94FrYP5WmVfYpnhCCdEbKWG`.

The final production build and 26 staged checks pass (23 route/access checks and
3 signed-browser artifact checks). All 19 live checks pass (9 access/redirect,
9 browser/download/security and a separate unauthenticated streaming POST).
The signed XPI retains its approved hash. A 30-minute error/fatal log scan found
no matching records; this is a limited observation, not a long-term guarantee.
No owner session or real Gemini timing was tested on production. The isolated
quick-question retry check confirms the same request ID after closing/reopening;
the pre-reopen saved reply is available under Earlier conversations.
The temporary local preview and agent-created browser tabs are closed.
