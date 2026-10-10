# Orbit recovery PRD — approved 10 October 2026

The user approved the revised PRD with “continue i guess”. This supersedes the visual direction, storage and release-completion claims in earlier delivery notes. Keep historical notes as history, not as proof of acceptance. The product is a private personal coding workspace first, with owned records and independent accounts for future users.

## Decisions

- Refined spatial workspace: quiet Arc/Dia-inspired chrome, aligned readable surfaces, light/dark themes, purposeful direct interaction. No permanent grain layer or decorative card grid.
- Original sculptural 3D Orby, shared with the extension; one Search or ask Orby surface, explicit Find/Ask/Do override. No model invocation per keystroke.
- Mac Arc/Chrome capture; complete application capabilities and replay viewing on Mac/iPad/iPhone. Mobile source capture is outside the first acceptance run.
- Independent Next.js + Supabase Auth/Postgres/Storage/Realtime. Supabase project gcduukmpipmgmzfbthfr, Mumbai. Current Sites/D1 runtime is retained only until verified migration, not described as Postgres-backed.
- Hosted Gemini first, verified model and C++ evaluation before acceptance. No automatic paid fallback. Custom hosting later.
- Detailed replay expires after 90 days; submissions, source versions, notes and learning outcomes remain durable.
- Local work now. Private deployment later, after acceptance. No public signup or profile sharing by default.

## Requirements and acceptance evidence

| ID | Requirement | Acceptance |
| --- | --- | --- |
| UX-01 | Five destinations: Dashboard, Roadmap, Tracker, Review, Profile | Keyboard/touch navigation, stable record links, Back, restored filters/scroll |
| UX-02 | Responsive shared workspace | Real Mac/iPad/iPhone and installed-app checks; safe areas, keyboard, rotation |
| UX-03 | Purposeful interactivity | Shared selection marker, contextual expansion, diff selection, replay scrub, actionable findings; no repeated fade/slide entrances |
| UX-04 | Consistent overlay behavior | One modal at a time, correct focus restoration, preserved drafts, no window prompt/confirm |
| PERF-01 | Isolated frequent rendering | Timer does not rerender/remount the workspace or change focus |
| PERF-02 | Measured performance | Target input acknowledgement <=100ms, INP <200ms, CLS <0.1, LCP <2.5s in recorded conditions |
| DASH-01 | Actionable daily agenda | Approved blocks have exact start/end; free windows and unallocated tasks are distinct |
| DASH-02 | Transparent capacity/activity | Planned/available/observed are separately labelled; extension never pretends to infer all availability |
| DASH-03 | Separate all-task browser | No long inline expansion on Dashboard |
| PLAN-01 | Existing scheduling contract | Normal weekday/weekend 6/8h, ceilings 8/12h, max block 2h, weekly 60/40 DSA/dev |
| PLAN-02 | Academic capacity | SY2/E2 only, mentor excluded, CEP ends16:00, semester instruction end; study starts17Oct2026, exam maintenance per imported calendar |
| PLAN-03 | Stable recovery | Completed work fixed, unfinished requirements buffer-first, prerequisites, approval, rejection questions and conflict-aware undo |
| LEARN-01 | Solve separate from mastery | AC satisfies current solve requirement; old AC never completes later revision; no false independence |
| TRACK-01 | Editable personal difficulty | Preserve imported/custom labels, independent platform difficulty/rating, survives sync |
| TRACK-02 | Problem journal | Prominent link, attempts, episodes, exact submitted source, comparison, notes, revision and replay |
| TRACK-03 | Company associations | Real source/importer, provenance/date/window, filters/chips/directory; no empty placeholder declared complete |
| CAP-01 | Reliable extension capture | Real Arc/Chrome submissions including keyboard, SPA, concurrent tabs, retry/restart and unavailable source |
| CAP-02 | Independent secure device relay | Scoped revocable pairing; no open website tab dependency; no platform cookies or privileged key |
| CAP-03 | Durable capture | IndexedDB queue, idempotent acknowledgements, visible gaps and storage pressure |
| PROFILE-01 | Account identity | Name/avatar/Orbit ID and LC/CF/GH handles with recognizable icons, per-account values |
| PROFILE-02 | Real provider statistics | Lifetime totals separate from observed history; missing is unknown, not zero |
| PROFILE-03 | Contests | Persist LC/CF available participation/rating history and platform filtering |
| PROFILE-04 | Defined metrics | Unique solves != accepted submissions; no accepted-only feed used as overall accuracy |
| SEARCH-01 | Authorized universal search | Problems/tasks/notes/companies/repos/contests/findings/messages; exact context opens |
| ORBY-01 | Unified contextual companion | Find/Ask/Do routing and override, task/context chips, text/editable speech input |
| ORBY-02 | Original character | Model/rig source, idle/attention/listening/thinking/help/uncertain/success/offline states; interrupted/reduced motion and low-power fallback |
| REVIEW-01 | Evidence-backed actionable findings | Category, evidence IDs/lines, confidence/limits, executable action and status |
| REVIEW-02 | Corrections recompute | Disputed findings invalidate dependent interpretations; repeated pattern requires sufficient episodes |
| DEV-01 | First-class development | Selected repos, milestones, changed files/commits, blockers, next build action and outcome criteria |
| SYNC-01 | Automatic providers | Initial coverage-aware import, cursors, independent provider retries, webhooks/reconciliation |
| SHEET-01 | Preserve both existing Sheets | Re-read cells, external-edit conflicts, formulas/format/validation preserved, date preview and pending mirror |
| CAL-01 | Read-only calendar | Real authenticated verification or explicit incomplete state |
| AI-01 | Hosted analysis with quotas | Structured validated evidence, deterministic metrics independent, interactive priority and visible queued analysis |
| DATA-01 | Actual owned Postgres runtime | Verified Supabase sessions/RLS, two-account tests, pagination/aggregates and object storage |
| DATA-02 | Transactional durable jobs | Progress+outbox atomic, leases/backoff/idempotency, no competing source writers |
| DATA-03 | Migration/restore | Verified owner mapping, counts/checksums/objects, source archive and rollback including new writes |
| PWA-01 | Installed application | Cached shell, pending/stale state, safe updates, real notifications and unobstructed controls |

