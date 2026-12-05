---
name: Orbit operating workspace
description: A light mineral workspace with an ink focus workbench and genuine task context.
colors:
  bg: "#f3f3ee"
  surface: "#fff"
  soft: "#ebede8"
  text: "#242b2e"
  muted: "#60676a"
  line: "#d7dcd6"
  accent: "#87451d"
  accent-soft: "#f7e3d0"
  chrome: "#252d30"
  chrome-text: "#f4f4ee"
  chrome-muted: "#b9c3c5"
  chrome-selected: "#3c4649"
  chrome-hover: "#354044"
  chrome-line: "#566164"
  focus-ink: "#252d30"
  focus-text: "#faf6ed"
  focus-muted: "#c7d0cf"
  action: "#ffc994"
  action-ink: "#292e2c"
  paper: "#fbf7ec"
  paper-line: "#e3dfd0"
  sage: "#625c87"
  input-edge: "#8b8780"
  source-error: "#9a343a"
  dark-bg: "#1b2022"
  dark-surface: "#232a2d"
  dark-soft: "#2c3437"
  dark-text: "#f2f2eb"
  dark-muted: "#b3bfc1"
  dark-line: "#404a4e"
  dark-accent: "#ffc994"
  dark-accent-soft: "#443426"
  dark-paper: "#2d3435"
  dark-paper-line: "#454d4b"
  dark-sage: "#c2b9e4"
  dark-input-edge: "#787c81"
  dark-source-error: "#f1a3a8"
typography:
  display:
    fontFamily: "Orbit Fraunces, serif"
    fontSize: "38px"
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Orbit Fraunces, serif"
    fontSize: "clamp(28px, 2.9vw, 42px)"
    fontWeight: 450
    lineHeight: 1.13
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Orbit Manrope, sans-serif"
    fontSize: "20px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Orbit Manrope, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
  description:
    fontFamily: "Orbit Manrope, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.75
  note:
    fontFamily: "Orbit Manrope, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "28px"
  control:
    fontFamily: "Orbit Manrope, sans-serif"
    fontSize: "13px"
    fontWeight: 650
    lineHeight: 1.3
  label:
    fontFamily: "Orbit Manrope, sans-serif"
    fontSize: "11px"
    fontWeight: 400
  timer:
    fontFamily: "Orbit Manrope, sans-serif"
    fontSize: "26px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.02em"
rounded:
  compact: "4px"
  control: "7px"
  field: "8px"
  group: "9px"
  workbench: "14px"
  workbench-mobile: "12px"
spacing:
  xs: "4px"
  sm: "8px"
  control-gap: "12px"
  md: "16px"
  lg: "24px"
  compact-page: "28px"
  xl: "32px"
  column-gap: "36px"
  page-inline: "40px"
  section: "38px"
components:
  button-primary:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "10px 15px"
    height: "44px"
  button-focus:
    backgroundColor: "{colors.action}"
    textColor: "{colors.action-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "10px 15px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "10px 15px"
    height: "44px"
  button-secondary-hover:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.text}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.field}"
    padding: "10px 12px"
    height: "44px"
  navigation:
    textColor: "{colors.chrome-muted}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
    height: "44px"
  track-tag:
    textColor: "{colors.focus-text}"
    rounded: "{rounded.compact}"
    padding: "3px 7px"
  focus-workbench:
    backgroundColor: "{colors.focus-ink}"
    textColor: "{colors.focus-text}"
    rounded: "{rounded.workbench}"
  current-work:
    backgroundColor: "{colors.focus-ink}"
    textColor: "{colors.focus-text}"
    padding: "28px 32px 30px"
  focus-note:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.text}"
    typography: "{typography.note}"
    padding: "22px 26px 0"
  agenda-block:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    padding: "17px 18px"
  day-filter:
    backgroundColor: "transparent"
    rounded: "{rounded.control}"
    padding: "3px"
---

# Design System: Orbit operating workspace

## Overview

**Creative North Star: "The Study Workbench"**

Orbit combines Brilliant's expressive typography and personality with Linear's familiar working controls. A light mineral canvas, ink navigation and a decisive ink focus area create visible hierarchy; warm apricot marks the focus action. A ruled reading surface gives genuine task context its own material character.

This is the source-derived record of the shared shell and Dashboard built for the local 9 November 2026 checkpoint. It replaces the rejected plain composition and its obsolete tokens. Other page bodies remain planned; shared shell and control styles can already reach them. Dark mode has an implemented fallback, pending visual refinement. The landing experience is a separate surface. Local sample-data review does not establish owner acceptance, live-data verification or publication; production is unchanged.

**Key Characteristics:**

- Strong ink/light contrast makes current work the first visual anchor.
- Fraunces names the day and current task; Manrope carries practical controls and reading.
- Ruled paper is limited to real saved notes or completion criteria.
- Compact agenda and recovery actions precede supporting time and captured evidence.

