# Zen / Firefox companion — 1 November 2026

## Owner acceptance: working Zen add-on and fresh editor capture

The owner now reports “It works.” Targeted backend checks confirm one active Zen
grant and a fresh editor event at 16:06:19 IST, with the worker completing a pass
at 16:05:24 IST. This resolves the pairing gate. A new accepted solve, full
timing/replay/editorial chain, restart persistence, current voice and Codeforces
acceptance are not inferred. See the [daily-use checkpoint](daily-use-checkpoint-2026-11-01.md).



## Owner screenshot: Mozilla approved v0.8.22

The owner supplied the Manage Version screenshot with **Approved**, file 5193439,
a downloadable 0.8.22 XPI and Source code → View current. The actual Zen popup is
visible but still says Pairing needed. This confirms Mozilla's approval status
and an installed popup; it does not prove that the popup is the permanent signed
copy, restart persistence, account pairing or capture delivery.

A localhost check found the configured personal runtime stopped. The existing
identity-checking restart helper restored supervisor 16679, web 16682 and worker
16683. Auth readiness passed; Firefox and Chromium download selectors return
307 to their correct packages, Firefox ZIP returns 200, and unauthenticated
workspace access remains 401. The expected XPI filename was not found at the
exact default Downloads path; no broad Downloads search or browser-profile
inspection was done. Original account, settings and recordings are unchanged.

Next: install the approved signed XPI if not already installed, open the existing
Orbit account in Zen, pair Local Orbit, then refresh a supported coding page.
Verify persistence after a browser restart and real capture acceptance. Android
compatibility is present on the manage-version screenshot despite the desktop-only
acceptance scope; remove that row rather than claiming Android support.

## Owner uploaded v0.8.22: zero errors, seven warnings

The owner's Mozilla screenshot confirms an uploaded `orbit-0.8.22-unsigned.zip`
with zero errors and seven warnings; it is still at Upload Version, not signed.
Desktop Firefox is checked and Android unchecked. The three original guide
innerHTML assignments and their three bundled duplicates were reviewed: one uses
only packaged templates/CSS/fixed SVG; two use the escaping/allowlisted
`responseHTML` renderer with bounded untrusted KaTeX. No new raw external-input
HTML assignment was found in those flagged paths. This is a targeted review, not
a complete security certification or guarantee of Mozilla approval.

Renderer/packaged Unicode-math checks were rerun. Reviewer notes are prepared at
`work/mozilla-signing/REVIEWER-NOTES.txt`, describing exact paths and the absence
of a publicly hosted reviewer backend. They do not include owner credentials.
The owner can continue to the source-upload step with the already prepared
source archive. No package changes/re-upload are needed for this assessment.

## Permanent-install handoff: use the owner’s Zen browser

The owner has a Mozilla account but explicitly declined signing in through the
Codex browser. Do not request that again or try to read/copy their Zen session.
The unsigned package and matching review sources are prepared in
`~/Downloads/Orbit-Zen-signing-v0.8.22`, with short installation instructions.
The owner must perform Mozilla login/verification/agreement steps in Zen and
submit using **On your own / unlisted** distribution. Nothing has been uploaded,
no terms accepted and no signing credentials requested.

Mozilla requires sources for bundled/minified builds. A 53-file extension-only
source archive, seven pinned build dependencies and pruned lockfile are prepared.
A clean install (35 packages, lifecycle scripts disabled) and independent rebuild
produce **all 89 extracted add-on files byte-for-byte**. Preparation exposed random
staging paths in two esbuild source-label comments; the Firefox background build
now uses the package directory as its working directory. This changes comments,
not extension behavior, and is covered by a source-label regression assertion.
38 focused extension/device/pairing tests, build validation, focused lint and
whitespace checks pass. The unsigned archive is 1,377,767 bytes; the source ZIP is
93,237 bytes. Exact artifact hashes and build evidence are private under
`work/mozilla-signing/`. No backend, credentials, account data or node_modules are
included in the source archive. Skills remain untouched.

