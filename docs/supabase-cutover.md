# Supabase cutover checkpoint

## Verified foundation

Project `gcduukmpipmgmzfbthfr`: Orbit, Shashwat organization, `ap-south-1`. API: https://gcduukmpipmgmzfbthfr.supabase.co . The connector's cost operation was unavailable; the user created this project themselves. No other project was changed. No service key or password was requested in chat.

Remote migration history matches local files:
- `20261010034314_learning_evidence.sql`
- `20261010034624_evidence_access_and_indexes.sql`

Typed evidence tables use Supabase Auth UUID ownership, composite ownership/problem foreign keys, immutable submission identities, separate original verdict history, code object pointers, replay expiration metadata, editable notes with optimistic versions, categorized findings and an atomic analysis outbox. Authenticated clients have read-only table grants plus the guarded note RPC. Anonymous roles cannot access application tables. `db/supabase.types.ts` is generated from the real project.

Live rollback-only verification: a second user sees no first-user submissions or jobs; direct evidence edits fail; one source submission enqueues one analysis job; an obsolete note version fails. All fixtures were rolled back. Security advisor clear; foreign-key indexes added. Unused-index notices remain because real workloads have not run. They are not a scaling benchmark. Supabase's existing RLS auto-enable event trigger remains installed, with unnecessary client execution revoked.

## Cutover sequence

1. Implement Supabase Auth with verified sessions, secure cookies and redirect allowlists. A Sites user ID is not a Supabase Auth UUID. Link the existing private workspace only after proving both identities; never link by editable user metadata or by an unverified matching email. New users start with their own empty accounts and selected roadmap, not Shashwat's data.
2. Add indexed planner tasks/dependencies/blocks, schedule versions/proposals, sessions, coaching, integrations, credentials, notifications and search. Retain module boundaries. Use bounded problem/profile reads; eliminate hydration of all three years of history from interactive operations.
3. Implement the Postgres repository and transactional resource mutations. Server ingestion verifies the owner; signed-in clients cannot manufacture external accepted evidence. RLS remains defense in depth. Keep privileged keys server-only. Background jobs need explicit authenticated service access and ownership scope.
4. Import an exported learning archive with a verified owner mapping. Copy code/object pointers under the mapped owner; preserve provenance and unknown fields. Compare counts and hashes; retain the D1/R2 archive. Test read/write, retries, simultaneous device edits, approved recovery and restoration before enabling cutover.
5. Switch one backend authority at a time, with a read-only source window and validated queued-event handover. Avoid two independent writers. Test a rollback including records created after the switch; don't delete the old source as part of the first migration.
6. Verify real extension solves → code analysis → journal/review → preserved sheet cells. Verify unattended collection, retention, calendar and notification delivery. Publish a reviewed private build only afterward.

## Current runtime

Frontend: TypeScript, React 19, Vinext/Vite, accessible Base UI primitives, Tailwind and authored CSS, Motion, PWA shell. Current server: resource routes and separate planning/learning/coaching/integration modules on Cloudflare Workers; indexed D1 records and R2 code/replay objects, Sites private authentication. Supabase Postgres exists and is verified, but those routes have not switched to it. The website must not show a fake connected database state.

Deterministic counts, replay, diffs and scheduling work without AI. Semantic code/pattern interpretation still needs validated model output and an actual configured provider/worker. Local Ollama remains an evaluation option, not verified free unattended hosting. Orby's redesigned character and interaction remain a separate unfinished product requirement.

## Prepared repository (10 October recovery prototype)

`lib/supabase/clients.ts` provides typed SSR/browser clients with the current cookie contract. The response owner must propagate both refreshed cookies and cache headers. `authenticatedEvidence` obtains the owner through `auth.getUser()`, scopes reads explicitly and through RLS, caps pages at 50 and uses timestamp/ID cursors. Notes go through the version-guarded RPC; client writes cannot fabricate provider evidence. These utilities are not wired into the Sites routes, and therefore do not establish runtime cutover. No privileged credential is included in the client bundle.

Next implementation gate: independent Auth callback/proxy and account setup; complete owned planning schemas; archive owner mapping and dry-run importer; cutover with actual two-account and rollback verification. Do not enable a second writer while D1 remains authoritative.
