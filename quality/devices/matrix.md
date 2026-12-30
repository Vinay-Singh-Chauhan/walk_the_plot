# Device matrix (G3)

What has run where. "Emulated" means a desktop browser with a phone viewport and faked sensors: it
proves layout and logic, not the real motion sensor, microphone or GPS. Real-phone rows need the HTTPS
domain (A1), because phones refuse motion, microphone and location on plain http.

| Device / browser | How | Pages and flows | Result | Date |
| --- | --- | --- | --- | --- |
| Chromium, 360 px, 412 px, 1280 px | Playwright, Docker stack on :8090, live Sarvam | `/`, `/debug`, `/download`, `/map`, desk demo to review | Desk demo finished in 43 s; Saaras heard the sample word for word; no CSP violations | 26 Dec |
| Chromium, 412 px | Playwright, `/debug` with fake mic, fake GPS and synthetic motion | Motion, microphone, location: idle, live, denied | All states correct (`quality/screenshots/A1/`) | 26 Dec |
| Chromium, phone and laptop sizes | Seat A's Playwright suite on mocks (50 specs) | Every screen, full 10-beat walk, desk demo | 50 of 50 pass (seat A's report) | 26 Dec |
| Chromium, no motion API (laptop) | Playwright | `/debug` motion | Says "Permission denied" when Chrome's motion permission is not granted, "Not available here" when the API is missing | 26 Dec |
| Android APK (release build) | `ops/build-apk.sh` checks | Install contents | Not debuggable, no cleartext, backups off, no key strings (`quality/reports/apk-release-2026-12-26.md`) | 26 Dec |
| Android emulator (Pixel 9a image, API 36), debug APK | `adb` plus the WebView debugger | H4 walk reminders: add a reminder two minutes ahead, wait, tap **Start walk**, reboot | Seven weekly exact alarms scheduled (`exactAllowReason=permission`); the reminder rang on time on channel `walk-reminders` (importance high) with a **Start walk** action; tapping it opened `/walk/free`; after a reboot all seven alarms were back (`quality/screenshots/H4/`) | 30 Dec |
| **Android phone, APK** | Real device | `/debug`, full walk outdoors, report, complaint | **Pending:** needs the domain and the release APK pointed at it | |
| **Android phone, APK, screen off** | Real device, phone locked in a pocket for 10 minutes | Story plays on, steps count, a stop pauses it, a voice answer is heard, the notification goes when the walk ends | **Pending:** card A4 | |
| **Android phone, APK, reminders** | Real device, phone locked | A reminder at a set time rings with sound on a locked phone; a 10-minute free walk adds to today, the streak and km | **Pending:** H4/H5 on a real phone | |
| **Android phone, Chrome** | Real device, public HTTPS link | `/debug`, full walk | **Pending:** needs the domain | |
| **iPhone, Safari** | Real device, public HTTPS link | `/debug` (motion prompt must come from a tap), desk demo | **Pending:** needs the domain | |
| **Laptop, Firefox and Safari** | Public link | Desk demo, map | **Pending** | |

## What a real-device pass must show

1. `/debug`: motion at 20 Hz or more and steps counting while walking; the microphone meter moving; GPS
   at 50 m or better outdoors.
2. A full walk outdoors: pauses at a stop, voice answers understood, tap fallback when offline.
3. Review: pin moves, confirm, complaint in Hindi and English.
4. Kill the app mid-walk and reopen: the walk resumes (D5/D8).