Signing, actual normal-profile permanent installation, restart persistence and
owner capture acceptance remain pending. Automatic updates for an unlisted add-on
require separate update hosting/configuration; do not claim they are enabled.

## Latest owner report: normal installation rejects unsigned build

After a browser restart removed the temporary installation, the owner retried
by opening the ZIP / using **Install Add-on From File** and saw a corruption
message. This is the normal installer, not the temporary loader. The exact
v0.8.22 ZIP passes CRC, has the root manifest and all 89 resources, and has no
Mozilla signature. All files in the installed Downloads directory still match
the tested build. Do not rebuild authentication or reset browser data for this.

Immediate recovery is **about:debugging → This Zen → Load Temporary Add-on**,
selecting the existing Downloads manifest. Normal installation needs Mozilla
signing; temporary installation does not persist across browser restarts.
An unlisted signing handoff and the verified unsigned artifact are prepared at
`work/mozilla-signing/`. No package was uploaded or account/terms created.
The owner was asked whether they have a Mozilla account or prefer temporary
loading for now. Build-source submission and signing/restart acceptance remain
required before calling the permanent extension complete.

## Current checkpoint: pairing repair v0.8.22

The owner confirmed Orbit is open at `http://localhost:5173/?view=profile`.
The pairing failure was reproduced in native Zen with synthetic pages and an
isolated temporary profile: no page receiver, zero pairing API requests. Gecko
accepted the manifest but did not match its explicit-port loopback patterns.
Changing only the test host patterns made the existing page/API handshake work.

The Firefox packager now emits portless loopback host/match patterns and retains
exact-port `include_globs`. The relay also checks the exact configured page origin
before registering a listener. Gecko returns absolute extension URLs in runtime
manifest script lists; this guard accepts that normalized form as well as Chrome's
relative filenames. Tab discovery and update notifications query portable host
patterns, then filter exact origins before sending any message. Other local ports
and lookalike hostnames cannot pair. No new API permission, signing bypass,
account change, browser profile access or database migration was introduced.

Verification:

- **50 focused extension/device/pairing regression tests pass**, none skipped;
  focused lint, source parsing and whitespace checks pass.
- Native **Zen 1.24b / Gecko 159** tests pass for both `localhost` and `127.0.0.1`:
  actual compiled background → exact Profile tab → actual relay → extracted
  WorkspaceApp handler → synthetic pairing API → saved synthetic device state.
  An unrelated same-host/different-port tab receives no relay and is not selected.
  Signature checks remain enabled in disposable profiles. No real session, user
  code or production database was read by these tests.
- The v0.8.22 Firefox ZIP passes CRC/resource/UTF-8/script checks (89 files,
  1,377,838 bytes). The running server returns 200 and the exact built ZIP bytes;
  its sign-in page returns 200. No web/server rebuild was needed for these
  extension-only changes.
- All 89 files were hash-verified after updating the **same installed directory**
  `/Users/shashwat/Downloads/Orbit-Zen-v0.8.21`. Its folder name remains unchanged;
  its manifest is v0.8.22. Stable add-on identity and existing browser storage
  remain untouched. Arc's installation and queue were not changed.

Owner activation remains: in `about:debugging` → **This Zen**, click Orbit's
**Reload**, refresh the existing Orbit Profile tab, and use **Pair with signed-in
Orbit** once. No reinstall or new account is required. Actual owner-profile
pairing/capture remains unverified until activation; isolated success is not
claimed as owner acceptance. Permanent Mozilla signing is still separate work.

Primary compatibility reference: [Mozilla match patterns](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Match_patterns).
Private native evidence: `zen-pair-bridge-localhost-result.json` and
`zen-pair-bridge-127.0.0.1-result.json` in the migration work directory.


## Owner installation acceptance