## Implementation architecture

One modular application: Identity, Planning, Learning, Integrations, Coaching, Search, Notifications. Thin validated resource routes delegate to these modules. API groups: tasks/plans, problems, capture, profile/contests, projects, search, coaching, findings and integrations. Records carry stable IDs, ownership, provenance, timestamps and versions. Stale writes conflict; retries use idempotency. Realtime targets affected resources rather than replacing the whole workspace.

Supabase keeps relational tasks/blocks/proposals, problems/assessments/companies, episodes/submissions, notes/coaching/findings/actions, provider profiles/contests/repos, sync cursors/devices/outbox and daily aggregates. Code/replay objects are private, signed and separately retained. Minute-cadence Cron dispatches leased jobs; provider access obeys its rate limits. Client keys never bypass RLS. No authorization based on editable user_metadata. New accounts start with their own data; no hardcoded Shashwat handles.

Migrate behind a deliberate cutover: export D1/R2; verify ownership in both account systems; import preserving provenance; compare hashes/counts; reconcile pending events; switch one write authority; rehearse restoration and rollback including subsequent writes. Do not wipe existing data or claim migration before routes actually use it.

## Design rationale

Use neutral porcelain/graphite, softened violet for attention and semantic green/amber/red. Single readable system humanist type family; tabular numerals only for measurements. The desktop shell aligns navigation, command bar and working canvas; day agenda is the primary structural element. Material depth belongs to active context, not every card. Major content is left-aligned. Original Orby is the memorable element; the surrounding interface is quiet. Desktop details use a contextual inspector, phone details use a full-height surface. Motion explains selection, expansion, completion and relationships; reduced motion uses settled states.

## Delivery gates

