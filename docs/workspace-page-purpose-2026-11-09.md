> Archived design exploration. On 5 December the owner chose the deployed Dashboard. The current decision and checklist are in the [project review](orbit-review-2026-12-05.md).

# Orbit page roles and redesign sequence

The previous local Dashboard preview is rejected. Its slogan and colors changed,
but its card/rail composition gave supporting information too much weight. The
replacement starts in light mode and changes the arrangement, not just tokens.

| Surface | The question it must answer | Primary journey | Hierarchy to change |
| --- | --- | --- | --- |
| Dashboard | What should I work on now? | Resume → next planned block → learning/revision | One full-width focus workbench, useful notes beside it, compact agenda beneath. Time/capture/activity support the work rather than compete with it. |
| Roadmap | What am I learning, and in what order? | Pick curriculum → understand prerequisites → plan or complete a task | Separate the curriculum from calendar allocation. Resources say Open resource; practice says Open problem. Completion criteria stay visible. |
| Tracker | Where is my work? | Search/filter → find latest attempt or revision → open journal | A dense, readable problem index. Filters scope the rows. Personal lists and revision remain directly reachable. |
| Problem journal | What changed, and what should I remember? | Inspect attempt → compare → retain explanation/notes → replay | Attempt context and source quality first; comparison/editorial/notes are real work areas. Do not bury code in a decorative card stack. |
| Review | What needs attention next? | See specific evidence → recall or repair → schedule next practice | Prioritized actionable learning checks, not a dashboard of vague insights. Show why each action matters. |
| Chats | Which conversation am I continuing? | Find thread → read context → send a turn | Persistent history and stable composer. User right, Orby left; context remains attached to the correct thread. |
| Profile / settings | Is my workspace connected and healthy? | Inspect source → fix a connection → control account/preferences | Identity and connection health before secondary stats. Details disclose actual limitations. |

## Current checkpoint

Implement the shared shell and Dashboard first. Resume stays the dominant action.
Use a dark ink focus region against a light workspace, a genuinely ruled note
surface for saved task context, and a compact agenda. Keep the actual APIs,
completion distinctions, saved drafts, timing definitions and provenance intact.
No auth, infrastructure, editorial or capture changes are part of this pass.

## Subsequent checkpoints

After owner feedback on this direction: Roadmap; Tracker and problem journal;
Review; Chats; Profile/settings. Each gets its whole working journey checked at
desktop, tablet and phone sizes before moving on. Dark-mode refinement follows
the approved light-mode system. Landing page remains a separate Persuade surface.
