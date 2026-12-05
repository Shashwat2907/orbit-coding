# Orbit shipping audit — 14 October 2026

**Hosting decision update:** The user rejected Sites as the release host. Target
Render/ordinary Node with Supabase and an independent worker. See
[independent hosting checkpoint](independent-hosting-checkpoint.md) for the new
native build/authentication foundation and the still-pending data migration.
Historical Sites status below is an audit observation, not a deployment plan.

The product has a working personal implementation, but it is not release-complete.
“Implemented locally” is different from “verified on the user's device” and from
“deployed.” This audit supersedes older broad capability statements. No deployment,
authentication cutover, background schedule change or learning-data mutation was
performed for this audit.

## Confirmed current state

- The user confirms automatic voice turns now work in installed Arc. The speaking
  animation and delay remain refinement requests; response correctness is not
  established by successful voice transport.
- Sites reports production version 4, last updated 9 October. Access permits one
  account and zero external visitors. The current local product is newer.
- The hourly **Keep Orbit in sync** schedule is disabled. **Orbit evening check-in**
  is enabled, but this does not establish delivery or current analysis processing.
  These are hosting-linked automations, not the independent application worker
  requested for the finished product.
- Supabase project Orbit is ACTIVE_HEALTHY in Mumbai, running Postgres 17. Its ten
  prepared public evidence tables have row security enabled and zero rows. Orbit's
  application routes still read/write D1/R2, not Supabase.
- Profile currently displays real imported/provider observations: identity,
  platform handles, 233 combined solves, 527 yearly submissions, platform filters,
  a heatmap and recent verdicts. These figures are a point-in-time UI observation,
  not a complete synchronized history guarantee.
- Two LeetCode contest entries are explicitly unverified: rank/result unavailable.
  Codeforces coverage is latest 100 submissions, with zero source snapshots in the
  provider response. LeetCode and Codeforces both report partial coverage.
- GitHub has zero selected learning repositories. Google Sheets and iCloud Calendar
  are disconnected. The UI exposes pending sheet writes and two failed editorial
  analysis jobs: a reference stub and an unresolved dry-run correction.

## Feature status

| Feature | Current implementation/evidence | Remaining acceptance or implementation |
| --- | --- | --- |
| Dashboard | Exact approved blocks, free windows, unallocated tasks, session controls, recent work, recall/recovery entry points | Initial combined schedule remains pending approval; source calendar is not live; real solve-to-task-to-sheet journey still needs verification |
| Roadmap | Prerequisites, capacity, protected completion, continuation/buffer recovery, approval/undo | Confirm actual imported constraints and recovery on current data; sync changes to both original Sheets only after authorized setup/readback |
| Automatic completion | A matching new accepted attempt satisfies the current solve requirement; old acceptance cannot complete a new revision | Independent understanding/mastery is separately assessed; commits cannot prove all development criteria automatically |
| Tracker | Platform/personal difficulty/company/status/order filters; recent attempts and journal links | Full provider-history/backfill coverage and saved filter/navigation device checks; global acceptance/accuracy needs a complete attempted-submission denominator |
| Problem journal | Attempt selection, exact code, diffs, notes, editable editorial, conversation and replay tabs | Generic editorial correctness remains unproven; attempt-specific timings require actual capture |
| Timing | Scoped foreground activity and estimated problem-work intervals, bounded idle grace, acceptance cutoff and overlap deduplication | Genuine lower-bound measurements, not total mental solving time; multi-tab/offline/reading and revision boundaries need further installed tests |
| Replay | Before-submission capture selection, source states/deltas, scrub/play and 90-day expiry logic | Verify newly installed replay capture, interrupted checkpoints and retention on deployed storage; historical source timestamps cannot reconstruct missing editor video |
| Company tags | Imported community catalog, dated provenance, chips/filtering and identity-safe links | Current snapshot is 12 July 2026; refresh ingestion/monitoring is not autonomous, and associations do not prove current interview frequency |
| Profile | Name/ID/handles/icons, platform totals, contests, combined/separate activity and recent work | Missing contest results/rating, full historical coverage and interviewer-ready independent skill evidence; public sharing remains outside private release |
| Orby text/chats | Saved conversations, retained context, intent inference, Markdown/math/code, editable titles and failure states | Representative hint/debugging/complexity correctness evaluation; correction propagation to dependent insights |
| Orby voice | User confirms recorded automatic turns/spoken replies in Arc; shared playback, amplitude cues and interruption controls | Refined v0.8.10 motion/device feel, measured latency and provider quality; genuine chunked/live voice still pending |
| Review | Evidence IDs, categorized attempt changes, concrete next actions and correction annotations | Cross-problem pattern quality, correction-triggered recomputation, action completion/status and evaluation against real examples |
| Extension | Direct paired backend, queued capture/acknowledgement, submission source/context, editor tracking, on-page companion; user observed LeetCode capture | Screenshot/vision reasoning is not implemented; current pointing uses captured code/cursor and measured editor lines. Codeforces source capture, keyboard/SPA variants, multiple tabs, worker restarts, offline storage pressure, token expiry/revocation and deployed-origin pairing |
| Autonomous analysis | Captures enqueue review work; normal sync queues incomplete editorials, processes one due analysis and persists results/retries | Independent deployed worker, quality repair/evaluation and queue visibility; all browsers/Codex closed must still process existing captured jobs |
| Development | Selected-repository commit/files adapter, retained evidence and manual learning linkage | Select repositories, verify real capture; per-account handles, webhook/reconciliation, milestones, useful dev findings and criteria completion |
| Sheets | Targeted mirror jobs, conflict checks, protected formulas/formatting and readback path | Credentials/setup and a real authorized read-write-read verification; current source Sheets remain unchanged |
| Calendar | Read-only CalDAV adapter and availability structures | Connect and verify iCloud; reconcile availability transparently rather than treating browser activity as free-time knowledge |
| PWA/notifications | Shell/service-worker and subscription/delivery code | Real iPhone/iPad installation, permission, scheduled push, safe updates, offline/reconnect and keyboard/safe-area tests |
| Storage/security | Owner-scoped application guards, transactional D1 records, R2 source objects and conflict tests | Supabase runtime migration, verified identity mapping, actual two-account tests, backup/restore and long-history query/load tests |
| UX/performance | Restored graphite/porcelain palette; shared custom controls/character; responsive browser checkpoints | Overall design is not declared accepted; real device frame/input/network/accessibility checks and production chunk tuning remain |

