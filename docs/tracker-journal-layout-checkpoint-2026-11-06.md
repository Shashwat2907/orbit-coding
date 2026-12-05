# Tracker → journal layout checkpoint — 6 November 2026

## Scope and direction

Improve the existing working journey inside the approved graphite/porcelain and
restrained amber system. This is a representative hierarchy/layout checkpoint,
not the complete website redesign or a palette replacement. The task path is
find a problem → inspect an attempt → keep a note or save to a revision list.

Before: Tracker's heading compressed into a narrow column beside actions on
intermediate widths. Every advanced filter and metadata-refresh explanation
preceded the record. Journal settings, company sources and three timing measures
preceded its section navigation and submitted code.

After: the heading/actions reflow deliberately. Search/status/sorting stay
visible; the native Filters disclosure groups platform/topic/difficulty/company
and metadata refresh, with an active-filter count and clear action. Desktop
columns name what each row contains. A chevron and Open journal distinguish the
internal destination from the external Open problem link. Bookmarks remain a
separate 44px control with a filled saved state.

The journal opens with source context and a compact captured-history summary,
then revision-list access and Problem details & timing, followed by section
navigation and the actual attempt/code. Difficulty, topics, company provenance
and the full timing definition remain mounted in the supporting disclosure.
Existing save/conflict/draft guards, prompts, filters, pagination, source links,
replay, conversation and editorial actions are preserved. No API, database,
authentication, provider call, polling cadence or extension release changes.

## Skill decisions

- Read-only STE: state outcomes and boundaries plainly.
- Read-only better-ui: consistent controls, static selection cues, native
  disclosure semantics and focus outlines; preserve existing custom menus and
  scrollbar system.
- Read-only animate: routine filtering/disclosures get instant response rather
  than staged motion. Existing native dialog transitions (220ms desktop, 260ms
  mobile) and reduced-motion behavior stay intact. No new animation library or
  frame-by-frame state is introduced; no new claim that installed-device stutter
  is resolved.
- Impeccable Operate/layout: prioritize the user's saved work, group supporting
  details, align data columns and keep long titles readable. The launcher found
  historical docs/DESIGN.md with superseded colors; AGENTS.md and
  docs/design-system.md explicitly supersede it. No unrelated context repair.
- React review: presentation changes leave existing request lifecycles, bounded
  data reads and draft ownership intact. Native details do not unmount editors.

## Verification

717 existing automated tests pass; focused Tracker/journal coverage also passes.
Type check passes. Existing lint findings remain unchanged: WorkspaceApp 32,
ProblemWorkspace 1, TrackerBrowser 0. No repository-wide lint-clean claim.
The mechanical detector reports only two pre-existing thick accent borders in
unrelated selectors at workspace.css lines 29/183; neither was introduced here.

An isolated preview used actual WorkspaceApp/TrackerBrowser/ProblemWorkspace,
Dialog, custom selects and app CSS with synthetic data/API responses only.
Checked 1440×900 desktop, 820×1180 tablet, 393×852 phone, and a 320×800 light-theme
long-title journal. Light and dark compositions were inspected. Verified
matching journal links, platform filter/clear, keyboard disclosure opening,
topic/platform menus, notes saving, revision-list form access and timing details.
Phone filter controls measure 44px minimum. No page horizontal overflow; code,
attempt rail and journal tabs scroll within their own regions. Console error
scan returned none. Actual native reduced-motion preference and real owner
records were not exercised. The temporary server/tab are closed and viewport
reset. Screenshots/receipts are private under
work/tracker-journal-layout-2026-11-06/.

## Release

The tested production build `dpl_8VpP6hPLtbH99szExYQy3fzTchdt` is live at
https://orbit-coding.vercel.app. All 24 staged and 18 live page/access/signed-
download checks pass. A 30-minute error/fatal scan returned no matching entries;
this is limited observation, not owner-session acceptance. The previous build
remains available for rollback. No extension update is required.

No owner acceptance of this visual checkpoint is inferred. Review this journey before extending the layout language
into Dashboard, Roadmap, Review, Chats or Profile. Automatic editorial generation
remains on; editorial polishing remains deferred.
