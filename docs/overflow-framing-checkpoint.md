# Overflow, character framing and selection — 12 October 2026

User-requested follow-up to the restored UI. No palette, scheduling, provider,
database or learning-outcome behavior was changed. Trusted skills were read only.

## Repairs

- Compact sidebar: later base profile rules re-enabled the name/copy block after
  the tablet hiding rule. Scoped the responsive override after those rules,
  constrained the card width and gave its avatar an explicit font size. The full
  profile name remains available as the button's accessible label.
- Search: closes directly through the existing native dialog exit. Removed only
  its Keep writing / Discard & close gate. An unsent query is retained per coaching
  context in the current workspace's React state and restored on reopening.
  Query typing does not rerender the parent to maintain that cache; unmount saves
  the latest committed text. This is memory-only, not persistence through a page
  reload or sign-out. Notes/editorial/outcome guards remain.
- Search bounds: the body owns overflow and the input remains sticky while long
  history is visible. Routing/footer content can wrap. Single-line queries scroll
  within the field instead of wrapping into clipped hidden rows. The query's
  scrollbar is hidden, while conversation and page scrollbars remain custom.
- Orby: a fixed-distance camera could not fit articulated arms in portrait
  canvases. Camera distance now fits a reserved full-character envelope to the
  actual canvas aspect ratio. Enlarged the search canvas and adjusted its reserved
  space. The shared renderer applies this framing to website and extension sizes.
  The rig, expressions, shader preparation and continuous clock are retained.
- Navigation and journal tabs: keep one indicator within its own group rather
  than mounting a shared-layout marker inside different buttons. Initial, hidden
  and responsive placements are instant. Pointer selections transition only
  transform over 220 ms with the existing skill curve; keyboard and reduced
  motion placement are instant. Initial ResizeObserver deliveries cannot cancel
  an in-progress selection. Journal overflow stays in its horizontal scroller.

Skills: `better-ui` for responsive surface integrity and motion performance,
`animate` for spatial consistency and interruptible transform transitions, and
`ste` for a precise description of measured time. No skill files were modified.

## What solve time currently means

The extension pulses every five seconds. It adds up to five seconds when the
page/document is foreground, the editor has focus and the last editor key/input/
pointer interaction was less than 60 seconds ago. Short thinking pauses can
therefore count, but reading outside the editor and longer inactivity do not.

The backend groups by canonical problem identity, clips intervals to the selected
submission and the preceding accepted solve, and merges overlaps. Failed attempts
in that period contribute to its cumulative observed time. The per-attempt field
uses the preceding submission boundary. Elapsed time is separately the wall-clock
span, including pauses. A new accepted solve/resubmission period starts after the
prior accepted timestamp. Episode linkage is required; missing capture remains
unknown rather than being reconstructed from submission timestamps.

This is partial active-editor coverage, not all time spent solving. The journal
now labels it Captured active time and states the sampling/idle limits. The
algorithm is unchanged. Sources: `extension/telemetry.js`,
`lib/domain/solve-timing.ts`, `shared/replay.mjs`, and
`lib/server/editor-evidence.ts`.

## Validation

- 187 tests pass. New framing test projects the actual rig's bounding corners for
  every expression, several motion phases and both gaze extremes through portrait,
  square and wide cameras. Existing timing overlap/history tests remain passing.
- TypeScript and production build pass. New files pass lint. The three edited
  established workspace components retain their exact baseline lint rule counts;
  broader lint debt is not reported as clean. Unused-source audit passes.
- Tested search close/reopen: the exact unsent question returns with no discard
  panel, and nothing is sent to coaching. Cleared the QA draft afterward.
- First navigation/journal selections place the marker over the correct target;
  no initial movement originates at the viewport origin. A hidden desktop Profile
  nav item does not become a false origin for the next selection.
- Phone 390×844: Dashboard, Chats, Profile and Tracker have page width at or below
  viewport width. Search is bounded to its viewport. The journal has no outer
  horizontal overflow; its wider tab row scrolls locally.
- Tablet 1024×900: page width equals viewport width; the ready character occupies
  its full 158×170 surface. Compact 818px sidebar checks show no text overflow.
- Desktop 1440×1000: search outer width equals scroll width, Orby is fully framed,
  and 12 loaded history messages stay in the constrained surface. Input is sticky.
- Shared extension package rebuilt and syntax/UTF-8 validated. Installed extension,
  physical device layouts, live voice and Arc GPU frame presentation were not
  established by this checkpoint. No provider requests, learning writes, approvals,
  source-sheet edits or deployment were performed. Viewport override reset.

Ignored proof: `outputs/overflow-check/`.
