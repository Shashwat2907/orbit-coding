# Self-hosted private files — 28 October 2026

The user clarified that “make haste with deployment” means finish the remaining
implementation first, then deploy. Publishing and infrastructure provisioning are
on hold. Vercel account/project inspection succeeded; the attempted project creation
was rejected for an unsupported build-machine setting. A subsequent project search
confirmed no Orbit project. No source, credentials or user records were uploaded.
No deployment succeeded and no paid service was enabled.

## Architecture clarification

Orbit already has its own Node/Next backend: ingestion, attempts, journals,
editorial jobs, coaching, revision planning and owned APIs are our application
logic. Supabase currently provides authentication, the hosted PostgreSQL instance
and private file storage. Moving away from Supabase means replacing those
infrastructure dependencies while retaining the application logic. We do not need
to write a database engine or password/security primitives ourselves.

## First implementation checkpoint

`FilesystemPrivateObjects` implements the existing private-object contract using a
persistent Unix disk. The existing PostgreSQL services, replay, archive and worker
paths select this implementation only when explicitly configured. No new BaaS,
SDK or external service is introduced. The active `.env.local` and existing
records, object keys, credentials, pairing and owner IDs are unchanged.

- `ORBIT_OBJECT_STORAGE=filesystem` requires an absolute `ORBIT_OBJECT_DIRECTORY`.
  The default remains the existing Supabase adapter. Unknown values fail closed;
  there is no silent fallback, automatic migration or provider mixing.
- The dedicated root must be outside application `public/`, owned by the server
  OS user and mode 0700. Parent symlinks, object-directory symlinks and leaf-file
  symlinks are rejected. Leaf files must be private mode 0600. The storage mount
  must also be excluded from any independently configured static web server.
- Existing verified-owner paths, allowed namespaces, 5 MB limits and text/JSON
  types remain. Files stay behind the current owned backend API.
- A temporary private file is written and synchronized before exclusive atomic
  publication. Matching retries succeed; conflicting contents cannot overwrite a
  snapshot. Concurrent writers never expose partially written final objects.
- Replay cleanup validates the entire batch and all file paths first, rejects
  submitted-code deletion and synchronizes deleted directory entries. Missing
  replay files are idempotent retries.
- The disk must persist and be shared by web and worker processes. Serverless
  temporary files and free ephemeral web-host disks are not valid deployments.
  This adapter assumes one trusted OS owner; it is not isolation against a
  privileged local process that can replace the service's own files/directories.

## Verification

The full automated suite passes 513 tests. Twelve focused private-object checks
pass after the final deletion-durability change. Real disposable filesystem tests
cover restart persistence, permissions, traversal/owner denial, symlink denial,
concurrent writes, immutable collision safety, complete-batch cleanup, size/type
limits and explicit backend selection. Existing PostgreSQL/replay/storage suites
pass. Focused lint, production app build, worker build/process harness and
TypeScript are checked in `work/self-hosted-storage/`.

These are local fixtures, not an accepted production disk, hosted multi-process
load benchmark or completed migration. The active Supabase Storage HTTP 402 has
not been bypassed or repaired by adding another adapter.

## Remaining before removing Supabase

1. Recover/export current database records and actual private object bytes; compare
   with the existing recovery archives and list missing/new objects explicitly.
   A metadata export cannot substitute for unretrieved code/replay bytes.
2. Copy objects under their existing owner/key identities, verify byte hashes and
   rehearsal restore, then switch explicitly after acceptance. Keep the source
   intact for rollback and preserve newer writes through a controlled cutover.
3. Prepare standalone PostgreSQL schema/roles. Replace the current foreign-key
   dependency on Supabase's `auth.users` through an explicit identity mapping.
4. Replace Supabase Auth/session callbacks and worker user discovery with a
   self-hosted authentication library, preserving account ownership and secrets;
   verify login, logout, public signup, device grants and account isolation.
5. Address excessive workspace reads/request traffic, incomplete jobs and sustained
   worker reliability. Verify complete capture → journal → editorial/revision flows.
6. Choose persistent hosting only when the implementation is ready. No deployment
   should be described as complete while the current storage/auth dependencies
   remain unverified.
