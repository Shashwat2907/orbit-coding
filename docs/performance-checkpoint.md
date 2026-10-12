# Dashboard stutter checkpoint — 12 October 2026

**User feedback:** this repair did not resolve the reported Arc stutter. The user
subsequently identified Orby appearing/moving as the most noticeable case. The
measurements below verify the queue improvement, not completion of the overall
performance request. See `docs/orby-motion-checkpoint.md` for the next focused repair.

Fixed a measured synchronous stall in the existing Dashboard without replacing
its UI, removing motion or changing learning outcomes/schedules.

## Cause and change

The revision queue scanned submissions, revision tasks and coaching messages for
every problem. Those scans repeatedly constructed URLs for the same links. On a
representative in-memory dataset with 739 tasks, 190 problems and 100 synthetic
attempts, the original function took 140.66–151.55 ms. The indexed function takes
0.70–1.30 ms and returns byte-identical results on that dataset.

The new function normalizes each distinct link once, groups records by canonical
problem identity and indexes tasks by ID. It preserves imported source order,
slot date ordering, optional/completed exclusions, assistance triggers, independent
revision checks, prompts and input records. The cache belongs to one invocation;
it neither retains user records across requests nor mixes owners.

Dashboard calculations reuse that queue until the workspace or selected day
changes. The Dashboard is memoized, with committed, stable event handlers. An
unrelated overlay state change can skip its unchanged subtree while task/open/save
buttons still use the latest committed workspace. Internal activity updates and
real workspace changes still render normally.

Live React measurements before the indexed queue showed Dashboard updates of
182–223 ms. Subsequent activity/workspace updates were typically 1.9–4.1 ms; one
observed update was 8.3 ms for the complete workspace. Task/search opening now
shows zero attributed long animation frames in the inspected samples. This is a
local development observation, not a promise of identical timings on every device.

## Overlay entry and search

Native dialog entry now establishes its initial surface through a painted frame
before starting the existing transition. It no longer reads offsetWidth to force
layout at opening. Cancellation clears both preparation frames; an unmounted or
already closed dialog cannot start a late entrance. Keyboard/reduced-motion
opening remains immediate. Existing dismissal, focus restoration, swipe behavior,
scroll locks, inline draft guards, durations and easing curves remain.

Ordinary database search no longer eagerly imports Orby's 3D renderer. Its existing
lazy scene loads when the query enters coaching or voice mode. The character,
greeting/reaction states, fallback artwork and animations remain available.
No voice or provider behavior was redesigned in this checkpoint.

## Diagnostic method

`?motion-check=1` enables bounded, loopback-only diagnostics, including React render
measurements and first-300-ms requestAnimationFrame spacing. Where supported,
Chrome's Long Animation Frames API records script/render/style contributions.
The observer drains after the final sampled frame paints. Diagnostics retain only
12 entries, file basenames and numeric durations in DOM attributes. They omit
URL credentials, origins, query strings, fragments and record contents; they send
no telemetry and write no application records. Unsupported browsers still sample
frame spacing. Diagnostics are disabled without the query and on non-loopback
hosts, including a hosted release.

Method references: [Chrome Long Animation Frames](https://developer.chrome.com/docs/web-platform/long-animation-frames)
and [Motion layout performance](https://motion.dev/docs/react-motion-component).
The callback's source is an entry point, not necessarily the deepest function that
ran slowly. A representative queue benchmark and React render samples corroborate
the diagnosis. These measurements are not a GPU/compositor trace.

## Skills and decisions

Used the user's read-only `better-ui` performance guidance, `animate` recipes and
`ste` communication guidance. No trusted skill files were changed.

| Severity | Location | Before | After | Why |
| --- | --- | --- | --- | --- |
| High | lib/domain/learning-queue.ts | Nested identity scans repeatedly blocked rendering for about 150 ms. | Links and records are indexed once; representative output is identical. | Synchronous work must not interrupt spatial transitions or normal activity updates. |
| Medium | components/TodayWorkspace.tsx | Every internal refresh rebuilt the queue; overlay changes also rendered unchanged content. | Memoized queue and Dashboard with current committed actions. | Reuse unchanged work without freezing progress or creating stale handlers. |
| Medium | components/Dialog.tsx | Entry forced layout and began before its initial surface had painted. | Prepared paint boundary with cancellable native entry; instant paths skip preparation. | Preserve smooth entry, reversal, accessibility and immediate keyboard feedback. |
| Medium | components/CommandWorkspace.tsx | Plain search loaded a 3D renderer before it was used. | Existing lazy loading activates with Orby. | Avoid unrelated script initialization during frequent search interactions. |

The inspected source behavior and local layouts pass their checks. Exact Arc/iPhone/iPad GPU
pacing and 10%-speed DevTools review are not verified; user feedback in Arc remains
the final subjective smoothness check; that check was not accepted by the user.

## Verification

- 182 automated tests pass. New cases cover entrance cancellation, immediate
  opening, diagnostic URL redaction, canonical link variants, later coaching
  triggers, optional/completed slots, stable prompts/order and input immutability.
- TypeScript, production build, focused lint and unused-file audit pass. Existing
  broader project lint debt remains as recorded in the cleanup checkpoint.
- Desktop 1440×1000, tablet 1024×900 and phone 390×844 checked. Latest task/search/
  task-record/journal samples peak at 9 ms with no gaps over 34 ms and no attributed
  long frames. The mobile sheet spans its viewport and retains the 260 ms drawer
  curve. Pointer search animates; keyboard search is instant and focused.
- The unsent question guard retained the QA draft after Keep writing. The QA text
  was then cleared without sending. Orby still changes to its greeting state.
- Actual owner progress arrived during testing. The Roadmap reflected the new
  independent outcome, and its task action opened the correct current Move Zeroes
  journal, including the newer failed/accepted attempts and source comparison.
  Those are owner-created records, not QA submissions or completions.
- No practice solves, task/session completions, approvals, new coaching requests,
  sheet writes, auth changes, deployment or database cutover were performed by
  this checkpoint. Runtime remains D1/R2. The viewport override was reset.
- A temporary NODE_ENV=production preview experiment did not provide a validated
  interactive comparison. Its results were discarded; normal preview and generated
  development cache were restored. The full release bundle builds successfully,
  but authenticated release-browser timings remain unverified.

Ignored proof artifacts: `outputs/motion-profile/queue-comparison.json`,
`motion-samples.json`, `render-after.json` and responsive screenshots. The preserved
baseline module is an ignored benchmark artifact, not imported application code.

## Follow-up observation

Two recently captured Dashboard entries are titled “APPROACH”, while the linked
journal/task identifies Move Zeroes. Queue matching uses the canonical link, so
this does not change this optimization's revision matching. Capture-title quality
needs a separate source-identity checkpoint; don't rewrite original provenance
or broaden this performance change silently.
