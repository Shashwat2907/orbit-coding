# Feature completion scope update — 17 October 2026

The platform must serve LeetCode, Codeforces and eventual development learning.
A good LeetCode demonstration does not establish support for the other tracks.
These are implementation requirements and acceptance gates, not shipped features.
Keep one working checkpoint at a time and preserve the current app design.

## A. Tracker metadata and adding tracked items — problem checkpoint implemented

Original source gap (addressed for platform problems in this checkpoint): `lib/server/providers.ts` receives Codeforces problem objects
but forwards no tags/rating to `capture`. `CaptureInput` has no metadata fields,
and the observed problem registration initializes an empty topic. LeetCode history
requests submission/profile fields without a corresponding per-problem tag flow.
The tracker PATCH route cannot update topics or create a tracked problem. The
Problem model has a single topic string and no personal revision collections.

Implemented platform-problem checkpoint: see [delivery and verification](tracker-metadata-checkpoint.md).
Resource items and numeric-rating range filters remain separate follow-ups; they
are not claimed shipped. Full backfill remains incremental and Gym live metadata
is not yet verified. The requirements below retain that broader scope.

Requirements:

- Preserve canonical platform identity, problem name, source tags, platform
  difficulty/rating and metadata freshness. Codeforces documents tags/rating on
  its Problem object. Keep LeetCode observations tied to its current supported
  response fields and tolerate unavailable data; do not invent an official API.
- Backfill known items in bounded, cached, retryable work. Do not request every
  problem again on each tracker render or require an AI call to assign metadata.
- Keep provider tags separate from personal tags/patterns and personal difficulty.
  Refreshes must preserve edits. Distinguish unknown tags from an empty source list.
- Add a first-class **Add to Tracker** flow for a problem or resource the user
  chooses, including unsolved/bookmarked work without a platform submission.
  This is the current interpretation of the user's “add a tracking thing.”
- Accept a validated platform/resource link, fetch what is available, allow manual
  details, notes and progress state, and avoid duplicate canonical problem records.
  Manual tracking never creates an accepted submission or fabricated solve time.
- Integrate topic/pattern/platform/rating/status filters and search. Creating an
  item must make it immediately discoverable and open its correct journal/resource.
- Extend the saved data model compatibly: preserve existing imported topic text,
  notes, source associations, timing and user edits. Keep owner isolation and
  concurrent editing checks. Plan a safe migration before changing stored shape.

Acceptance: LC/CF examples receive real available tags; metadata failure leaves a
usable editable item; manual unsolved tracking persists after reload; imports and
refreshes do not duplicate it or overwrite personal annotations. Check desktop,
phone, keyboard, loading/error and offline-retry states.

