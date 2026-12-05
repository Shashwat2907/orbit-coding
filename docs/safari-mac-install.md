# Orbit for Safari on Mac

This package connects Safari to your existing Orbit account at
https://orbit-coding.vercel.app. It does not create another account or move your progress.
Mac only; this package does not install on iPhone.

## Development build installation

1. Extract the ZIP and move **Orbit Safari.app** to Applications.
2. Open Orbit Safari.app. If macOS blocks it, use Finder's **Open** action or the
   specific **Open Anyway** option in System Settings → Privacy & Security after
   verifying that you built/downloaded this Orbit app. Do not disable Gatekeeper.
3. In Safari → Settings → Advanced, enable **Show features for web developers**.
4. In Safari's developer settings, enable **Allow unsigned extensions**.
5. In Safari → Settings → Extensions, enable **Orbit companion**. Grant access
   to Orbit, LeetCode and/or Codeforces as needed for the sites you use.
6. Open https://orbit-coding.vercel.app in Safari and sign in with your existing
   Orbit login. Open the extension's Capture & connection settings, choose the
   hosted Orbit workspace, and pair with signed-in Orbit. Refresh coding pages
   that were already open before enabling the extension.

This app is locally ad hoc signed. It has no Apple Developer ID certificate or
notarization. Apple's **Allow unsigned extensions** setting resets when Safari
quits, so this build needs that setting enabled again after quitting Safari.
It does not offer the permanent installation experience of a distributed,
Apple-signed Safari app. Normal distribution requires Apple signing; no paid
developer enrollment has been created for you.

## Verification

The Mac app build and automated pairing checks are verified separately from
actual use in Safari. After pairing, verify that the popup shows a paired
workspace, then use a supported problem normally. Check that its saved code,
submission and optional replay reach Tracker. Voice needs separate microphone
permission and an actual Safari check. Do not assume another browser's capture
settings or queued recordings transfer to Safari.

Chrome/Zen installations and their saved queues stay independent. Keep the
existing installation if it still has unsent recordings.

## Rebuild

With full Xcode installed on a Mac, from the Orbit project run:

```
ORBIT_APP_ORIGIN=https://orbit-coding.vercel.app npm run build:safari
```

The build creates a fresh native project, the app, a ZIP and a receipt under
`work/safari-builds/`. It does not change your global Xcode selection, Apple
account, Safari security settings, login, or browser profile.

Apple references:

- https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension
- https://developer.apple.com/documentation/safariservices/distributing-your-safari-web-extension
