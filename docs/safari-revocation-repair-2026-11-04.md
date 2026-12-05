# Safari repeated-pair revocation repair — 4 November 2026

The owner retried after UUID normalization and reported “Device pairing was
revoked.” This is a separate boundary: the signed grant passes identity checks
but its device/expiry tuple is absent from current workspace metadata.

## Evidence

A bounded read using the existing restricted database connection returned only
device counts/expiry types and twelve pairing/revocation audit timestamps.
There was one active Safari record with numeric expiry, and two successful pair
writes roughly 1.8 seconds apart, without an explicit revoke between them.
The audit does not identify each call's browser or token; it is consistent with
overlapping pairing, rather than proof of the owner's exact request ordering.
No code, chats, secrets, tokens, owner IDs or installation UUIDs were printed.

An integration test against the real pairing/device handlers reproduced the
exact revocation error by issuing concurrent pair requests for one Safari
installation. The old handler minted a new device and removed the previous one
on every call. A later request could invalidate the response still in flight.

## Fix

Store the already-validated canonical Safari origin on the private device
record. Repeated authenticated pairing from that same installation reuses its
existing device and original expiry. Optimistic-write retries re-check for that
record, so concurrent first pairing requests converge on the committed grant.
Reusing a grant does not rewrite progress, append duplicate audit entries, or
extend its duration. Legacy records gain the origin on the next explicit pair.

Only Safari uses this reuse path. Different Safari origins retain the previous
replacement behavior; Chrome/Firefox behavior is unchanged. Explicit revoke
removes the grant. A later signed-in pairing creates a fresh random device ID,
and the removed token stays invalid. Expired grants are never reused.

The origin field is optional private JSON metadata, already excluded from public
workspace responses and normal exports. No SQL migration, account change,
permission expansion, browser update, queued-capture deletion or paid resource
is involved. The read-only STE and Neon diagnostic skills guided the work.

## Verification and acceptance

All 661 automated tests pass. Coverage includes concurrent first pairing,
sequential duplicates, both valid responses, unchanged expiry/revision on reuse,
explicit revoke followed by fresh pairing, old-token rejection, expired records,
different-origin replacement and existing Chrome/Firefox checks. Postgres
metadata round-trip tests preserve the added private origin field. Type checking
and lint on changed server/tests pass. Evidence is under
`work/safari-revocation-2026-11-04/`; the minimal live metadata receipt is in
`work/safari-pairing-2026-11-04/device-inspection.json`.

After publication, the owner confirmed: “Stays paired and syncs.” Installed
Safari pairing and syncing are accepted by owner report.

## Release result

Production deployment `dpl_383HEASRpAjXCa3EssrNx6JSqntw` is live at
https://orbit-coding.vercel.app. The production build, four source-release tests,
thirteen staged access checks, three staged signed-download checks, nine
public/access/redirect live checks and nine live browser/security checks passed.
The new deployment's preceding 30-minute error/fatal log scan returned no
records; it is not a long-term monitoring guarantee.

The owner completed the installed-device retry successfully. No live grant was
manually edited and no capture was deleted.
