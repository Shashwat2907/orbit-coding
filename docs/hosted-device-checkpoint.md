# Hosted extension pairing preparation — 17 October 2026

## Result and limits

The independent Node runtime can now issue and verify direct device grants for
its exact configured HTTPS origin. Local pairing remains supported. This is
implemented and regression-tested, not deployed or verified on an installed
extension at a hosted address. No hosted resource, account, paid service, repository
upload or secret upload was created. Existing user records and grants were not
edited during verification. The user's installed recording acceptance remains
v0.8.11; the new local download is v0.8.13.

## Pairing and access

- Pairing and revocation require the signed-in website session and its exact
  configured Origin. A cross-site request or absent Origin is rejected.
- Native sign-in still uses the server-verified Supabase identity and explicit
  private-pilot account list. Forged Sites identity headers confer no access.
- Device tokens retain their server audience, owner, extension ID, expiry and
  saved revocable grant. A caller's owner header does not select another account.
  Device access also checks that the owner remains in the pilot allowlist.
- The configured origin supplies the token audience. Requests to another Host
  fail. A TLS-terminating host may forward HTTP to Node only with the exact
  configured Host and HTTPS protocol marker. X-Forwarded-Host never chooses the
  audience. Actual host/proxy behavior still needs deployed acceptance.
- Device requests use a scoped bearer token without website cookies. As before,
  an absent Origin can be accepted with a valid token; a present Origin must
  match its paired extension. CORS grants only extension origins, never ordinary
  websites, and never enables credentials. Preflight does not grant data access.
- The preview Origin header is effective only for a loopback audience. It cannot
  bypass hosted Origin checks. Pairing/revocation are outside that preview shim.

## Package configuration

The previous hard-coded ChatGPT Sites address and its host/relay permissions are
removed from the new package. `ORBIT_APP_ORIGIN` supplies the hosted address at
packaging time. The staged manifest's `homepage_url`, one exact HTTPS host
permission and matching relay entry describe that address. No all-host permission,
new browser permission, dynamic URL entered by a coding page or remote script is
introduced. Hosted packaging requires standard HTTPS without a nondefault port.

`npm run package:extension` with no origin or a loopback origin produces a local
package. Its hosted choice is disabled and explains that deployment is needed.
The Render blueprint now packages the extension before building the app, using
the same operator-provided origin. Download the package from the actual deployed
Orbit, select Hosted Orbit and pair once from its signed-in page. A local token
is not valid at the hosted server; a new pairing is required there.

Packaging stages metadata in a temporary directory; it does not rewrite the
source manifest or local extension settings. Queued captures keep their original
owner and origin. Local/old-site captures are held rather than sent to a new host.
Old saved `published` selection is recognized only as the configured hosted target;
without one it fails closed and asks the user to choose Local Orbit. Held-event
review/export and explicit authorized migration remain separate work.

## Verification

- All 348 tests pass, including real pairing/revocation handlers and device
  verification against isolated in-memory state, hosted audience/proxy/Origin
  checks, cross-account isolation and hosted queue delivery without an Orbit tab.
- The isolated production sign-in regression passes: verified login, cookie
  refresh, sign-out, forged identity denial and external redirect protection.
  It uses fake Auth accounts and cannot contact live learning storage.
- Type checking, focused lint, production Next build and Node worker build pass.
- Real HTTPS-fixture and local ZIP builds validate 19 scripts. Inspection confirms
  only the fixture's exact host/relay is added, source metadata is untouched and
  the hosted package has no legacy Sites or wildcard host access. The public
  download was restored to the local package; the fixture ZIP stays ignored.
- The restarted local server serves sign-in and the v0.8.13 ZIP. Unauthenticated
  pairing and invalid bearer requests return 401. A malicious website's preflight
  receives no cross-origin access header. No real device was paired or revoked.

Private logs: `work/hosted-device-regression.log`, `work/hosted-device-access-tests.log`,
`work/hosted-device-auth-regression.log`, `work/hosted-device-production-build.log`,
`work/hosted-device-worker-build.log`, `work/hosted-device-types.log`,
`work/hosted-device-lint.log`, and the two package logs. Browser UI, voice and
installed-device behavior are not established by these fixtures. This checkpoint
changes connection settings/help text, not the restored app layout or animation.

## Remaining acceptance

Deploy only after concrete free hosting settings are reviewed. Verify real HTTPS
sign-in, exact proxy host handling, installed pairing, automatic capture/replay,
expiry/revocation, cold-start retries and automatic processing with the website
and Codex closed. Next local learning checks are genuine accepted-attempt timing,
revision/roadmap completion and profile/contest reconciliation. Sheets still needs
credentials. Public-account lifecycle and held-event tools remain later gates.

References: [Chrome extension network permissions and fixed request destinations](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests)
and [Supabase server-verified user retrieval](https://supabase.com/docs/reference/javascript/auth-getuser).
The installed Next route-handler guide was read before changing route code;
no framework, Auth API, database schema or provider SDK was upgraded.
