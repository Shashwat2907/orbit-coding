# Orbit — recovery design system

This replaces the previous mineral/grain and abstract-orb direction. The approved recovery PRD is the source of scope. Anthropic's [frontend-design skill](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) informs the subject-specific hierarchy, original character and critique process. A design generator's marketing template is not the product design.

## Composition and material

The outer shell is warm paper in light mode and deep forest graphite in dark mode, with one continuous working canvas. Navigation, the command surface and the agenda share alignment. Violet marks attention; green marks development. Color never carries track/status meaning alone. No grain overlay remains. Surface depth comes from borders, soft inner material and context, with the original 3D character carrying most visual expression.

Typography uses the device's system family. Hierarchy comes from size, weight, contrast and spacing; measurements use tabular numerals. Spacing follows 4/8/12/16/24/32/48. Each layout element has a purpose: the next task controls are attached to that task; exact approved time blocks form the agenda; capacity/observations form a secondary rail. At tablet widths the rail moves below the agenda before the main work becomes cramped. Phone navigation moves to the bottom and retains all destinations.

## Context and direct interaction

Search and coaching share one composer. Deterministic intent routing is visible and overrideable. Local search is immediate; the server lookup is debounced; typing does not invoke a model. Questions have explicit task context and editable dictation. Natural-language scheduling remains visibly incomplete until implemented. A single native dialog owns focus, background inertness and dismissal. Task and problem inspectors fill the phone viewport; desktop uses a context-preserving side inspector. Closing notes or an unsent question exposes an inline draft guard.

The task workspace puts the problem/resource link first, then outcome criteria, optional notes and automatically linked work. It does not ask the user to paste evidence. Captured work and verified understanding are separate. The journal exposes attempts, exact code comparison, notes and retained replay; personal difficulty is editable separately from platform metadata, including custom labels. Company chips require actual sourced records.

## Character and motion

Orby is an original procedural model (`shared/orby-model.mjs`): a split porcelain shell, recessed face, hinged feelers and articulated hands. Pose source is `shared/orby-character.mjs`. Listening, thinking, uncertainty, help, success and rest change the rig; pose changes interpolate and can be interrupted. Pointer attention is subtle. No heavy shader/environment dependency is required. One lazily loaded canvas is mounted in the open command surface; hidden pages unmount it, reduced motion uses settled poses and low-power devices have a matching SVG fallback. Extension v0.3 now reuses the same locally bundled model and rig; installed capture verification remains required.

Day/mode/journal markers explain selection through shared layout. Press/hover states acknowledge interaction. Reading surfaces do not repeatedly fade or slide in. The frequent session clock renders independently of the rest of the workspace; unchanged polling revisions do not replace the workspace state. Initial loading/network/performance still require measurement before accepting responsiveness targets.

## Verification boundary

This milestone is a working visual prototype using actual imported records, not full product acceptance. Browser checks cover desktop/tablet/phone widths, command routing, record opening, task draft protection and phone inspector sizing. Actual Safari installed-app, keyboard/dictation permission, cross-device and slow-device performance checks remain required. User review of Dashboard, journal and Orby precedes extending this system throughout the product.

## Profile and companion refinement — 10 October 2026

This focused pass implements the user's next four priorities; it does not mark the rest of the recovery PRD complete.