## Technologies: active versus prepared

| Layer | Used now | Future scope and limits |
| --- | --- | --- |
| Website | React 19 and TypeScript; Next.js app/resource routes | Keep the component/domain structure; complete account onboarding, bounded resource updates and real mobile acceptance |
| Runtime/build | Vinext/Vite, Cloudflare Workers and Sites hosting | Separate portable deployment/auth/background execution from the current Sites-only boundary; custom hosting must not trust arbitrary identity headers |
| Database | Cloudflare D1 (SQLite), Drizzle ORM, owned indexed records | Supabase Postgres is the chosen target, but there is no cutover. Migrate verified owners/data and replace full-owner hydration with cursor reads/daily aggregates |
| Object storage | Private R2 objects for submitted source and replay evidence | Long-lived submissions separate from 90-day detailed replay; verified retention, export, restore and signed owned access. Supabase Storage is prepared scope, not active |
| Auth | Sites/ChatGPT identity and scoped signed extension grants | Supabase Auth, validated sessions and owned-row policies for independent users. Remove Shashwat-specific seed/CF/GitHub inputs before onboarding others |
| Background work | Durable jobs, leases/backoff; open-site sync and extension minute alarms | Backend-owned outbox consumers and scheduled sweeps, with no Codex prompt or open browser dependency for analysis of already captured records |
| AI | Configured Gemini text coaching/analysis, transcription and natural speech; separate operation budgets | Provider interface and evaluated fallback strategy. Free hosted quotas are finite; keep deterministic tracking/diffs/timing available when inference stops |
| Voice | MediaRecorder, local energy endpointing, Web Audio playback/levels, device speech fallback | Chunked speech first; optional true realtime audio/interruptions later. Current pipeline waits for full generated WAV, so provider delay remains possible |
| Character/motion | Original Three.js procedural geometry; CSS/WAAPI and Motion where used | Expressive bounded rig, interruption/reduced-motion/visibility gates, mobile performance. Volume animation is not phoneme-accurate lip synchronization |
| Controls/rendering | Base UI/custom controls, Lucide/custom marks, Marked + KaTeX | Keyboard/touch/accessibility, rich code/math consistency; do not confuse installed dependencies with complete product behavior |
| Extension | Chromium Manifest V3; chrome.storage.local queue, background alarms and scoped content scripts | Durable high-volume IndexedDB queue/pressure handling, secure renewal and store distribution. iOS/Safari source capture is not in this release |
| Integrations | LC GraphQL + same-origin capture, CF API/capture, GitHub REST, Sheets and CalDAV adapters, Web Push | Per-user sources, backfill cursors and coverage, webhook verification, real Sheet/calendar/push evidence |

Three years of daily usage is not inherently too much for a relational database.
The current risk is loading an entire owner's history into each operation and
keeping detailed editor events indefinitely. Query bounded records and aggregates,
store large code/replay objects separately, enforce retention and test realistic
loads. No three-year or multi-user capacity guarantee has been measured yet.

