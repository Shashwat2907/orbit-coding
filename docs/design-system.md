# Orbit — recovery design system

This replaces the previous mineral/grain and abstract-orb direction. The approved recovery PRD is the source of scope. Anthropic's [frontend-design skill](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) informs the subject-specific hierarchy, original character and critique process. A design generator's marketing template is not the product design.

## Composition and material

The outer shell is quiet graphite or cool porcelain, with one continuous working canvas. Navigation, the command surface and the agenda share alignment. Violet marks attention; green marks development. Color never carries track/status meaning alone. No grain overlay remains. Surface depth comes from borders, soft inner material and context, with the original 3D character carrying most visual expression.

Typography uses the device's system family. Hierarchy comes from size, weight, contrast and spacing; measurements use tabular numerals. Spacing follows 4/8/12/16/24/32/48. Each layout element has a purpose: the next task controls are attached to that task; exact approved time blocks form the agenda; capacity/observations form a secondary rail. At tablet widths the rail moves below the agenda before the main work becomes cramped. Phone navigation moves to the bottom and retains all destinations.

## Context and direct interaction

Search and coaching share one composer. Deterministic intent routing is visible and overrideable. Local search is immediate; the server lookup is debounced; typing does not invoke a model. Questions have explicit task context and editable dictation. Natural-language scheduling remains visibly incomplete until implemented. A single native dialog owns focus, background inertness and dismissal. Task and problem inspectors fill the phone viewport; desktop uses a context-preserving side inspector. Closing notes or an unsent question exposes an inline draft guard.

The task workspace puts the problem/resource link first, then outcome criteria, optional notes and automatically linked work. It does not ask the user to paste evidence. Captured work and verified understanding are separate. The journal exposes attempts, exact code comparison, notes and retained replay; personal difficulty is editable separately from platform metadata, including custom labels. Company chips require actual sourced records.

## Character and motion

Orby is an original procedural model (`components/OrbyScene.tsx`): a split porcelain shell, recessed face, hinged feelers and articulated hands. Pose source is `shared/orby-character.mjs`. Listening, thinking, uncertainty, help, success and rest change the rig; pose changes interpolate and can be interrupted. Pointer attention is subtle. No heavy shader/environment dependency is required. One lazily loaded canvas is mounted in the open command surface; hidden pages unmount it, reduced motion uses settled poses and low-power devices have a matching SVG fallback. Extension use of this model is a later implementation requirement, not complete.

Day/mode/journal markers explain selection through shared layout. Press/hover states acknowledge interaction. Reading surfaces do not repeatedly fade or slide in. The frequent session clock renders independently of the rest of the workspace; unchanged polling revisions do not replace the workspace state. Initial loading/network/performance still require measurement before accepting responsiveness targets.

## Verification boundary

This milestone is a working visual prototype using actual imported records, not full product acceptance. Browser checks cover desktop/tablet/phone widths, command routing, record opening, task draft protection and phone inspector sizing. Actual Safari installed-app, keyboard/dictation permission, cross-device and slow-device performance checks remain required. User review of Dashboard, journal and Orby precedes extending this system throughout the product.
