# Orbit presentation polish — 11 October 2026

> Historical report: this UI pass was reverted at the user’s request on 12 October 2026. The current presentation is restored to `a0e9784`; the approved theme-save fix remains.

The user supplied a phased presentation-only specification. This authorizes work
across Dashboard, Roadmap, Review, Tracker, Chats, Profile and task/problem dialogs.
No business logic, data, routing or API changes belong in these phases.

## Pinned skill sources (read-only)

The available copies are in `/Users/shashwat/vscode/Skills/skills`, not this repo.
Read better-ui SKILL.md plus surfaces, icons, icon-transitions, animations,
enter-exit and performance; animate SKILL.md and RECIPES; STE SKILL.md.
No upstream fetches or changes to that folder.

## Phase 0 — completed audit, no edits

- Tailwind 4.2.1, Lucide React 1.31.0, Motion 14.0.0, Base UI 1.7.0.
- next-themes 0.4.6 installed; the active theme mechanism is the existing settings
  effect, data-theme attribute, OS appearance listener and transition suppression.
- Three overlapping CSS files. Porcelain/graphite overrides older blue palettes.
  Numerous independent radius/shadow values; 8–11px text; no enforced type scale.
- Documented spacing 4/8/12/16/24/32/48 but many component-specific measurements.
- Mix of transitions, Motion layout markers and interactive keyframes.
- Baseline lint: 170 errors, 5,338 warnings. Log outside Git at
  `/private/tmp/orbit-polish-baseline-lint.txt`. Do not disguise existing failures.
- No source commit for the explicitly read-only audit.

## Phase status

1. Foundations — complete. Semantic palette/type/surface/motion tokens; all eight
   surfaces captured in both themes at 1440px and 393px. No horizontal page overflow.
   Typecheck and build pass; lint retains the baseline 170 errors / 5,338 warnings.
   Three theme concurrency regression tests pass; changed backend files lint clean.
2. Headers/copy — complete. Compact titles, prescribed copy replacements, and
   info popovers using the existing primitive. Popovers stay inside native dialog
   top layers; desktop/mobile and both themes verified. Build/typecheck pass;
   lint remains at its baseline. Proof in `outputs/ui-polish/phase2`.
3. Dashboard — complete. Focal session, compact week load indicators, shared
   dismissible notice, free-time rows and nonzero time metrics. Eight browser
   screenshots; both themes at 1440/393px; no horizontal overflow. Notice dismissal
   verified. Typecheck/build pass; lint unchanged. `Plan this hour` opens the existing
   combined schedule preview, not a new allocation operation; allocation was not
   submitted during cosmetic QA. Proof in `outputs/ui-polish/phase3`.
4. Lists — complete. Semantic status/difficulty, aligned Tracker columns and
   local density control; Roadmap day counts/time totals and recall grouping.
   Desktop/393px screenshots in both themes include the task browser; compact
   density verified. Build/typecheck pass; baseline lint unchanged.
   Live sample days contain one recall row each; the repeated-row state is
   implemented but Not verified against a live day. Proof: `outputs/ui-polish/phase4`.
5. Modals/Review/Chats — complete. Compact problem context, fixed tabs and
   scrolling tab content; task completion footer remains visible. Two-column Review
   actions use existing revision updates for known problems, evidence links otherwise.
   Chat records can render named UUID chips (truncated when unavailable); test UI is
   behind NEXT_PUBLIC_ORBIT_DEV_UI. Build/typecheck pass; baseline lint unchanged.
   Both themes at desktop/393px captured; a saved 20-message conversation verified.
   No missing-title chips in that sample. Revision/completion writes and unavailable
   title fallback: Not verified live, to preserve real records. Start focus retains
   existing active-session/prerequisite locks. Proof: `outputs/ui-polish/phase5`.
6. Icons/navigation/visualization — complete. User approved replacing Lucide;
   Heroicons 2.2.0 now supplies outline/solid pairs across components and primitives.
   Absolute strokes and the complete glyph set inspected at 16px; active navigation
   swaps instantly. Settings/calendar-clock controls, aligned footer and passive lock
   caption replace duplicated controls. Five-level accent heatmap, first-activity
   month labels, keyboard tooltips and inline difficulty legend. User approved 44px
   mobile heatmap cells as an exception to the specified 12px cells; desktop is 12px.
   Both themes at 1440/393px captured, no page overflow; build/typecheck pass and lint
   remains at 170 errors / 5,338 warnings. Tooltip keyboard opening verified;
   pointer movement between adjacent cells: Not verified. Proof: outputs/ui-polish/phase6.
