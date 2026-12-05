# Safari Mac checkpoint — 4 November 2026

Owner requested a Mac-only Safari companion, using the existing hosted account.
No Apple paid enrollment, certificate, Safari setting, or browser profile was
created or changed. The read-only STE skill was applied to installation copy.

## Implemented

- Safari build stages copies only: browser API namespace, bundled service worker,
  fixed Orbit pairing protocol ID and actual installation-origin binding.
  Real runtime/sender checks still use Safari's actual runtime ID.
- Unsupported static `world` is replaced by supported MAIN-world script
  registration plus a guarded first-page bootstrap. Injection accepts only a
  genuine top-frame extension message on HTTPS LeetCode, with fixed packaged
  files. Duplicate editor listeners are prevented on reinjection.
- Unsupported manifest globs are removed. The relay itself retains the exact
  configured Orbit origins and refuses other loopback ports.
- Safari origin validation, signed device claims and CORS support are added to
  Orbit's existing backend. Safari cannot reuse another installation's grant;
  pairing preserves existing Firefox and Chromium devices.
- Reproducible Mac wrapper build uses full Xcode per command, a fresh generated
  project, universal Intel/Apple Silicon binaries and local ad hoc signing.
  Generated app/extension bundle IDs are checked and kept under one prefix.
- Source lint now skips generated work/build artifacts; no authored source is
  excluded by this adjustment.

## Evidence and limitations

`work/safari-extension-2026-11-04/` holds package/build/check logs. Xcode builds
both app and embedded extension successfully; `codesign --verify --deep --strict`
passes. This verifies local signature integrity, not Apple Developer ID trust or
notarization. Apple's packager no longer reports unsupported manifest keys.

All 655 automated tests pass, including Safari browser-only worker startup,
bridge registration, exact-origin pairing, sender rejection, real isolated
pair/revoke handlers, and Firefox/Chromium regression checks.

Built package:
`work/safari-builds/2026-11-04T05-34-20-352Z/Orbit-Safari-0.8.24-Mac.zip`.
Read [installation instructions](safari-mac-install.md) before enabling it.

Actual owner Safari activation, pairing, microphone/voice, accepted solve,
replay and restart behavior remain unverified. Automated/browser mocks and a
native build do not certify those journeys. Apple's unsigned-extension setting
resets on Safari quit; this is an explicit limitation of this free development
build. Permanent signed distribution requires an Apple signing arrangement.

No editorials, AI providers, authentication accounts, database schema or existing
browser queues are changed by this checkpoint. Hosted publication is recorded
separately after staging and live checks complete.

## Hosted release

Deployment `dpl_BEK8TEb6eMmNYSgVn3pGrnLqzziG` was staged, passed 13 access
checks and three signed-package checks, then promoted to
https://orbit-coding.vercel.app. Nine live browser-release checks passed: exact
Mozilla package hash/download selection, Safari/Firefox/Chrome extension origins,
rejection of null/webpage origins, and denial without a paired bearer token.
Nine general public/access/redirect checks passed. The new deployment's error/
fatal log scan over the preceding 30 minutes returned no records; this short
window is not an ongoing reliability guarantee. No paid resources or schema
changes were introduced.

Type checking and lint on changed source pass. The full source lint attempt
reported 111 errors in existing older files; those were left outside this Safari
checkpoint. All 655 automated tests passed, plus eight focused release tests.
The Safari ZIP was extracted and its nested local signatures reverified.

The verified signed Zen v0.8.24 package and feed were published with this same
release. Actual installed automatic upgrade remains a separate acceptance.