- **Texture has a role.** Surface finish comes from directional tint, highlighted edges, recessed control rails and measured contrast. Diagonal etching and full-page grain have been removed. A small highlight follows a fine pointer using compositor transforms, without repainting a full-card gradient. Touch and reduced-motion modes do not track a light source.
- **Motion explains relationships.** Navigation and platform filters use shared moving selection markers. Buttons compress slightly on press; result arrows move toward their destination. Detail surfaces slide in and return after their draft guards pass, rather than fading every content row. The mobile view fills the viewport, has an explicit Back action, respects safe areas, and supports a rightward swipe on its header; scrolling content does not trigger dismissal. Draft guards still handle Back/Escape. Attempt Back now also clears its URL so a refresh cannot reopen the closed record. Browser-native Back with unsaved drafts is still a separate outstanding navigation requirement.
- **Orby is one articulated character.** `shared/orby-model.mjs` builds the same locally bundled 3D geometry for the website and MV3 popup. `shared/orby-motion.mjs` provides blinking, gaze, breathing, hand waves, thinking, listening, uncertainty, help, celebration and resting. A tap/keyboard greeting produces a short wave; an inactive companion rests after 20 seconds; incoming recent accepted work or completed tasks can cue celebration in an open companion. Busy and listening states take priority. Hidden pages stop rendering and reduced motion settles poses. The command-bar miniature keeps the search control light; opening it loads the full character.
- **Profile tells a sourced story.** Name and handles lead, followed by problem-solving range, contest performance and consistency. Each section has an independent combined/LeetCode/Codeforces filter. LeetCode's provider difficulty is separate from personal Tracker labels. Contest timelines combine platforms, but rating traces retain their separate scales. Missing rank/current rating remain unavailable, and zero contest solves stay zero. Activity uses rolling-year submissions, active days and longest observed streak, with dates, accessible cells and month labels. Source limits are expandable rather than occupying the main reading hierarchy.
- **Extension prioritizes the current work.** Character and contextual question composer lead. Queue health is a separate factual ledger; setup, pairing and replay controls expand on demand. Editable dictation is offered when the browser supports it. New extension context does not replace an existing website draft without a choice, and waits for another open record to close rather than opening competing modal views. The popup uses local bundled assets, no remote scripts, and no extra code-editor/login-cookie permissions.

The shared 3D bundle still requires first-use loading and device performance verification; no universal smoothness or frame-rate claim is made from desktop preview alone.

## Single composer and rendering cost — 10 October 2026

Search opens as one input with compact discovery. Exact saved records take precedence; successful searches with no matches can offer coaching. Failed searches explicitly remain failures. No model request occurs from typing. The Find/Ask/Plan tabs and empty companion hero are gone. Orby emerges from the right edge of the input only for coaching; his canvas warms lazily and rests without continuous frames. Earlier conversations are collapsed. The matching top-bar control is hidden while the command view owns focus. On phones the same composer slides into a full-screen workspace with Back and safe-area spacing.

Warm paper and cream controls provide light-mode hierarchy. Dark mode uses forest graphite, brighter cream text and sage edge accents, separating reading surfaces from recessed controls. The modal scrim does not blur the entire app. Press feedback and moving selection markers preserve causal interaction; transforms avoid layout animation. The character caps device pixel ratio at 1.25. These changes reduce specific rendering costs; physical-device frame timing remains unverified.

The v0.4 extension introduces an on-page guide using the shared rig, mounted only while expanded. Its context is editor source or an explicitly incomplete numbered excerpt, with caret metadata when available. It can offer a Go to line action without changing source. This is not pixel vision or continuous screen recording. Its local visual preview disables capture, synchronization and AI requests.

## 11 October — context and voice interaction corrections

The command field remains the one website entry point. Natural questions bring the character out of that field; exact record matches stay searchable, explicit overrides remain available, and failed search is not treated as proof of an empty database. Saved conversations resume their canonical problem thread and latest owned snapshot, with a saved-source label to prevent confusing it with a live editor.

In the extension, context/history/status sit next to the code. Thinking dots, a character pose and a soft halo acknowledge actual waiting; no loading animation pretends an answer succeeded. Pending responses refresh without another question. Voice mode collapses the journal into the character, waveform, transcript and turn controls. Returning to text preserves the draft. Finishing a turn and sending it are distinct actions so misheard code identifiers remain editable.

Warm paper and deep green enamel share control/surface/edge values across the website, popup and guide. Depth comes from restrained edge light and recessed controls, not stripes or a permanent grain overlay. Thinking/listening state changes are event-driven; repeating audio-level updates do not reset the WebGL render clock. Animations stop when hidden/disposed and reduced-motion users keep static state cues. Preview expression buttons exist only on the isolated, explicitly labelled visual preview.