7. Motion — complete. Reversible native dialog/select/popover/tooltip transitions,
   retained closing presence, notice exit, enabled-only pressed feedback, instant
   command/navigation/filter states and infrequent icon swaps. Removed legacy
   interactive keyframes, preemptive will-change and ungated CSS hover rules.
   Reduced motion keeps opacity; MotionConfig and explicit blur guards apply.
   Build/typecheck pass; lint: 170 baseline errors / 5,337 warnings (one removed).
   Browser checks: modal centered at 880px, enter/exit, focus popover/select Escape,
   notice dismissal and command's zero-duration state; 32 screenshots, both themes
   at desktop/393px. Timing inspected from computed styles. Animation-panel replay
   at 10% speed, physical-device frame performance and reduced-motion OS simulation:
   Not verified. Proof: outputs/ui-polish/phase7.
8. Responsive/accessibility/whole-codebase polish audit — complete for the
   requested website presentation scope. 76px icon rail at 641–1099px; content
   capped at 1120px; one mobile header, 44px targets and safe-area navigation.
   Read-only browser measurements found no text contrast failures or unnamed
   visible buttons on the six main screens in either theme, plus sampled task/problem
   dialogs. No horizontal page overflow at 393/1024/1440/1920px. Focus checked at
   2px accent / 2px offset. Short desktop problem panels now fit content; Replay
   sampled at 576px instead of 936px. Overlay close/reopen regression fixed during
   QA and checked. Final build/typecheck pass; existing lint failures are retained.
   Screenshots: outputs/ui-polish/phase8. Full report: docs/ui-polish-report.md.

Each implementation phase must run typecheck, lint and build, capture each touched
screen in light/dark at desktop/393px, and commit before the next phase.
Do not proceed after a failed build. Browser-unchecked behavior is Not verified.

## Scope safeguards

Keep source attempts, personal labels, learning gates, saved conversations, pending
turns, approvals, provider coverage and source provenance intact. Presentation
state may use existing actions; do not add business behavior to satisfy a visual
control. Do not spend the user's AI budget or create test conversations for QA.

## Approved narrow exception

The user approved a theme-save fix on 11 October. Theme-only requests re-read the
current workspace and retry conflicts up to three times, preserving concurrent
learning records. Mixed settings retain existing version guards. Both theme
directions were verified in the browser; no other API or business changes.

Phase 1 proof: `outputs/ui-polish/phase1` (32 screenshots plus contact sheets,
ignored runtime artifacts). Light accent is #B24515 rather than approximately
#B84A17 to meet 4.5:1 on every cream surface; secondary/tertiary text meets AA.
Physical-device behavior and motion frame performance: Not verified in this phase.

Phase 1 contact sheets preserve the initial visual checkpoint; individual
screenshot files were refreshed during Phase 2 and copied to the Phase 2 proof
folder. Do not treat refreshed individual files as original Phase 1 proof.

## Motion gate ledger

| Item | Frequency / purpose | Tool |
| --- | --- | --- |
| Search, navigation, tabs, day selection | 100+/day; fast access | Instant static state; no transition |
| Buttons | Tens/day; feedback | CSS scale .96 / 150ms, enabled only |
| Dialog | Occasional; spatial consistency | CSS starting-style, opacity/scale .96 / 250ms |
| Select/popover | Occasional; spatial consistency | Existing primitive + reversible opacity/scale .95 / 200ms |
| Tooltip | Tens/day; state indication | Opacity/scale .97 / 125ms; adjacent instant |
| Notice removal | Occasional; state indication | CSS opacity/blur4/y-12 / 150ms; retained exit |
| Session/replay/revision icon | Occasional; state indication | Motion spring .3s / bounce0; scale .25 + blur4, reduced-motion opacity |
| Progress/difficulty | Occasional data update; state indication | Transform scaleX, origin left / 150ms |
| New reply | Tens/day; prevent jarring change | One opacity fade / 150ms; no word stagger |
| Theme | Occasional; coherent appearance | Existing transition suppression, no smear |

Completion still closes its existing dialog after saving; no invented intermediate
success state. Data-changing icon transitions were inspected statically rather
than completing real tasks or altering revisions for a cosmetic test.
Controlled unused Radix overlay consumers retain their supplied state; closing
presence is verified for the currently used uncontrolled information popovers.
