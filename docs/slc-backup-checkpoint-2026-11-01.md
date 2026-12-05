# Personal SLC: usable source/progress backup — 1 November 2026

Delivery order: [current product map](product-map.md). This completes the backup
repair within the short personal-release gate. It does not delay hosting until
editorials, platform expansion or public marketing are polished.

## Fixed

- Export previously stopped at the first missing historical source object.
  A confirmed absent object now has a distinct error. Export includes available
  files and reports each missing attempt/message/development source reference.
  Database outages, integrity failures and denied access still fail the export;
  they cannot masquerade as successful backups with missing files.
- Shared source objects are read once per export, with serial reads to avoid
  connection bursts. Empty code files remain present and restore correctly.
- The website reports missing-file coverage and explains that full replay is
  excluded. The downloaded archive carries this coverage as optional version-1
  metadata; older version-1 archives remain accepted.
- Restore no longer deletes a source key just because its bytes are absent from
  the archive. It may retain an identical source reference already attached to
  the same record/kind in this owner's workspace. A missing or changed reference
  fails before copying any file or replacing records. It never imports another
  owner's source reference as a substitute for missing bytes.
- Login, encrypted credentials and paired-device grants stay in the current
  workspace rather than being exported or replaced by an imported archive.

This does not recover unavailable historical bytes. A partial archive is not a
complete disaster-recovery backup and cannot reconstruct missing files into an
empty workspace. The separate private operator recovery bundle remains necessary
for replay/account recovery, with its original encryption/authentication keys
protected separately. Do not discard the original database or historical bucket.

## Verification

- **601 tests pass, no skipped tests**, including native Postgres-engine export/
  restore, private access, empty files, deduplicated reads, outages/integrity
  failures, preserved grants and preflight rejection before any source write.
- TypeScript, focused server/test lint, web build and independent worker build
  pass. The touched main UI has 32 existing lint findings; comparison against its
  pre-change contents found no added findings. No whole-project lint-clean claim.
- One read-only export of the actual owner workspace passed the backup schema:
  revision 18216, 189 attempts, **53 included source references**, **129 missing
  source references**, **3,912,026 archive bytes**. Credentials/grants excluded;
  no restore, workspace save, external AI call or source deletion was performed
  by this verification. The archive is private under ignored `work/remove-sheets`.
- These 129 are source references in the website export's limited scope. They
  are not the full operator recovery inventory's 1,846 unavailable historical
  source/replay references. Do not confuse the two coverage totals.
- A separate live aggregate check found an active Zen grant and a fresh editor
  event at 11:06:21 UTC. This proves continued editor delivery, not the whole
  accepted-submission → timing/replay acceptance chain.
- The verified local supervisor was stopped before rebuilding and restarted
  afterwards. Extension identity/package are unchanged; no re-signing or
  reinstall is required. Runtime receipts are kept in `work/remove-sheets`.

Evidence: `slc-tests.log`, `slc-types.log`, `slc-server-lint.json`,
`slc-ui-lint-delta.json`, `slc-web-build.log`, `slc-worker-build.log`,
`slc-live-backup.log` and `slc-restart.log` in that ignored directory.

## Next checkpoint

Transfer accounting/budget safeguards and one actual LeetCode capture-to-replay
journey, then private HTTPS deployment. Do not expand editorial polishing,
reintroduce Sheets or start another visual redesign. Free-tier safety needs
measured usage, margin and controlled backoff; it is not a guarantee of unlimited
free service.

## Skill decisions

Applied the user's read-only STE and better-ui guidance. Keep the existing
palette, controls and layout; repair the broken recovery action and make its
coverage clear. No new animation/decorative layer or skill-folder change.
The Neon egress-optimizer workflow informed deduplicated, user-triggered source
reads. This checkpoint does not install SQL extensions, reset statistics or
change plans, roles, schema, quotas or hosting providers.