Implementation authority is `app/workspace-redesign.css`, loaded after incumbent styles by `app/layout.tsx`, together with `components/TodayWorkspace.tsx` and shared shell markup in `components/WorkspaceApp.tsx`. Most tokens are scoped to `.orbit-workspace`. `input-edge` is inherited from `app/workspace.css`; selected/hover chrome, action ink and error colors document literal source values. Frontmatter `dark-` entries name actual overrides, not extra CSS variables. Sidecar ramps are synthesized panel metadata, not application palette additions.

## Colors

The light workspace has cool mineral neutrals, warm action color and cream task paper.

### Primary

- **Warm apricot** (`action`): Resume, Pause, Start focus or Review learning in the ink workbench; active navigation icons, the session dot and text selection. Its label uses `action-ink`.
- **Burnished amber** (`accent`): text links, focus outlines on light surfaces, DSA metadata, today's dot and the allocation line. `accent-soft` remains available to inherited shared controls.

### Secondary

- **Study violet** (`sage`): Development metadata and inherited companion coloring. The source variable name is retained; its hue is violet.

### Neutral

- **Mineral canvas / white working surface** (`bg`, `surface`, `soft`): continuous page ground, agenda rows, fields and control feedback.
- **Graphite text / quiet text / divider** (`text`, `muted`, `line`): reading hierarchy and structural separation.
- **Ink navigation** (`chrome`, `chrome-text`, `chrome-muted`, `chrome-selected`, `chrome-hover`, `chrome-line`): stable rail with a visible selected backplate.
- **Ink focus** (`focus-ink`, `focus-text`, `focus-muted`): current task, state, instruction and timer.
- **Task paper** (`paper`, `paper-line`): readable context and its horizontal rules; the Orby strip mixes paper with the source's warm neutral.
- **Field boundary** (`input-edge`): inherited form stroke, stronger than decorative dividers.

Connection errors use the dedicated `source-error` pair and explicit state text. The checkpoint records a checked light error contrast of (6.45:1); that measurement does not certify every screen. Dark fallback overrides canvas, reading surfaces, paper, text, lines, amber and violet; navigation, focus ink and apricot retain their light values.

**The Action Contrast Rule.** Use apricot for the focus workbench's main action; common primary controls elsewhere use text against canvas.

## Typography

**Display and Task Font:** Orbit Fraunces, with a serif fallback.
**Body and Control Font:** Orbit Manrope, with a sans-serif fallback.

Fraunces provides a distinct task voice as well as the day heading. Both use optical settings (`'SOFT' 50, 'WONK' 1, 'opsz' 40`). Locally hosted variable fonts use `font-display: swap`; Manrope declares weights (200–800), Fraunces (100–900).

- **Display:** Today or Your agenda; phone size (34px).
- **Headline:** actionable current-task title; compact desktop (34px), tablet (32px), phone (34px, line-height 1.15). Titles wrap and balance.
- **Title:** agenda and learning headings. Lower evidence headings use compact Manrope (14px, weight 650).
- **Body / description:** base workspace reading and the first real task instruction; instruction measure is at most (58ch). Phone instruction line-height is (1.8).
- **Note:** preserved line breaks and wrapping align with the ruled paper's rhythm.
- **Control / label:** controls remain familiar; metadata varies contextually from (10px–12px).
- **Timer:** tabular numerals, phone size (25px). Time totals use a related (25px, weight 550) treatment.

Keep `public/fonts/Manrope-OFL.txt` and `public/fonts/Fraunces-OFL.txt` with the existing font files. No raster assets were introduced. The existing Orby mark and interface icons are code SVGs.

## Layout

The fixed ink sidebar is (208px); the main column offsets by that width. The header is (68px). Main content is centered at maximum width (1440px), with padding (32px 40px 44px). There is no surrounding app frame.

The full-width focus workbench leads the Dashboard. Its task/action and context areas use columns (`minmax(0,1.45fr) minmax(0,1fr)`), approximately (59/41). Below it, the agenda and recovery/revision share those proportions with a gap (36px). Time accounting and recent activity/source disclosure follow in a lower grid. This is a page-specific composition; the page-purpose map governs subsequent page redesigns.

- **At (1600px) and above:** main padding (36px 56px 48px), header inset (56px).
- **At (1180px) and below:** main padding (28px 28px 40px); workbench columns (1.3fr/1fr); lower grids (1.35fr/1fr), gap (26px). Current work uses padding (26px), minimum height (318px).
- **From (761px) through (1000px):** sidebar (72px) with icons and accessible names; profile avatar remains visible. Breadcrumb hides and search expands. Agenda outcomes move beneath the task title.
- **At (760px) and below:** main padding (26px 20px 32px); header (64px). Stack current task, context, agenda, learning, time and history. Fixed ink bottom navigation is (70px plus safe-area inset); footer clearance is (98px plus safe-area inset). Profile has a named bottom destination.

Current work has minimum height (300px desktop; 302px phone), allowing actions to sit at its lower edge. Task context scrolls within its own bounded reading area. Agenda rows use a time column (46px desktop; 40px phone) with gaps (15px / 10px). Day buttons share width; phone dates have minimum width (44px) and height (64px), with week arrows beneath the strip. Main controls retain phone targets of at least (44px). Long text wraps; grid children use `min-width: 0`.

