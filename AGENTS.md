# Orbit project guidance

The user has attached design and communication skills at `/Users/shashwat/vscode/Skills`.
Use applicable skills from this folder for future work on this project. Read their
`SKILL.md` and only the relevant referenced recipes before applying them.

**This entire skills folder is read-only.** Never edit, install, copy outputs into,
or generate caches inside it. Keep project changes and design rationale here in
the Orbit repository. Do not assume optional skills mentioned in a document are
installed. Skill references to another coding agent do not authorize delegation.

- Surface/control polish: `skills/better-ui/SKILL.md`.
- Building purposeful motion: `skills/animate/SKILL.md`.
- Clear technical explanations: `skills/ste/SKILL.md`.
- Other skills in the folder: apply only when relevant to the actual request.

The user rejected the emerald/olive appearance. The current porcelain/graphite
palette and restrained amber attention accents are documented in
`docs/design-system.md`; historical green design notes there are superseded.
Preserve usable tracking, accessibility, draft protection and source provenance
while refining the design. Do not claim installed-device synchronization, voice,
deployment or Supabase cutover from simulated data or a successful build.

## Delivery priority — 15 October 2026

The user now prioritizes completing the functioning product over prolonged visual
polish. Complete backend, automatic workflows and deployment readiness first.
Limit visual work to usability/accessibility defects that block those journeys;
do not require cosmetic feedback before moving through functional checkpoints.
Keep tests and honest verification boundaries. Orby's interviewer mode belongs
in the late-stage backlog, after the core release; do not implement it now.

## Feature checkpoints

The user requires one feature at a time. The 11 October Chats reconstruction is
one checkpoint, not approval of the overall product design. Before moving to a
new feature, finish its working journey, check actual desktop/tablet/phone
layouts, document concrete skill decisions and remaining limitations, and show
the user a reviewable result. Obtain their design feedback before broadening
scope. Do not call a palette-only change a redesign. Keep unrelated feature
fixes in the backlog rather than mixing them into a checkpoint.

## Current authorized presentation pass

The user's latest pasted specification authorizes sequential presentation-only
phases across all existing screens. Follow `docs/ui-polish-phases.md`; validate and
commit each phase before the next. This supersedes the prior Chats-only hold for
this pass, without authorizing business logic, data, routing or API changes.

## UI rollback — 12 October 2026

The user rejected the presentation polish pass and requested the previous UI.
The presentation source is restored to `a0e9784`. The phased presentation-pass
authorization above is historical and does not authorize reapplying rejected
changes. The approved theme-save concurrency fix remains. Keep the restored UI
unless the user requests a new design change.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
