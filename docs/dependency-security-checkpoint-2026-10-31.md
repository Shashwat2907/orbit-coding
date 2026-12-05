# Dependency security checkpoint — 31 October 2026

Scope: finish the production dependency repair while hosting/account selection
is paused. No infrastructure was provisioned, no provider was contacted with
learning data, no server was left running and no original learning/cloud record was changed.
The attached skills directory was read only; STE informed status reporting.

## Changes

- Pinned runtime validation to `zod@4.6.7`, which contains the collection resource
  consumption fix. Updated 17 single-argument record schemas to explicit string
  key/value schemas, including backup code maps, saved lesson progress, review
  feedback, provider data and retained connector tooling.
- Preserved Zod 3's structural GUID acceptance through Zod 4's `guid()` validator
  at 37 existing schema sites. This prevents a stricter RFC-version/variant rule
  from unexpectedly rejecting previously valid capture/archive identifiers.
  Authentication's separate verified-owner UUID/allowlist policy is unchanged;
  a readable capture identifier is not a login or ownership grant.
- Updated direct `esbuild` to `0.28.1`, resolved `source-map-js` to patched
  `1.2.2`, and pinned the compatible patched browser-mapping package to `2.11.0`.
  The selected releases' publication dates were checked against registry metadata.
- Overrode only the deprecated `@esbuild-kit/core-utils` dependency's esbuild to
  patched `0.25.12`. The actual schema generator successfully loaded the current
  TypeScript schema and generated its 19 tables into a disposable work directory.
  No generated migration was applied or copied into the active migration tree.
- Excluded ignored `work`, `outputs` and `local-data` from project type checking.
  Old release rehearsals were being compiled as if they were active source,
  causing duplicate-library/type errors during the major validator migration.
  Active application and test source remain checked; no feature was removed.
- Made the private-storage test assert missing configuration fields instead of a
  validator-specific English error phrase. Added capture compatibility/security
  regression cases for legacy GUIDs, malformed input, payload bounds, strict
  fields and active/engaged timing constraints.

No npm audit suppression, broad install-script approval, forced framework update,
dependency removal, provider fallback or authentication bypass was introduced.
Existing package-script approval policy remains in effect.

## Verification

All **558 tests pass**, with no skipped tests. Production Next build, standalone
worker build, TypeScript, focused lint and `git diff --check` pass. Public signup
remains disabled in actual configuration; its existing implementation was checked
only with isolated synthetic accounts and queued synthetic email.

The rebuilt Next server passes private form login, verified SQL sessions,
wrong-password rejection, route guards, sign-out/revocation and own-directory
worker discovery. Its separate retained public-auth fixture passes signup,
verification, password reset, expired-token rejection and standalone mail retry.
These checks block external requests and use disposable SQL; no actual signup,
email delivery or owner's password was involved.

A network-disabled recovery rehearsal using the 17 October archive restored
2,827 records, 1,307 replay events and 1,371 private objects. Owner identity and
original credential encryption were preserved, file hashes verified, and data
plus a synthetic auth session survived a database restart. This proves archived
data compatibility with the upgrade, not complete recovery of newer data or a
real owner's identity. PGlite remains a disposable test/rehearsal tool, not the
proposed online database.

## Audit scope and remaining findings

The saved pre-change lockfile was re-audited using the same current advisory
service. `npm audit --omit=dev` changed from **7 findings** (2 high, 5 moderate)
to **0**. This means no known production dependency findings in this audit; it
does not certify the whole application's security or override installation flags.

The complete dependency tree still reports **35 findings: 13 high, 20 moderate,
2 low, 0 critical**. These are excluded by the production audit. Direct affected
development packages include ESLint/config, Vite, Vinext, Wrangler, the Cloudflare
Vite plugin and the direct React server-dom build dependency. Their transitive
dependencies need a separate compatible update, or stronger isolation of the
retained legacy build toolchain. Do not start/expose that toolchain or call the
full development tree security-clean. No legacy writer was reactivated.

Remaining release gates include that tooling work, own database provisioning,
current-data reconciliation, hosted restore/restart checks and actual device
acceptance. Hosting selection is paused at the owner's request; no Oracle/Azure
signup, paid resource, deployment or credential upload happened in this pass.

Evidence is private in `work/personal-release-2026-10-31/`, including production
before/after and full-tree audit JSON, registry timestamps, tests/build logs,
schema-generation output and the recovery receipt. The original package manifest
and lockfile are saved there for targeted rollback without resetting other work.

Primary references:

- [Zod collection advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)
- [Zod 4 migration guide](https://zod.dev/v4/changelog)
- [Source-map parser advisory](https://github.com/advisories/GHSA-68fv-2mgg-jv7q)
- [Esbuild development-server advisory](https://github.com/advisories/GHSA-67mh-4wv8-2f99)
