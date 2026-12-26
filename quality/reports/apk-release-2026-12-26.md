# Release APK check: 26 Dec 2026

Card A3. Built locally with `ops/build-apk.sh --allow-no-api-base` (no domain yet, so this APK is
for checking the pipeline only and was **not published**). Android SDK build-tools 37.0.0, JDK 21.

## Verify (card line)

```text
$ ops/build-apk.sh --allow-no-api-base   -> exit 0
$ apksigner verify --print-certs app/android/app/build/outputs/apk/release/*.apk
V2 Signer: certificate DN: CN=Walk the Plot, O=Walk the Plot, C=IN
V2 Signer: certificate SHA-256 digest: 5ca3f3c457fe6f87c29dc90a55927d9c71d17cba6874f3976e99703fa1878dd7
exit=0
```

**Replaced the same evening.** That key belonged to the old app ID and signed nothing we published.
The release key for `in.stubdevs.wtp` has certificate SHA-256
`8a679e59f80e7a921971a434e5e6cd667d5ddddaf3d13c3c5c270a2b3624a84f` (`CN=Walk the Plot, O=stubdevs, C=IN`).
Every future APK must show this digest, or Android will refuse it as an update.

## What the script checked in the APK

| Check | Result |
| --- | --- |
| Signed with the release key (v2 scheme), not the debug key | yes |
| `debuggable` | not set (release build) |
| `usesCleartextTraffic` | `false`, plus `network_security_config.xml`: no cleartext, system CAs only |
| `allowBackup` / `fullBackupContent` / `dataExtractionRules` | `false` / `false` / everything excluded |
| Minify and resource shrinking | on (R8, `proguard-android-optimize.txt`) |
| `.env`, keystore or `.jks` among the 520 entries (`unzip -l`) | none |
| `strings` over every entry for `sk_` + 20 characters or `SARVAM_API_KEY` | none |
| MSW `mockServiceWorker.js` and any earlier `download/` copy | removed before packaging |
| Size | 11.2 MB |

One false alarm was fixed on the way: Android's own resource name `splashscreen_icon_mask_stroke...`
contains `sk_`, so the key pattern now requires a word boundary before `sk_`.

## Before the release build

1. The domain exists (A1): run `VITE_API_BASE=https://$DOMAIN ops/build-apk.sh --publish`.
2. Copy the APK and JSON to the VPS (`ops/README.md`, "Publish the APK").
3. Install on a clean Android phone from `https://$DOMAIN/download`, start a walk (card "Done when").
4. The `/download` route still has to be wired into the app router by the app lane (`App.tsx`
   is theirs): render `DownloadScreen` from `app/src/screens/download` at `DOWNLOAD_ROUTE`.