0. Approved PRD and requirement matrix.
1. Baseline and feasibility: existing tests/traces, integration probes, capture investigation and migration inventory.
2. Working design prototype: Dashboard, problem journal, identity, unified command surface, original Orby; user reviews actual interactions at desktop/tablet/phone widths.
3. Supabase identity and one complete submission -> journal -> progress -> queued analysis -> sheet journey with real evidence.
4. Reliable integrations, contests/backfill, GitHub, calendar, capture pairing and retry/reconciliation.
5. Complete planning/recovery, companies, development, actionable review and coaching.
6. Real cross-device private pilot: installed apps, push, performance, accessibility, retention and restore.
7. Approved private deployment with installation/update instructions and rollback.

Commit meaningful milestones. Store validation results and outstanding limitations. A component, fixture or passing build alone is not completion. User performs real problem submissions during capture verification; do not submit artificial attempts to the user's coding accounts.

## Current baseline

10Oct: existing 40 isolated tests pass. Existing app still uses D1/R2 and Sites identity; evidence tables exist in Supabase but no user migration has happened. Arc/Chrome real capture, provider source coverage, hosted coaching quality, device push, iCloud and installed-device behavior remain unverified. This approval does not approve the old design or make those capabilities complete.

## Prototype checkpoint and next work

Implemented for review: the approved-block daily agenda and unallocated-task list; separate task browser; focused task inspector with automatic linked records and optional notes; shared command composer, editable intent and voice capability fallback; original procedural 3D Orby and matching fallback; profile identity/platform marks and provider lifetime count; custom personal difficulty with optimistic conflict checks; a company area that honestly reports missing imports; removal of native prompt/confirm flows. This is partial fulfillment, not acceptance of every row above.

Prepared backend: typed Supabase SSR clients and a verified-owner evidence repository with bounded cursor reads and versioned note RPC. Current runtime remains D1/R2/Sites. No identity mapping or data migration was performed during the prototype.

Next ordered implementation tasks after visual review:

1. Independent authentication: callback redirect allowlist, response cookie/cache propagation, verified owner lookup, private-account onboarding, sign-out/device revocation and empty new-account seed. Test expired sessions, refresh failures and two-user isolation.
2. Complete owned relational planning/coaching/provider schemas and repository contracts. Implement paginated resource reads and aggregates; keep the old archive export unchanged until the migration importer validates counts and hashes. Check that notes, difficulty and completion remain protected under simultaneous device edits.
3. Migrate one verified personal owner in a dry run, including objects and provenance. Reconcile queued captures in a read-only handover and test rollback with records created after cutover. No destructive source deletion.
4. Build scoped extension pairing and independent capture relay with local durable queue, retry/idempotency, replay permission and health. The shared companion/UI shipped in the focused 10 October pass. Verify real Arc/Chrome page transitions, keyboard submissions, pending verdict updates, source fidelity and reconnects using the user's normal attempts. Existing artificial/manual fixture records cannot establish capture correctness.
5. Backfill provider histories with explicit cursors/coverage. Add persisted LeetCode/Codeforces contests, reliable rating history, platform-filtered metrics, unknown values and coverage windows. Add selected-repository GitHub webhook/reconciliation. Do not derive overall accuracy from accepted-only data.
6. Implement company importer/provenance and shared directory/filtering after verifying the chosen public dataset's reuse terms. Preserve platform identity and association date/window. Do not infer company associations from model output.
7. Implement categorized structured code/coaching findings with actual evidence ranges, correction invalidation, revision/strategy uncertainty and executable next actions. Add a representative C++ quality evaluation. Deterministic metrics/diffs/tracking survive quota exhaustion.
8. Finish automatic task reconciliation and sheet mirroring, including mapped personal difficulty, protected formulas/format and external-edit conflicts. Verify one complete real solve -> capture -> journal -> task recognition -> analysis -> sheet readback path. A saved note/label alone is not proof of this journey.
9. Complete development milestones, actionable Review, approved recovery and contextual Orby workflows. Resolve overlay navigation with unsaved drafts, section state/scroll restoration and editor history paging.
10. Complete real read-only calendar and iOS Home Screen notifications; verify availability and delivery. Measure performance on recorded device/network conditions, tune graphics/loading and check keyboard, touch, reduced motion and interrupted transitions. Run retention/export/restore and deployment rollback before publishing a private pilot.
