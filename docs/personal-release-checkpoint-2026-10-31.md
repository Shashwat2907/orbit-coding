# Personal-use repair — 31 October 2026

**Superseded direction:** the owner explicitly declined the proposed auth
migration below and requested an end to BaaS. It was not applied. The SQL was
removed from the active migration directory; the old web server is stopped and
managed-service settings retired from active configuration with a private
backup. See [the current own-auth checkpoint](owned-auth-checkpoint-2026-10-31.md).
The following records earlier observations; descriptions of a running legacy
web server or an approval-pending migration are historical, not current status.

Scope: one owner using Tracker, capture, journal/replay, editable editorials,
chat and revision across devices. Public signup, marketing redesign, new
integrations, interviewer mode and scaling are deferred. Existing feature code
is retained. No new BaaS, paid service, hosting account or deployment was created.

## Applied and verified

- The existing database is healthy, about 33 MB. Storage catalog metadata reports
  about 1.5 MB of file bytes. There is no measured need for a SQLite rewrite.
- A small private PostgreSQL object table now stores source/replay bytes alongside
  existing records. New captures no longer require the separate Storage HTTP API
  or persistent disk on the web host. Owner-scoped forced RLS, restricted grants,
  immutable writes, SHA-256 checks and replay-only cleanup remain enforced.
- The additive table migration is applied. The active local object backend is
  explicitly `postgres`; authentication is still `supabase`. The original private
  bucket, source account, owner UUID and encryption key are preserved.
- 1,308 archived files were copied after matching current SHA-256 references or
  a content-addressed code filename, with read-back verification. The operation
  verified that the source workspace stayed unchanged. 63 older candidates had
  no established current hash and were not substituted; 1,783 references lacked
  local archived bytes. This is not a complete current recovery archive.
- Once the repaired local server started, genuine queued capture writes resumed.
  A later restricted aggregate read showed 178 attempts (previously 133) and 47
  attempts with readable database source. These changing counts are observations,
  not a claim that every historical source/replay was recovered or that every
  installed-device workflow has passed.
- Journal comparison failure no longer blocks the whole journal: metadata,
  notes and saved editorials remain available. Missing previous bytes do not
  produce a fictitious diff against an empty file. Missing source is explicit.
- `next` and `eslint-config-next` are patched to eligible version 16.4.3. The
  dependency audit now has zero critical entries, with two high/five moderate
  entries still requiring triage. Do not call the full release security-clean.
- A real restricted-database temporary-file round trip passed, including two
  simultaneous identical uploads, immutable conflict rejection, foreign-owner
  read denial, cleanup and unchanged learning revision. No synthetic solve/chat
  was created by that check.
- `npm run start:daily` groups the web process and one bounded owner worker;
  `check:daily` validates its explicit private configuration. Worker start/real
  completion was observed, followed by one replay-retention serialization failure.
  A targeted bounded SQL retry for that failure is implemented/tested; it does
  not repeat external provider calls. This is not sustained uptime acceptance.

The original `.env.local` is privately backed up under ignored `work/` before
the storage configuration change. It now uses the database object adapter and
two learning connections per process. Public signup, email and OAuth flags are
closed. No keys/passwords were printed. The attached skills folder was read only.

## Current actual blocker and paused operations

The owner confirmed Supabase egress is exhausted. A fresh read-only login-health
request returned HTTP 402, as does Storage. This is not evidence of a wrong
password. The old sign-in route incorrectly labelled provider failures as
invalid credentials. Error classification and the visible usage-limit message
are fixed; only actual credential/verification rejections retain that label.

The automatic worker was stopped and `ORBIT_WORKER_ENABLED=0` set to avoid
automatic background traffic while egress is exhausted. The web-only local app
is running to show the corrected sign-in state and retain the paired capture
endpoint. New owner-originated queued captures can still arrive. Direct database
traffic can still consume the provider's egress; this change is not a quota reset
or complete Supabase exit. No new API signup/paid quota was enabled.

## Prepared login repair — approval required, NOT applied

The reviewed migration is
`supabase/migrations/20261031044203_personal_password_login.sql`.

It would:

1. Require exactly one existing verified workspace owner with a supported bcrypt
   credential. Do not match/assign ownership by email or create a new learner.
2. Install the already tested private Better Auth directory/session schema and
   separate restricted authentication database role.
3. Copy that owner's UUID, verified email and existing password hash entirely
   inside SQL. The original provider account/password is not changed. The new
   verifier accepts that legacy bcrypt credential; new passwords retain scrypt.
4. Change the workspace foreign key to the copied private directory entry.
   Existing learning rows, file keys, revisions and the encryption key stay intact.
5. Provision a random internal DB-role password in a temporary, ungranted private
   delivery table. Consume it privately, save/verify a mode-0600 local configuration
   candidate, then drop the delivery table. It is not the owner's password and
   must not be printed or placed in source control.
6. After the private connection check, explicitly activate the new login and
   test the owner's real sign-in. The worker remains paused until that succeeds.

This removes the blocked Supabase Auth HTTP API from login; PostgreSQL is still
hosted at Supabase until a real infrastructure move. It does not erase provider
egress use, recover missing files or provide a public HTTPS host by itself.

Automatic approval review rejected the live migration because the broad repair
request did not specifically authorize creating a login role, copying password
hashes and changing the workspace identity reference. A subsequent read confirmed
that neither `orbit_auth` nor `orbit_auth_app` was created. No workaround or
indirect execution was attempted. The source migration and operator rollback
SQL are prepared, but real login still awaits explicit approval/provider recovery.

## Verification

- Full automated suite: **551 passed** on the final repair source.
- Next production build, standalone worker build, TypeScript and focused lint pass.
- Legacy bcrypt and native scrypt password verification pass, with malformed and
  excessive-cost hashes rejected. A genuine Better Auth/SQL fixture proves the
  migrated credential signs in with the same UUID and rejects a wrong password.
- The migration fixture proves the owner/hash/learning revision are preserved,
  the original account remains unchanged and neither app role can read the
  temporary provisioning secret.
- Existing production-process Auth and worker interruption/restart checks pass
  with isolated transports. They are not actual owner sign-in or hosted proof.
- The real local sign-in page visibly shows the corrected provider-limit message.
  Private journal UI/desktop/tablet/phone acceptance is still blocked by actual
  sign-in; endpoint tests exercise missing-current/previous-source behavior on
  both retained database implementations. No new visual design was introduced.

Evidence is private under `work/personal-release-2026-10-31/`. Latest inventory
numbers can change as queued captures arrive. Backups on the old bucket are
preserved for recovery and are not automatically purged by active-database replay
deletion; do not claim legacy storage has been completely erased or migrated.

## Skills and next gate

Read-only STE, Supabase security/PostgreSQL least-privilege guidance and Better
Auth's installed options/official documentation were used. Better-ui principle:
fix the broken journal interaction before cosmetic work; reuse the existing
empty/error surfaces and motion. No actionable new UI-polish findings in that
scoped code review. Physical/responsive private-journal coverage: Not verified;
no whole-app design approval is implied.

Next required gate: explicit approval of the concrete login migration (or restored
provider access), then real owner sign-in, journal/capture/replay/notes verification,
current backup and an eligible hosted two-device acceptance. Hosting, remaining
security findings and missing history are still open. No deployment now.
