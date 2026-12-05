# Portable encrypted recovery — 4 November 2026

## Prepared and verified

One encrypted file now carries the verified 3 November identity/progress backup,
including the encrypted account copy, learning snapshot, file manifest and every
available source/replay object. The missing historical references remain explicit.
No database reads, provider calls, live restore, new service or production deploy
were needed for packaging and the subsequent restore rehearsal.

Private artifact:
`work/portable-recovery-2026-11-04/orbit-recovery-2026-11-03.orbit-backup`

| Observed result | Value |
| --- | ---: |
| Encrypted package bytes | 2,891,020 |
| Learning records | 3,313 |
| Available referenced files | 2,432 |
| Unavailable historical references | 1,846 |
| Snapshot's last workspace update | 3 November 2026, 08:27:52 IST |

The package was created on 4 November; it is a copy of the already verified
3 November snapshot, not a new live export. Its ciphertext SHA-256 is
`5581d5f3bb92e03628c6215b7aaeeb1125d90c76d45a085e889843334a31b06f`.
The private sidecar receipt records size, coverage and hash without the encryption
key or account identity. These observations do not mean a copy exists off-machine.

## Format and safety boundaries

- Versioned binary header, random 32-byte salt and 12-byte nonce, AES-256-GCM,
  and an HKDF-SHA-256 key derived specifically for portable recovery from the
  original `CREDENTIAL_KEY`. The header and expected owner UUID are authenticated.
- The complete file plan, names and bytes are compressed and encrypted together.
  Server configuration and raw keys are not copied into the package. The inner
  account copy remains encrypted under its separate recovery context.
- Only fixed account/snapshot/manifest paths and SHA-256 object filenames are
  accepted. Duplicates, traversal, unexpected files, bad hashes or mismatched
  owner/manifest information fail before creating an extraction directory.
- Ciphertext is bounded to 25 MB, decompressed JSON to 50 MB and file contents
  to 36 MB in total, with at most 20,000 entries and existing per-object bounds.
  A larger archive fails explicitly; this personal operator tool does not claim
  to process arbitrarily large backups.
- Packaging refuses an existing artifact; unpacking refuses an existing output
  directory. Extracted plaintext directories/files use 0700/0600 permissions.
  Encrypted downloads may have ordinary download permissions; they still require
  the separately protected original key and owner ID to open.
- Generated portable backups, receipts and encrypted account files are excluded
  from Git/Vercel uploads and release source, including when accidentally placed
  within an otherwise allowed source/public directory.

## End-to-end evidence

The actual package was read back, decrypted, unpacked and fully validated. Its
extracted account and learning files were then restored into a fresh local
database. After restarting that database, identity/password-hash equality,
learning rows, available source/replay bytes and provider-credential decryption
all verified. Website sessions and reset tokens were absent. No real owner
password was entered and no production account/workspace was replaced.

The full automated suite passes **650 tests**, none skipped. New cases cover
deduplicated objects, private extraction, wrong keys/owners, corrupted/truncated
ciphertext, authenticated malformed paths, duplicate entries, inner-manifest
corruption, excessive gzip expansion and overwrite refusal. TypeScript and
targeted lint pass. Release-output exclusion has focused regression checks.

Private logs, unpacked files and the disposable database are under
`work/portable-recovery-2026-11-04/`. The original backups were preserved.
The daily-use local server remains off.

## Operator commands

```sh
npm run pack:recovery -- "/absolute/private-account/owner-recovery.enc.json" "/absolute/private-learning-backup" "/absolute/new-copy.orbit-backup"
npm run unpack:recovery -- "/absolute/copy.orbit-backup" "/absolute/new-private-output"
npm run check:account-recovery -- "/absolute/new-private-output/account/owner-recovery.enc.json" "/absolute/new-private-output/learning" "/absolute/new-offline-rehearsal"
```

All commands use the existing private configuration. Unpacking requires the
original `CREDENTIAL_KEY` and `ORBIT_ALLOWED_USER_IDS`; it does not need a database
connection. Keep those recovery values separately protected and available on
another device. They are not contained in the package. The application source,
locked dependencies and infrastructure/role setup also remain separate recovery
requirements; the source-only release archive is under `work/release/`.

## Still pending

The owner has not selected an off-machine destination. No cloud upload, removable
drive copy, remote readback or independent key-storage verification has occurred.
The prepared file can be copied once a private destination is chosen, then its
downloaded/read-back ciphertext should match the recorded hash before declaring
off-machine delivery complete. No paid storage or public sharing is enabled.

Historical missing files, usage-ledger reconciliation, extension-grant review
after restoring an older snapshot, actual production PostgreSQL recovery and
second-device owner acceptance retain the limits in the linked
[account recovery checkpoint](account-recovery-checkpoint-2026-11-03.md).