Source: [Codeforces Problem fields](https://codeforces.com/apiHelp/objects#Problem).

## B. Personal revision bookmarks and lists — problem lists and selected recall scheduling implemented

The [personal collections checkpoint](revision-lists-checkpoint.md) implements named
private lists and bookmarks. [Selected-bookmark recall scheduling](revision-scheduling-checkpoint.md) is now
implemented. Real-account completion acceptance and generic resource bookmarks
remain separate checks; the broader acceptance below is retained.

A boolean revision flag and a computed recall queue are not personal collections.
Build named private lists such as “DP recall,” “Interview revisit” or “CF greedy.”

- Bookmark from Tracker, a journal, recent work or a resource; create/rename lists,
  add/remove/reorder items, search/filter them and optionally annotate why to return.
- Reference canonical problem/resource records instead of cloning their history.
  One item may belong to multiple lists without increasing solved or activity counts.
- Keep bookmarks separate from mastery, accepted status and scheduled recall.
  Adding a bookmark does not imply a due date or another compulsory task.
- Let the user plan selected items through a capacity-aware schedule preview,
  reusing suitable revision slots and avoiding duplicate open recalls. Retain
  accept/reject/adjust/undo and original dates until approval.
- Explain due, unscheduled, completed and dismissed states. A new independent
  recall may resolve its scheduled task while the bookmark remains in a custom list.
- Verify persistence, privacy, missing/deleted references and conflict-safe edits.

Acceptance: create a list, add LC and CF problems, reopen it, reorder/remove items,
plan one recall, complete it and retain the personal collection correctly.

## C. Reviews that lead to useful work — actionable controls and evidence checks implemented

[Actionable review checkpoint](actionable-review-checkpoint.md) implements linked actions,
versioned feedback/corrections, conservative source checks and a small evaluated
case set. General model accuracy and long-term usefulness remain unverified.

Generated text passing a schema is insufficient. Evaluate the review against a
specific learning decision and the available evidence.

- Separate concrete code changes from inferred reasoning. Label fix, method pivot,
  refinement and revision only when current/previous source and context support it.
- Show the important change and why it matters, with relevant lines/snippets and
  a small boundary/example trace. Repeated boilerplate is not a new insight.
- Identify one useful next action: test a concrete input, explain an invariant,
  compare complexity, revisit a prerequisite, or attempt a delayed recall.
- Make the action executable in Orbit: open the exact attempt comparison, save a
  check, add to a personal list or propose recall. Avoid detached generic advice.
- Tie brute/better/optimal explanations to the learner's actual C++ and constraints.
  Preserve exact submitted code and personal editorial edits. Do not force three
  distinct strategies when no honest intermediate method exists; explain equivalence.
- Use related coaching history and assistance context without overstating mastery.
  Requesting help is not a weakness; later unaided evidence can change the conclusion.
- Generate cross-problem findings only with repeated comparable evidence and a
  visible coverage/confidence limit. Compare revisions over time rather than turning
  one wrong verdict into a claim about the learner's ability.
- Support “useful / not useful,” correction and dismissal. Regeneration must respect
  corrections and preserve edits; stale findings need explicit invalidation.

Acceptance: a small reviewed set of fixes, pivots, unchanged resubmissions, missing
source and fresh recall cases. Assess correctness, evidence, specificity and whether
an action actually changes the next practice decision. Include poor examples; do
not declare quality solved because a model returned every required field.

## D. Codeforces as a full product journey

[Codeforces history checkpoint](codeforces-history-checkpoint.md) now implements
bounded backfill/rejudges, retained solved counts, independent rating failures and
accurate API coverage. Installed-site acceptance and participant-type separation
remain required; the full checkpoint below is not yet complete.


- Verify contest/problemset/Gym identities and supported page layouts, tags and
  numerical ratings, pending/final verdict updates and pagination beyond the
  current latest-100 import. Missing permission/source stays visible.
- Distinguish official rated, practice, virtual and Gym activity. Rated history is
  not a complete list of contests attempted. Reconcile timestamps and rankings
  using the source's meaning rather than assuming LC fields apply unchanged.
- Test the installed extension on an actual CF problem, submit page and verdict
  page; persist source, attempts, replay/timing where observable, journal, reviews,
  bookmarks and profile updates with the Orbit tab closed.
- CF often involves a local editor and file upload. Browser capture cannot observe
  work in VS Code or another native editor. Label that missing coverage; any future
  optional editor integration is a separate explicit design, not silent monitoring.
- Retain problem-source and assistance distinctions during contest practice.
  Never make an unsolicited Orby intervention in a real contest/interview.

Acceptance: at least one real supported CF work/submit journey plus isolated
pending, duplicate, interrupted, virtual/Gym and unavailable-source cases. Do not
infer CF readiness from LC tests or a rating endpoint returning successfully.

## E. Structured theory and resource learning — existing theory task checkpoint implemented

[Structured resource checkpoint](resource-learning-checkpoint.md) implements ordered
lessons, explicit study/resume progress, notes, saved recall and self-reported
completion on existing theory tasks. Course imports, generic resource tracking and
automatic grading remain later. The broader requirements below retain that scope.

Use a resource type rather than assuming every DSA task is a coding problem.

- Resource kinds can include theory/article, video/lesson, course unit, problem
  and project. Use **Open resource** for theory; **Open problem** only for a problem.
- A topic contains prerequisites, a learning goal, an ordered lesson/article sequence,
  source links with chapters/timestamps where supplied, an example/walkthrough,
  notes, recall checks and linked practice. A playlist alone is not that structure.
- Record item-level and topic-level progress with resume points the learner controls.
  Distinguish opened, self-reported studied and demonstrated understanding; do not
  claim automatic watching/reading comprehension or external playback tracking.
- Theory completion uses explanation/recall checks and optional notes; it should
  not wait for a nonexistent coding submission. Bridge the concept to relevant
  LC/CF practice without inventing a problem link or accepted status.
- Create the theory/resource interface and completion rules before bulk-importing
  a curriculum. Keep source attribution and separate summaries from source text.

Acceptance: finish a theory unit, resume its next resource, save notes, answer a
recall check and open its linked practice. No theory view displays a misleading
problem action or requires a platform solve to record study progress.

## F. Web development — discovery deferred

The track remains in scope; the user explicitly wants to decide its detailed
workflow later. Do not invent a full development product or call current GitHub
commit import equivalent to learning verification.

When that checkpoint begins, map theory → small exercise → project milestone →
change/test evidence → explanation/review, with appropriate article/docs/repository/
preview links. Evaluate the learner's reasoning, debugging and demonstrated work;
commit counts are activity, not proficiency. Decide IDE integrations and automatic
observations only after the intended workflow and privacy controls are clear.

## G. Deferred 3D landing page and motion design

This is an intentionally richer public experience, not another redesign of every
workspace control. Do it after the working private release and public onboarding
requirements are ready, alongside the late-stage backlog containing interviewer mode.

The future implementation must actually read and apply the attached read-only
skills: `/Users/shashwat/vscode/Skills/skills/better-ui/SKILL.md` and
`/Users/shashwat/vscode/Skills/skills/animate/SKILL.md`, plus the applicable layout,
color, typography and accessibility skills found in that folder at that time.
Their instructions have been read for this brief. Never edit the skills folder
or invent an installed 3D skill. Read referenced recipes when implementing a match.

Art/interaction direction:

- Orby guides an interactive 3D learning journey: an attempt, a concrete code change,
  a saved journal and a later successful recall. Explain the product through motion,
  rather than placing a spinning ornament beside marketing text.
- Use the existing Three.js/Orby capability where practical, with intentional
  lighting, materials, depth, contrast and typography. Texture comes from those
  materials/composition, not diagonal-line overlays or a new emerald palette.
- Allow pointer exploration and an equivalent touch interaction; keep copy and
  calls to action stable. Stage transitions and milestones with purposeful,
  interruptible motion. Do not hijack scrolling or bury sign-in behind a long intro.
- Offer a clearly labeled anonymous product demo, clear sign-in and extension setup.
  Demonstrate only working functionality; no personal code or invented achievements.
- Treat first-visit marketing as the rare explanatory/delight tier. Frequent
  controls still respond promptly. Use project motion tokens and the skills' exact
  recipes rather than layering unrelated easing systems.
- Lazy-load 3D after useful content; keep a lightweight first frame and WebGL fallback.
  Cap mobile rendering load, pause offscreen/background animation and avoid layout
  thrashing or whole-scene recreation on each keystroke/scroll event.
- Ship reduced-motion, keyboard, contrast and touch behavior with the design. Text,
  navigation and onboarding must remain usable with animation/WebGL disabled.
- Measure first load, frame pacing and responsiveness on a mid-range phone as well
  as desktop. Test rapid reversals, resize/orientation and asset-loading failures.
  “Looks animated in a screenshot” does not establish smoothness.

Acceptance: the 3D interaction clearly communicates Orbit, remains smooth under
normal loading, works on mobile and respects accessibility. Show a concrete
reviewable page before expanding decorative polish elsewhere. Interviewer mode
retains its existing separate scope and is not implicitly part of the landing build.

## Standalone resource library — 19 October 2026

[Saved-resource checkpoint](resource-library-checkpoint.md) adds Tracker → Resources:
article/video/course creation, both tracks, search/filters, duplicate protection,
lessons/notes/recall/resume and existing self-reported completion. Resources stay
outside automatic scheduling and coding solves; native owned storage and backup
support them without a new schema. 409 checks pass, with desktop/tablet/phone checks.
Provider/playlist import, named resource collections and detailed development
learning remain later. Installed Codeforces acceptance stays deferred; hosting
selection is paused. No real account sample records or paid services were added.

## Development evidence review — 19 October 2026

[Commit-review checkpoint](development-review-checkpoint.md) fixes existing development
activity: complete retained-history search/filter/paging, separate per-outcome
reflections, safe retries/conflict protection, draft guards, snapshot fallback and
an explicit route back to the learning task. Theory resources stay separate;
linking never completes an outcome. 414 checks and desktop/tablet/phone component
checks pass. Live GitHub import acceptance, complete upstream backfill and the
broader development-learning product remain unverified/deferred respectively.
No provider write, new AI call, deployment or paid service was enabled.
