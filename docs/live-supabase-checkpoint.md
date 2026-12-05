# Live Supabase setup — 16 October 2026

## Confirmed outcome

The independent server has a verified real sign-in, a restricted Postgres login,
eight private runtime tables, and a private object bucket. Real encrypted
connections and storage access checks passed. **Learning data has not moved.**
The everyday preview remains authoritative on D1/R2; the native worker is off.

The user created their own Auth account and reported **Account verified** at
`http://localhost:5174/setup/verify`. Read-only Auth metadata confirms a real
sign-in and an active session. The setup page verifies identity without loading or
initializing a learning workspace. The pilot allowlist contains that exact UUID;
neither email nor editable profile metadata grants ownership.

## Local sign-in repair

The original failure came from using `localhost:5174` in the browser with
`127.0.0.1:5174` configured as the application origin. The local setup now uses
`http://localhost:5174` consistently. GET requests for sign-in/setup can normalize
between those loopback names on the same port. Credential POSTs still require the
exact configured origin and reject cross-site requests. Production origins are
not aliased. Diagnostics record safe origin/error-code metadata only.

The real account's expiry/refresh/sign-out journey has not been completed on the
device. The isolated HTTP fixture verifies those flows against a fake provider;
it is not evidence of a second real signed-in account.

## Applied database changes

The existing `orbit_private` schema provides authenticated note RPCs. Revoking its
schema access would break those functions. Runtime repositories therefore use a
separate **`orbit_runtime`** schema. Existing evidence tables/functions/grants are
preserved, and a local coexistence test exercises the original note RPC with the
new migrations installed.

Applied migration history, with local filenames aligned to observed remote
versions:

- `20261016172656_independent_runtime.sql`: eight tables, indexes, forced row-level
  security, no browser table/schema access, and a restricted `orbit_app` role.
- `20261016172958_cache_runtime_owner_policies.sql`: cache the transaction owner
  once per statement rather than evaluating it for every row.
- `20261016173333_align_runtime_policy_checks.sql`: put the cached setting call
  directly inside SELECT so Supabase's text-based policy checker recognizes it.
  Ownership checks remain the same for existing rows and new values.

The CLI generated each new local migration before application. Migration history
contains no password or password verifier. Login activation used a separately
generated random password and a SCRAM verifier; the plaintext password stayed in
the ignored, owner-only server environment file. The role has no superuser,
database-creation, role-creation, row-security bypass, or inherited memberships.
Its connection limit is 20; each normal application process defaults to a pool of
5. Deployment must budget the combined web/worker/maintenance connections.

The project uses its observed Session pooler host, supplied by the user through a
private file. The direct database endpoint is IPv6-only on the tested network.
The user downloaded the root certificate from Supabase; verified TLS succeeds
with that certificate. No certificate or hostname checks were disabled.

## Real storage acceptance

`scripts/verify-live-storage.mjs --probe-empty-target` requires exactly one
allowlisted account, a disabled worker and an empty target for that owner. It
uses the restricted pool, not an administrator connection. The database fixture
rolls back; one synthetic replay file is created and removed through the actual
private-object adapter. It never invokes a learning provider or AI model.

Verified against the real project:

- Catalog permissions for all eight tables, forced row security and restricted
  schema access; existing authenticated notes access remains available.
- Two concurrent connections: uncommitted workspace rows remain invisible to the
  other connection, transaction locks exclude each other and release on rollback.
- A different owner context sees no test row; foreign-owner insert and owner
  reassignment fail with the database's permission-denied code.
- Transaction-local ownership resets after rollback.
- Private upload/download hash checks, identical immutable retry, rejection of
  conflicting content, owner-prefix checks and anonymous download denial.
- The synthetic replay file was removed. A subsequent catalog query confirms
  zero runtime workspaces/records/replay events and zero stored bucket objects.

The `orbit-private` bucket is private, limits files to 5,000,000 bytes and accepts
`text/plain` and `application/json`. Its server secret is never browser config.
This proves server-context isolation, not two real users signing in on devices.
Real concurrent optimistic edits, hosted restart/restore and cross-device capture
remain acceptance gates after a controlled migration.

## Validation and diagnostics

- All **325 tests** pass, including Auth origin guards and schema coexistence.
- TypeScript, focused lint and diff whitespace checks pass.
- Native Next, legacy Vinext and worker production builds pass.
- Isolated native HTTP Auth checks pass, including refresh, sign-out, forged
  identity denial and rejection of a second fixture account.
- Built worker restart/recovery checks pass with local fixture transports.
- The actual revision-4204 private archive was rehearsed again against the new
  schema: 2,793 records, 966 replay events and 1,021 referenced objects match;
  identical retry succeeds. This is still a local rehearsal, not cloud import.

Private evidence is under ignored `work/`: `live-storage-readiness.log`,
`live-storage-acceptance.log`, `live-setup-final-regression.log`,
`live-setup-auth-http.log`, `live-setup-worker-process.log` and
`migration-rehearsal-runtime-2026-10-16.json`. Server configuration, the temporary
setup input and downloaded certificate also remain ignored. Do not copy server
secrets into a public build, Git, screenshots or chat.

Supabase's final performance check has no warnings; [unused-index notices](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index) are
informational for these empty tables. Do not remove useful indexes merely because
the target has not received traffic. The remaining security notice is
[leaked password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection),
which is disabled. Supabase documents this as Pro-plan-and-above functionality;
no paid-plan or account policy change was made.

## Next: controlled migration and independent operation

1. Confirm the legacy source owner → verified Auth UUID mapping and per-owner
   Sheets origins/mapping; keep original credential encryption material.
2. Pause every legacy writer, including queued extension delivery and scheduled
   work. Take a fresh stable complete archive; revision 4204 is historical.
3. Verify the target is still empty, import under that explicit mapping, and
   reconcile every record field, version, timestamp and referenced object hash.
4. Test restored new work and recovery on the real backend. Then enable a single
   write authority and re-pair the extension to the independent origin.
5. Verify capture, replay/timing, notes/editorials, Auth refresh/sign-out and an
   independently running worker, with browser/Codex closed. Deployment and cost
   decisions for an always-on worker are still separate gates.

Do not restart the independent application with the completed private storage
configuration and browse its workspace before the import is ready: a normal new
account visit can initialize an empty workspace. The current running setup process
was started before database/storage secrets were populated. The verification page
does not initialize storage. No public registration, Render service, cutover or
learning inference was enabled during this checkpoint.

The Supabase, Postgres best-practice and STE skills were used without editing any
skill files. Current official sources: [connection methods and certificates](https://supabase.com/docs/guides/database/connecting-to-postgres),
[database roles](https://supabase.com/docs/guides/database/postgres/roles),
[cached ownership lookups](https://supabase.com/docs/guides/database/postgres/row-level-security#call-functions-with-select).
