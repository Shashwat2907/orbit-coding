# Safari pairing identity repair — 4 November 2026

Owner reports “This extension is not paired” immediately after clicking Pair.
Safari is installed; browser inspection was not approved. This repair changes
the server comparison, without replacing the installed app.

## Reproduced defect and fix

Pairing accepted upper/lowercase Safari installation UUIDs, but signed grants
were checked against the next request using case-sensitive string equality.
A regression test on the old implementation reproduced the exact error with a
valid signed grant and the same UUID in different casing. The reconnect action
pairs and drains captures, so its first device request can surface this failure.
This proves a code defect; the owner's actual Origin header remains unobserved.

Safari origins now normalize only after validation of the entire scheme/UUID.
Stored claims and incoming origins use the same comparison. Existing grants
work without a reset. Returned claims remain unchanged. Different UUIDs, added
ports/paths/query strings, foreign schemes, webpage origins and literal null
remain rejected. Chrome/Firefox rules, signature, owner, device record, expiry,
audience, revocation and credential-free CORS checks stay intact.

No database, account, role, credential, permission or quota change is included.
The skills directory is untouched; STE guides the owner instructions.

## Evidence and limits

`work/safari-pairing-2026-11-04/` holds failing-before and passing-after tests.
Coverage includes old grants, mixed UUID casing, other-installation rejection,
and the real isolated pair/device handler with Chrome/Firefox pairings retained.
The owner still needs to retry Safari to confirm this resolves their failure.
If it repeats, inspect the observed rejection through an authorized interface;
do not weaken origin binding or copy browser state.

UUID text permits uppercase/lowercase/mixed-case hex characters:
https://www.rfc-editor.org/rfc/rfc9562.html#section-4.
Safari origins can change between launches; that distinct case still requires
valid re-pairing: https://bugs.webkit.org/show_bug.cgi?id=244576.

## Published result

Deployment `dpl_BjRk1CQ2aknY24rQ7j52fTXTHRm5` is live on
https://orbit-coding.vercel.app after staged access/download checks. All 660
automated tests, type checking, changed-source lint, four release-package tests
and the production build passed. Thirteen staged access checks, three staged
signed-download checks, nine general live checks and nine live browser/security
checks passed. The preceding 30-minute error/fatal log scan on this deployment
returned no records. These checks do not authenticate as the owner in Safari.

Owner retry was requested after publication. No Safari app rebuild, browser
profile access, account change or queue removal was required. Actual installed
acceptance remains pending.