## Required automation: no Codex in the runtime loop

The existing queue is real application code. My special repair of one editorial
was a bounded reviewed fallback, not the intended runtime service. Future solves
must not depend on me writing per-problem explanations or manually running sync.

The next server workflow must be:

1. A paired extension posts an actual submission/source/event with a stable ID.
2. One owned transaction persists progress and an analysis/outbox entry. The
   acknowledgement follows durable storage; retries cannot duplicate an attempt.
3. A backend consumer leases the job. It retrieves that owner's current/previous
   source, statement, captured timing and linked coaching; no cross-owner/context
   mixing or inference about uncaptured work.
4. Deterministic diff/timing facts are stored independently. AI proposes an
   evidence-backed classification and Brute/Better/Optimal C++ draft with intuition,
   trace and complexity. Actual source and user edits remain separate/preserved.
5. Validate schema, source relationships, compilability and available test/trace
   evidence. C++ execution must use an isolated constrained runner, not the web
   process. Public sample tests alone do not prove correctness on hidden cases.
6. Invalid output is automatically repaired under a bounded policy. Quota waits
   preserve jobs until eligible. Repeated failures become visible failed/dead-letter
   work, with enough diagnostics to correct the pipeline; no fabricated editorial
   or infinite quota-spending retries. Existing five-attempt limits stay intact
   until a deliberately reviewed policy replaces them.
7. Publish qualified findings and a candidate/reviewed label appropriate to the
   evidence. Update daily/revision aggregates; never award mastery from an accepted
   verdict or commit alone. Corrections requeue dependent interpretations.
8. A reconciliation schedule checks missed provider events and incomplete jobs.
   Calendar/Sheets are independently gated by connection and permission. Realtime
   pushes affected records; polling remains a recovery path.
9. Expose capture, processing, quota wait, completion and failure in the product.
   Test by capturing real work, then closing Orbit, coding tabs and Codex; completed
   backend jobs must appear on the next device without agent intervention.

The extension/browser is still needed to *capture* source editing on a coding page.
Closing every browser cannot capture work that never reached the backend. Already
acknowledged records, queued analysis and authorized provider polling should be
processed independently after deployment. Localhost cannot do that while the Mac
/server is off. Account setup, permissions and occasional expired connections are
user actions; routine analysis and syncing are product responsibilities.

## Ordered release checkpoints

1. Finish/feel-check the current voice expression refinement; record live first-
   audio latency. This turn is v0.8.10, not the streaming voice rewrite.
2. Establish the independent backend foundation: verified Supabase Auth/owner map,
   complete required tables and private object access. Remove personal hardcoding
   and give new accounts empty owned data. Test two accounts and expired sessions.
3. Dry-run D1/R2 migration, counts/hashes/provenance and rollback including writes
   made after cutover. Use exactly one write authority. Preserve the original archive.
4. Ship one autonomous submission → journal → validated analysis/editorial journey
   with backend jobs and no agent scheduler. Verify duplicates, crashes, lost network,
   quotas, retry exhaustion and another device while all application tabs are closed.
5. Finish coverage: LC/CF history/source/contests, company refresh, selected GitHub
   repositories and useful dev evidence. Configure/verify Sheets/calendar when ready.
6. Validate actionable Review/revisions and generated C++ quality against a real
   representative evaluation set. Structurally valid output alone is not acceptance.
7. Complete physical Mac/iPhone/iPad pilot: auth refresh, concurrency, installed PWA,
   offline/reconnect, push, replay expiry, accessibility and measured performance.
8. Prepare current private production artifact, secrets/origins/migrations, monitoring,
   backups, update/install instructions and rollback. Keep QA previews/test records
   out of production. Deploy this version only after those pilot gates; existing
   publication version 4 is not evidence for them. Public signup is a later gate.

Use Astra for the Supabase/authentication, migration and durable-worker checkpoints,
as the user requested for complex backend work. Routine UI/rig refinement can stay
on Sol. This is a sequencing decision, not a claim that changing models guarantees
correct architecture.

## Sources and verification boundary

Current code, dated checkpoint evidence, authenticated Profile UI, native Sites
metadata and native Supabase project/table reads underpin this audit. No secret
keys, private source or chats were sent to a new AI service. Anonymous local API
inspection returned 401; no identity header or cookie was fabricated to bypass it.

Google documents [streamed TTS](https://ai.google.dev/gemini-api/docs/speech-generation#streaming-speech-generation)
and distinguishes it from [Live API voice interaction](https://ai.google.dev/gemini-api/docs/live-api).
Those are future transport options, not capabilities currently shipped by Orbit.