## Elevation & Depth

Contrast, joined surfaces and separators carry most depth. The focus workbench alone has a subtle structural shadow (`0 8px 20px #2630340d`); its ink task half is joined to cream context without a gap. The selected filter has a small shadow (`0 2px 5px #2630340b`). The scoped ambient shadow (`0 16px 48px #222b3024`) remains available to inherited overlays. Agenda, learning and evidence rows stay flat.

**The Real Paper Rule.** Restrict horizontal ruling to the actual task-context reading area; do not texture the page backdrop.

The paper uses a CSS linear gradient: transparent through (27px), a (1px) rule, repeated every (28px). This is functional reading texture, not a raster image.

## Shapes

The focus workbench has the largest rounded silhouette, reduced on phone. Its joined halves have no internal rounding. Controls and date selections use compact corners; fields retain their inherited radius. Agenda rows join into a white group with rounded first/last outer corners and flat shared edges. Available windows use dashed bottom dividers rather than separate cards. Recovery and learning rows use open space and hairlines.

## Components

### Buttons

Common primary controls use the ink-text token on canvas-colored labels. Inside current work, the primary action switches to apricot and dark action ink. Secondary controls use white, a hairline and a fine-pointer soft hover; availability and recovery can be transparent in context. Primary hover retains inherited brightness feedback. Busy controls retain native disabled behavior and reduced opacity. Standard button tokens record minimum height, not a fixed text-clipping height.

Keyboard focus is a (2px) amber outline with (3px) offset for buttons, links, fields, textareas and summaries; current-work buttons/links use apricot. Availability is icon-only on phone with its accessible name retained. A skip link targets the focusable main workspace.

### Chips

The current track is an informational tag with a compact radius and light stroke (`#6b7879`) against ink. Track filters are pressed buttons in a bordered segmented group; selection is white with a small shadow. Day selection uses its own white bordered backplate. Preserve `aria-pressed` and explicit track text.

### Cards / Containers

The focus workbench contains state, an actionable Fraunces task title, the first real instruction, and existing session/review controls. Accepted submissions can still require a learning check; acceptance must not become a completion claim. The ready-empty state replaces the workbench with honest explanatory copy and Browse roadmap.

The context half shows saved notes as “Where you left off”; when absent, it shows actual criteria as “Before you finish”. If both are absent it shows a plain empty-context sentence. It does not repeat the instruction as fabricated notes. The paper reading area is (112px–168px) high before phone's (84px) minimum. Open task reaches the existing editable workspace. Orby receives the displayed task's ID explicitly, preserving separation from retained conversation drafts.

Agenda entries are compact whole-row task buttons, with real time blocks, duration or completion state and a directional cue. Available windows remain informational. Recovery/revision rows expose their actual reason; recovery proposals still require the existing user decision.

### Inputs / Fields

Inherited labeled fields use the surface color, stronger field boundary, field radius and padding from the input token. Carets use amber. Header search is a command-launch button, not an editable field. It opens the existing search/Orby flow; the keyboard hint hides on phone. Dialog layouts and validation behavior remain with their incumbent components.

### Navigation

Icon-and-label destinations use an ink rail, lighter selected backplate and apricot active icon. Active destinations expose `aria-current="page"`. Tablet hides visual labels while retaining accessible names and native title hints. Phone restores short labels below icons. Search, theme and preferences remain in the header; desktop profile and utilities stay in the rail footer.

### Motion and state feedback

The workbench arrives once with opacity (`.6` to `1`) and vertical displacement (`6px` to `0`) over (300ms), using the incumbent ease-out. Button colors respond over (140ms); press feedback uses (150ms) and scale (`.96`). Day selection is anchored Motion layout over (150ms), with zero duration for reduced motion. Reduced motion removes workbench arrival and button displacement; the incumbent global rule also suppresses remaining animation/transition.

Time definitions, captured versus cached evidence and connection coverage remain visible through lower disclosures. Recorded focus is separate from observed editor activity. Status/error messages retain their accessible roles and explicit unavailable states. The sample-record preview label is a local evidence disclosure.

## Do's and Don'ts

### Do:

- **Do** use the built light tokens and ink/apricot contrast for the shared shell and Dashboard.
- **Do** keep the task/action and genuine context joined in the focus workbench.
- **Do** use Fraunces for the day and current task, with Manrope for controls and reading.
- **Do** preserve notes, criteria, learning checks, recorded focus and captured evidence as separate facts.
- **Do** retain accessible names, pressed/current states, keyboard focus, wrapping and reduced-motion behavior.
- **Do** keep font licenses and existing SVG provenance with redistributed assets.

### Don't:

- **Don't** restore obsolete token values or the rejected equal-weight card/rail composition.
- **Don't** invent notes, duplicate instructions as notes or apply ruled texture outside real task context.
- **Don't** imply that other page bodies or the dark fallback have completed this design checkpoint.
- **Don't** treat local sample data, finish review or documentation as owner acceptance or deployment evidence.