The owner confirmed “this works now” and supplied a screenshot of the actual
Zen popup showing **v0.8.21**, Orby and **Pairing needed** on LeetCode. Real Zen
installation and basic popup rendering are now verified. The preceding screenshot
showed the debugging Setup page; selecting **This Zen** exposed the temporary
loader. Do not keep asking the owner to repeat installation or attribute the
remaining pairing prompt to a verification/signing failure.

Next: open the existing Orbit account in Zen and pair this browser once. Actual
Zen pairing, capture/replay/time delivery, page refresh and voice remain pending.
No new Orbit account is needed, and Arc's separate queue remains untouched.

The owner moved from Arc to Zen and no longer had the companion available in
the active browser. Zen uses Firefox add-ons, not the Chromium service-worker
package. Switching browsers does not transfer Arc's extension storage, paired
device grant or pending replay queue. Arc's installation/data were left intact.

## Prepared implementation

- `npm run package:extension:firefox` builds a separate **v0.8.21** package at
  `public/orbit-extension-firefox.zip` and a stable unpacked test directory at
  `work/zen-extension`. This command never mirrors over the Arc installation.
- The Firefox manifest uses a bundled event-page background script, a stable
  add-on ID, Firefox 140 minimum, and data-collection categories. Existing exact
  website permissions and main-world editor/submission bridges are preserved.
  Code is compiled against Firefox's promise-based `browser` namespace, including
  the popup and injected guide; the Chromium sources remain unchanged by the
  conversion itself.
- Signed device grants now bind the stable Firefox add-on ID **and exact
  per-installation moz-extension UUID origin**. Pairing still requires the
  signed-in website, correct configured server, approved owner and an unrevoked
  device. Another Firefox origin, web origin, `null` string or malformed ID
  cannot use that grant. Legacy Chromium grants continue to verify unchanged.
  No general web-origin CORS permission or credentialed CORS was added.
- The download button selects the Firefox package for Firefox-family browsers;
  its public redirect is same-origin, private/no-store and varies by User-Agent.
  Both explicit ZIP URLs remain available. Onboarding now describes both browser
  families and the temporary Firefox installation limitation.
- The local server must run the rebuilt pairing code, and the signed-in Orbit
  page must be refreshed before pairing the new Firefox device. Existing user
  UUID, password, saved learning data and Arc grant need no migration/reset.

## Installation for the current test build

