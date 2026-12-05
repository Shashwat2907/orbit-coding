# Private account recovery — 3 November 2026

## Implemented and exercised

The operator can now export the existing private owner's identity and password
hash into an encrypted recovery file. The export uses the separate restricted
auth role and a read-only repeatable-read transaction. It does not change the
live user, password or sessions, and no password is requested or printed.

The recovery envelope uses AES-256-GCM, a random salt/nonce, an HKDF-SHA-256 key
derived for this purpose from the original `CREDENTIAL_KEY`, and authenticated
binding to the expected owner UUID. The raw key is not in the file. Wrong keys,
wrong identities, malformed/modified ciphertext and oversized inputs fail closed.
No new dependency, hosting service, database schema or authentication provider
was introduced.

Only a verified owner with one supported password account is exported. OAuth
tokens/extra accounts and unknown identity/account columns fail closed rather
than silently losing login capabilities. Website sessions, reset/verification
tokens, rate limits and mail jobs are excluded. The learning role still cannot
read auth tables; the owner backup is not a website route or startup action.

The restore helper only inserts into an empty auth target, locks the user table
and performs both inserts in one transaction. Existing users/accounts, sessions,
pending verifications or mail jobs cause refusal. It preserves the UUID, email,
verification state, password hash and account timestamps. It does not replace
or reset an existing account and has no live-restore CLI.

## Evidence

- The real account export succeeded: 1,221 encrypted bytes, decrypt/readback
  verified, zero active sessions/reset tokens/server keys exported. No plaintext
  identity JSON or password hash was written by the export command.
- The encrypted account copy was restored together with the current learning
  recovery bundle into a new local PGlite database. External HTTP was disabled.
- After closing/reopening that database, the real identity/password-hash fields
  matched, 3,313 learning records and 2,432 available files verified, and the
  original credential key decrypted the saved provider credentials successfully.
- Website sessions and reset tokens were absent in that restored target. No
  real owner password was entered or tried; an actual owner sign-in against the
  restored test account is not claimed.
- Automated fixture tests separately verify that the original test password
  signs in after restore/restart, an incorrect password fails, and a source
  session cookie cannot be reused. Interrupted inserts roll back; occupied
  targets and incompatible sources are refused.
- The bundle reader verifies file permissions, hashes, owner/object mappings,
  explicit missing references and safe paths before restoring available bytes.

Private material and receipts remain under `work/account-recovery-2026-11-03/`
and `work/recovery-check-2026-11-03/`. These directories are owner-only and
excluded from Git, public serving and release uploads. The disposable rehearsal
database contains real private records and a password hash; treat it as private
recovery material too. The live account and workspace were not restored or moved.

All **646 automated tests pass**, none skipped. The seven focused account/bundle
security tests, TypeScript and targeted lint pass. No browser/UI change or live
server restart was required.

## Operator commands

Use the existing private `.env.personal.local`; retain its original key. Export
into a **new** private directory (never replace an earlier recovery copy):

```sh
npm run backup:account -- /absolute/new-private-account-backup
```

The output is `owner-recovery.enc.json` and a non-secret hash/coverage receipt.
The learning backup is separate and must belong to the same owner. A complete
native archive or a validated partial-file recovery bundle is supported.

Run an offline, fresh-target rehearsal:

```sh
npm run check:account-recovery -- "/absolute/private-account-backup/owner-recovery.enc.json" "/absolute/private-learning-backup" "/absolute/new-offline-rehearsal"
```

This command accepts no live destination URL, never calls the configured live
database and refuses an existing output directory. It creates a disposable local
database; it is not a production restore or server cutover. The exported identity
requires the original `CREDENTIAL_KEY` to decrypt. The backup contains no server
keys or infrastructure/database-role configuration.

## Remaining recovery boundaries

- An independent off-machine copy and separately protected original key remain
  unverified. Nothing was uploaded to another storage provider or account.
- 1,846 historical file references remain unavailable; neither account recovery
  nor encryption recreates them. Missing files stay explicitly listed.
- The learning archive does not include the usage ledger. Reconcile actual
  provider consumption before enabling optional processing on a new database.
- Review/revoke extension grants and other credentials when restoring an older
  learning snapshot. Excluding website sessions is not a claim that every type
  of saved device credential was removed from the learning archive.
- A real PostgreSQL disaster restore, infrastructure provisioning and owner
  acceptance on another device remain distinct from this local rehearsal.

Editorial polishing, landing redesign and interviewer mode remain deferred. The
local daily-use server was not started and no new production deploy was needed.
