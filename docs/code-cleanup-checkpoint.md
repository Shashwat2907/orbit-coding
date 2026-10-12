# Code cleanup and performance checkpoint — 12 October 2026

The user requested an audit for unused code without removing existing functionality.
This checkpoint preserves the restored porcelain/graphite UI, current motion,
record contents, routes, capture permissions and the agreed product scope.

## Removed and retained

- Removed 63 unreachable authored source files: 60 unused starter UI wrappers,
  the superseded Robot component/renderer, and an unused mobile hook.
- Removed three unused starter SVGs and 13 direct dependencies associated with
  the deleted wrappers. React DOM remains a required framework dependency.
- Removed 186 conservative, unreachable CSS rules and six superseded dialog
  keyframes. The active motion stylesheet, scoped selection indicators, Orby
  model, Markdown/KaTeX rendering and custom controls remain.
- Removed obsolete Dashboard calculations/props, an unreachable history-loading
  callback and unused imports/storage destructuring. All-task browsing still
  opens the separate task browser; history routes and pagination remain.
- Kept prepared Supabase, hosting, connector-error and example adapters. They are
  planned support code, rather than evidence that Postgres is active. Runtime
  remains D1/R2. No migrations, source-sheet changes or deployment occurred.
- The trusted skills directory was read only and was not changed.

`npm run audit:unused` traverses framework entries, static imports, literal module
references, tests, tooling and explicitly retained adapters. `npm run audit:css`
reports conservative selector candidates. Both require manual review: dynamic
runtime references and third-party-generated markup cannot be proved absent by
string matching. The CSS audit preserves functional/attribute selectors and
known KaTeX/Lucide-generated classes. Never use its `--apply` option without
reviewing each candidate and checking the working UI.

The final import graph has no unreachable authored files. ESLint has no unused
variable findings after removing real unused variables and recognizing deliberate
rest-object omissions. Generated extension/preview bundles are excluded from
source lint; their packaging is validated separately. Whole-project lint still
reports 136 existing errors and 12 warnings, principally existing explicit-any
and React-hook patterns. This is not a claim that the codebase is fully lint clean.

## Active performance changes

1. Owned workspace reads accept conditional tags scoped to the authenticated
   owner and workspace revision. Unchanged reads query only metadata and return
   an empty 304 response, skipping full collection loads, cloning, serialization,
   browser parsing and state replacement. The response remains private/no-store;
   credentials remain redacted on full responses. The representation tag version
   must change when a future public projection changes without a record revision.
2. Concurrent focus/poll/capture refreshes share one request and a trailing read.
   A capture arriving behind an older read still gets refreshed. Requests time
   out after 15 seconds; failed requests do not leave the queue permanently stuck.
   The previous stale-snapshot guard and separate daily editor-activity reads remain.
3. Date formatting reuses a bounded set of locale/timezone/options formatters.
   Calendar labels remain UTC-based; submission day matching stays in India time.
   A 400-row Node benchmark produced identical labels in 0.57 ms versus 14.35 ms
   with a new formatter for every row. This is not browser GPU evidence.
4. The profile highlight writes the actual element's transform once per frame,
   rather than changing inherited CSS variables across the entire ledger.
   Bounds invalidate on scroll/resize, and touch/reduced-motion fallbacks remain.
5. Stable root scrollbar space prevents layout shifts when dialogs lock scrolling.
   Current entrance/exit, selection, press and companion animations remain enabled.

## Skill decisions

Used the user's read-only `better-ui`, its performance recipe, `animate`, and
`ste` guidance. This is a cleanup/performance change, not a design replacement.

| Severity | Location | Before | After | Why |
| --- | --- | --- | --- | --- |
| Medium | components/useMaterial.ts | Parent CSS variables changed on every pointer frame. | A small highlight receives its own transform; bounds are cached until invalidated. | Child transforms avoid inherited style recalculation while preserving the material interaction. |
| Medium | app/globals.css | Locking page scrolling could change available width. | Stable scrollbar space preserves the workspace width. | Overlay entry should not move the surrounding interface. |
| Medium | app/workspace.css | Superseded dialog keyframes and active transitions coexisted. | Superseded keyframes/declarations are removed; current native transitions remain. | One motion path per interactive state makes reversal and dismissal predictable. |

Approve these scoped source changes and inspected layouts. Actual Arc/GPU motion
and 10%-speed DevTools animation review are **not verified**.

## Validation and observed limits

- 173 automated tests pass, including storage/owner isolation, source matching,
  capture deduplication, exports/restoration, recovery, revisions, voice state
  helpers and the new refresh/date-format cases. Simulated voice/capture tests do
  not establish the installed-device or physical microphone journey.
- TypeScript, production build and focused lint on the new helpers pass. A clean
  dependency installation completed; all 16 packaged extension scripts passed
  Chromium-compatible encoding/syntax checks. Extension permissions/version are
  unchanged; no installed Arc extension functionality was claimed from packaging.
- Local requests demonstrate real conditional behavior: unchanged workspace polls
  returned 304 in observed 5–30 ms; changed records still returned complete 200
  snapshots. These are local development timings, not hosted latency guarantees.
- Checked Dashboard, Roadmap, Tracker, Profile, Chats and search on desktop; tablet
  Dashboard/Chats/journal; phone Dashboard/task sheet/Tracker dropdown/journal.
  Light tablet and dark layouts were inspected. Journal code differences,
  generated editable C++ editorial, company tags and platform filters remain.
  No task/session completion, approval, new coaching request or practice solve
  was made for QA. Theme was restored to dark and viewport override was reset.
- Motion diagnostics are mixed. Early desktop task-browser samples included
  158–183 ms gaps. Subsequent desktop task-browser/search samples reported no
  gaps above 34 ms, with maxima of 9 ms; a phone journal sample peaked at 10 ms.
  One phone task-browser sample still reported a 175 ms gap. These first-300-ms
  requestAnimationFrame samples are susceptible to development/tool activity and
  do not prove all stutters resolved. Preserve this result for a focused Arc/
  production performance investigation instead of broadening into another feature.

Ignored proof artifacts are under `outputs/code-audit/`: before/after import
reports, removed-selector report, formatter benchmark and responsive screenshots.
The current private records and all deletions are recoverable through Git/runtime
storage respectively; no runtime storage was deleted by this cleanup.