1. Download [the Firefox/Zen ZIP](http://localhost:5173/orbit-extension-firefox.zip).
2. In Zen open `about:debugging`, select **This Firefox**, then **Load Temporary
   Add-on**, and select the downloaded ZIP. The unpacked manifest is also usable.
3. Open/refresh [Orbit](http://localhost:5173/) in Zen. Sign in to the existing
   account if necessary. In the companion's Capture & connection settings choose
   **Local Orbit → Pair with signed-in Orbit**.
4. Enable replay if wanted, refresh the coding page, and verify a normal capture
   and live page update. Do not submit fake work solely to run this check.

This is an unsigned **temporary test package**, not a signed production add-on.
Firefox removes temporary installations at restart. Mozilla signing, either
unlisted/self-distributed or publicly listed, remains necessary for permanent
normal installation and dependable update delivery. No signing account was
created, no signature settings were weakened, and nothing was uploaded to AMO.
Do not claim Zen installation, real pairing, replay, voice or first-run permission
behavior has been verified from the package/unit checks.

Arc-only unsent captures remain in Arc. They require its existing extension to
run against the backend to drain, or a separately designed export/import path;
they are not silently read from its profile or moved into Zen.

## Verification boundaries

The owner clarified that “could not verify” appeared **after Load Temporary
Add-on**. Do not continue attributing their error to ordinary signed installation.
Zen 1.24b / Gecko 159 is installed, above the package minimum. Both the unpacked
directory and exact downloadable Firefox ZIP were subsequently accepted by Zen's
actual temporary-install actor in disposable headless profiles. The final test
explicitly enabled `xpinstall.signatures.required=true` and checked the generated
test profile preference before launch; both paths still loaded
`orbit-companion@orbit.local`. Earlier `web-ext run` tests used Mozilla's default
development preferences, including disabled signing in the **disposable** profile,
and are not the evidence for the signature-enabled result. The owner's normal
profile/preferences were never read or changed.

Evidence is private under `zen-temporary-load*`, `zen-zip-load*` and
`zen-verified-temporary*` in the migration work folder. These bounded tests verify
loader acceptance, not normal-profile installation, pairing, capture, voice or
rendering. Headless graphics/platform warnings prevent visual verification there.
Native Zen inspection was not approved. Full error wording and the exact selected
filename have been requested; the normal-profile failure remains unresolved.
Do not disable verification, clear browser data or reset pairing to guess a fix.

The owner repeated the generic verification message without a filename or added
detail. A separate unpacked copy was then placed at
`/Users/shashwat/Downloads/Orbit-Zen-v0.8.21/manifest.json`; all 89 files were
hash-compared with the loader-tested build. This leaves Arc's existing folder and
browser storage untouched and removes downloaded-ZIP/cache/folder selection from
the next attempt. Selecting this exact manifest in the temporary-loader file
picker remains unverified; this is a diagnostic delivery step, not a root-cause
finding or proof that the owner's normal-profile issue is repaired.

After the owner reported “could not verify”, the ZIP's CRC/root manifest and
unpacked manifest were checked. Mozilla `addons-linter` **10.15.0** then validated
the unpacked package with **zero errors, zero notices and seven warnings**:
one minimum-version notice for Firefox Android data-collection metadata (Zen
desktop is the current target), and six static innerHTML review warnings across
source/bundled guide code. These are not an actual signing approval, complete
security review or installed-browser acceptance. The validator ran from a
temporary tool cache; nothing was published or installed in the owner's browser.
The exact surface of the owner's verification message remains to be clarified.
For temporary loading, selecting `work/zen-extension/manifest.json` avoids any
normal-install handler associated with the ZIP. Ordinary permanent installation
still needs Mozilla signing.

Final local checks: **597 tests pass**, with no skipped tests. Production web and
independent worker builds, TypeScript, focused backend/packaging lint and whitespace
checks pass. The Firefox ZIP has 89 files / 1,377,549 bytes; all 22 scripts passed
UTF-8/syntax checks. The Chromium namespace is absent from Firefox API call sites
checked in the popup, guide, capture, telemetry and relay sources.

The rebuilt runtime is active under supervisor **9372**, web **9378**, worker
**9379**, superseding the previous runtime checkpoint. The real download endpoint
returns the Firefox ZIP for a Firefox User-Agent and the Chromium ZIP for Chrome;
the Firefox ZIP returns 200 and an unauthenticated private workspace read returns
401. Auth health passed startup, and the worker correctly deferred to its existing
receipt. Current PID metadata and private logs remain in the migration work folder.

The generated Firefox background runs under browser-only API fixtures. Real
pairing handlers are tested for Chromium/Firefox coexistence, owner/server
checks, malformed identities, exact-origin token binding and targeted revocation.
Packaging checks cover permissions, editor bridges, API namespace conversion,
manifest resources, UTF-8 and JavaScript parsing. The full suite and production
build are checked before local activation; actual Zen installation remains the
owner's next acceptance check.

A full-suite run exposed a test-fixture race with concurrent Vite packaging.
The conversion test now uses isolated source inputs rather than mutable generated
bundles; package builds validate their actual bundled files separately.

Primary references:

- [Zen extensions](https://docs.zen-browser.app/user-manual/extensions)
- [Firefox background contexts](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background)
- [Cross-browser API differences](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Chrome_incompatibilities)
- [Temporary installation](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/)
- [Signing and distribution](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/)
