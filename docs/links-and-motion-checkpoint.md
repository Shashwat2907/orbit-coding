# Problem evidence and motion checkpoint — 12 October 2026

## Scope

Fix the reported Review → problem-name mismatch and repair website motion while
preserving the restored design. The user's follow-up explicitly asks to retain
and restore the animations they liked. No skills-folder edits, redesign,
extension package change, model request, schedule approval or deployment.

Read-only skills: `/Users/shashwat/vscode/Skills/skills/animate/SKILL.md`, its
`RECIPES.md`, `better-ui/SKILL.md`, `better-ui/performance.md`,
`better-ui/animations.md` and `ste/SKILL.md`.

## Evidence integrity

The manual Cover in Water entry contains the URL of LeetCode Maximum Average
Subarray I. A Codeforces record has the same platform submission ID, problem
title and timestamp, but a different verdict. Its URL is
`https://codeforces.com/problemset/problem/1900/A`.

- `attemptTarget` resolves this conflicting association using the corroborating
  owned platform record. It never guesses a URL from a problem name or copies
  the manual code into the platform attempt. Ambiguous matches are not redirected.
- The existing tracker read returns the resolved attempt and problem. The client
  uses the resolved attempt ID when opening its journal, preserving exact context.
  Review/search/recent-work links using this read share the correction.
- Review displays a source-conflict warning instead of presenting the old stub
  analysis as verified platform evidence. The journal explains the redirect.
- The unrelated LeetCode problem history and problem-list counts exclude this
  conflicting manual entry, with an explicit history notice. Raw manual records,
  code, saved analysis and user corrections remain intact; exports preserve them.
- Capture rejects a new corroborated conflicting manual association before
  adding problems, source snapshots, jobs or progress. Missing or ambiguous
  corroboration is not automatically repaired. This is not a complete catalog
  verification or a reconstruction of missing Codeforces source code.

## Motion decisions

| Root cause | Implementation | Purpose |
| --- | --- | --- |
| Overlay keyframes restart and use slow exit acceleration | One native CSS transition path; explicit entry state, first-frame style flush, then transform/opacity transition; same directional exit, completed by transition end with bounded fallback | Spatial consistency and interruption handling |
| Selection animations share global measurement work | Restore navigation, day-picker, journal and platform-filter indicators in separate LayoutGroups, with selection-specific layoutDependency and a 220ms movement curve | Preserve the movement requested by the user while limiting unrelated layout work |
| Companion preference disables every CSS animation | Restrict data-motion=off to companion elements | Keep normal website feedback independent of companion animation |
| Two 3D companions render during command voice mode | Render the voice character without the duplicate search-header scene | Avoid redundant rendering; voice functionality itself is outside this check |
| Late submission reads can reopen a record after navigation | Invalidate pending record requests on navigation | Prevent a delayed panel from interrupting another page |
| A correction draft is checked only after closing | Move the correction guard to beforeClose | Keep the draft and its controls usable |

Desktop panels use transform/opacity over 220ms with the existing strong
`--ease-out`. Phone panels slide from/to the right over 260ms using
`--ease-drawer`. Selection indicators use 220ms with the skill's strong movement
curve. Pointer search retains a surface transition; keyboard search stays instant.
Existing button press feedback, profile number entrances and anchored dropdown
transitions remain. Orby's emergence is shortened to 260ms. No blur is animated
on large surfaces. System reduced motion removes travel; static selected cues
remain. First-frame measurement is limited to opening an overlay, not every frame.

## Validation

- 60 focused tests pass: association matching, ambiguity, verdict preservation,
  immutable original sources/corrections, rejected capture without writes,
  Dashboard/revision tracking, storage and reconciliation.
- Typecheck and production build pass. Changed backend/domain/diagnostic/test
  files lint clean. Whole-project lint has existing failures and is not claimed
  to pass.
- Live read-only journey: Cover in Water's Review evidence opens the Codeforces
  journal and exact 1900/A link, with its observed COMPILATION_ERROR and OK history.
  Source is correctly shown unavailable. The unrelated Maximum Average journal
  reports zero qualifying submissions and explains the excluded manual entry.
- Desktop, 820×1180 tablet and 393×852 phone in both themes checked. The settled
  phone panel spans x=0…393 and has no horizontal page overflow. Its entry/exit
  uses the slide curve, not the desktop transform.
- A temporary unsaved note triggers the close guard; Keep editing preserves it.
  The original note value was restored without saving. Profile filters retain
  separate selected states and correct displayed platform counts. Pointer and
  keyboard command opening were checked separately.
- Opt-in development diagnostics (`?motion-check=1`) sample requestAnimationFrame
  spacing for the first 300ms after a dialog mounts. Observed desktop/tablet/phone
  samples had zero gaps over 34ms; maximum observed gaps were 9–18ms. This measures
  local-preview main-thread frame spacing, not a GPU trace or proof of compositor
  performance on the user's Arc/iPhone/iPad. Diagnostics store no record contents,
  send no telemetry and are disabled outside development/without the opt-in query.

Saved screenshot proof: ignored `outputs/links-motion/`.
Logs: `/private/tmp/orbit-links-motion-{types,tests,build,lint}.txt`.

## Remaining limits

Actual Arc frame pacing, low-power/mobile hardware and frame-by-frame DevTools
inspection are **Not verified**. Reduced-motion behavior is verified in source;
no operating-system preference was changed for QA. Extension motion, live voice,
provider coverage, missing historical code and cloud/database migration remain
separate checkpoints. No real learning outcomes or source-sheet values were
changed by these checks. This is not approval of the whole product release.
