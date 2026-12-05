# Personal recovery check — 3 November 2026

## Completed

The independent learning-archive reader rejected the optional `transfer_usage`
table installed for resource accounting. A regression test reproduced the
`Unrecognized independent archive schema` failure. It now admits that table's
exact eight known columns while still rejecting added columns or unknown tables.
No live schema, account, password, learning row or file was changed, and no usage
counter was reset. The existing meter still counts the backup reads normally.

This is a local operator-tool compatibility repair. The web/API does not import
this module, so no production redeployment or extension signing is needed.

The usage ledger is intentionally outside the learning snapshot. Importing or
verifying an archive against the same database leaves existing counters untouched;
the regression test checks this through an identical-import retry. A new database
needs its budget reconciled with the hosting provider's actual consumed usage
before optional processing resumes. This archive is not a full database dump.

## Fresh live-source backup and offline restore

The existing owner-scoped database was read, without source writes, into the
ignored private directory `work/recovery-check-2026-11-03/current-backup/`.
Snapshot equality was checked again before publishing its recovery manifest.
The operation returned 19,773,523 estimated owned JSON bytes; it is a deliberate
one-time recovery operation, not a new polling loop or automated daily dump.

| Verified coverage | Result |
| --- | ---: |
| Learning records | 3,313 |
| Available referenced source/replay files | 2,432 |
| Available raw file bytes | 1,170,479 |
| Explicitly unavailable historical file references | 1,846 |

The bundle was restored into a new local PGlite database using the same SQL
workspace/object schema and the optional accounting table. External HTTP was
disabled. A synthetic identity row satisfied the ownership foreign key; no real
password or authentication directory was copied. After closing and reopening the
database, all archived learning rows and available file bytes matched again.
Original private keys remain required separately. No live restore was attempted.

Private receipts/logs are in `work/recovery-check-2026-11-03/`. The backup root and
object directory use owner-only directory permissions; snapshot, manifest and
receipt files use owner-only file permissions. They are excluded from releases,
Git uploads and public serving. The previously saved recovery sources remain.

## Validation and limits

- **639 automated tests pass**, none skipped. The 21 focused migration/object/
  accounting-compatibility tests pass; TypeScript and targeted lint pass.
- Unknown usage columns still fail closed. Existing old archive hashes/formats
  are unchanged; no old snapshot is rewritten or reinterpreted with new defaults.
- A fresh local restore/restart is verified. Production PostgreSQL loss, real
  login recovery and another-device access are separate acceptance checks.
- The 1,846 historical missing references remain missing. This is a verified
  partial-file recovery bundle, not a complete source/replay backup.
- Auth tables, provider-wide accounting, database roles and server secrets are
  not in this learning archive. Whole-account disaster recovery and a separately
  protected off-machine backup policy remain work; no claim of automatic full
  disaster recovery or unlimited free usage is made.

The read-only STE and Neon/Postgres skills informed the narrow compatibility
change. No new service, paid resource, UI redesign, editorial rewrite or skill
folder change was needed.

Later on 3 November, [encrypted account recovery](account-recovery-checkpoint-2026-11-03.md)
added a separate protected identity/password-hash copy and verified a combined
account/learning restore after restart. This does not change the learning bundle's
coverage or resolve off-machine backup/key storage and historical missing files.
