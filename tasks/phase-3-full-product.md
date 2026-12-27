# Phase 3: Full product (27 Dec 21:00 → 28 Dec 13:00 IST)

**Gate 3 (28 Dec 13:00): FEATURE FREEZE.** One walk creates the correct reports, a laptop user finishes the desk demo in 90 s, and the signed APK installs on a clean phone. After this, fixes only.

All cards run **in parallel** once their Needs are `DONE`. B6 is P1: start it only if B5 is done and the critical path is on time.

---

### A3 · Signed Android app and download page
- **Lane:** A · **Owner:** P1 · **Status:** DONE (this commit). Still needs a person: publish with the real domain, wire /download into the app router, clean-phone install (quality/reports/apk-release-2026-12-26.md)
- **Needs:** A1. **Person input:** the release keystore, stored outside the repo
- **Writes in:** `app/android/`, `ops/`, `app/src/screens/download/`
- **Requirements:** X7
- **Steps:** a release build config that reads the keystore path and passwords from env (never committed); minify; backup and cleartext off; network security config allows only our domain; the APK is built in CI (keystore from a GitHub secret, base64) or locally, then served by the `web` container at `https://$DOMAIN/download/walk-the-plot.apk`, with a download page (QR + install steps) in the app's visual style; a script `ops/build-apk.sh`.
- **Done when:** a teammate installs it on a clean Android phone and starts a walk without our help.
- **Verify:** `ops/build-apk.sh && apksigner verify --print-certs app/android/app/build/outputs/apk/release/*.apk`

### B5 · Reports, complaint and map endpoints
- **Lane:** B · **Owner:** P1 · **Status:** DONE (this commit)
- **Needs:** B3, C3
- **Writes in:** `server/**/report/`
- **Requirements:** R1–R6, PRD "Aggregates"
- **Steps:** drafts are created from `AnswerAccepted` in the same transaction; `PATCH /reports/{id}` (edit type, move pin, note, confirm, delete; walker-only; optimistic version → 409); `POST /reports/{id}/complaint` (facts built in code, LineWriter or template, Hindi or English); `GET /reports?bbox=` (CONFIRMED/FIXED, non-demo, at most 200, no token, name, route or exact time; labelled "reported by a walker").
- **Done when:** drafts stay private, confirmed reports appear on the map, and demo reports never do.
- **Verify:** `cd server && ./mvnw -B verify -Dtest='*Report*,*Complaint*,*Map*'`

### B6 · Short-lived handoff link (X6, P1)
- **Lane:** B · **Owner:** P1 · **Status:** DONE (this commit)
- **Needs:** B4
- **Writes in:** `server/**/handoff/`
- **Requirements:** X6
- **Steps:** `POST /walks/{id}/handoff` → one-use code, valid 24 h; `POST /handoffs/redeem` → a token limited to that walk; revoke; limit 10/h/IP.
- **Done when:** it expires, can be revoked, and works once.
- **Verify:** `cd server && ./mvnw -B test -Dtest='*Handoff*'`

### C5 · Daily ₹150 spending cap and failure drill
- **Lane:** C · **Owner:** P1 · **Status:** DONE (this commit)
- **Needs:** C4
- **Writes in:** `server/**/understanding/adapter/out/sarvam/support/`, `quality/drills/`
- **Requirements:** BRD "Cost", "When the cap is reached"
- **Steps:** `SARVAM_DAILY_CAP_INR=150` (resets at IST midnight); alerts in the logs at 50%, 80% and 100%; turn off echo lines first (`FEATURE_ECHO`), keep answer understanding longest; at the cap, return NEEDS_TAP at once. Drill: block Sarvam (bad host or key), the network, mic, motion and location, one at a time, and finish the walk each time.
- **Done when:** the walk finishes with Sarvam blocked. Drill results are written to `quality/drills/<date>.md`.
- **Verify:** `cd server && ./mvnw -B test -Dtest='*SpendCap*'`; the drill report

### D6 · Desk demo and QR handoff
- **Lane:** D · **Owner:** P2 · **Status:** DONE (this commit)
- **Needs:** D4
- **Writes in:** `app/src/demo/`
- **Requirements:** D1, D2, D3, X5
- **Steps:** a demo `MotionSource` (Walk/Stop switch) and a demo `Recorder` (sample voice answer, or the real mic if allowed); a sample street location; the 90 s demo pack with one question; the transcript, clue and report shown side by side; demo walks are flagged `is_demo`; at the end, a QR code (`qrcode`) opens the phone's start screen.
- **Done when:** a laptop user with every permission denied finishes it in 90 s.
- **Verify:** `cd app && pnpm test:e2e -- desk-demo` (Playwright, all permissions denied)

### E4 · Review, Map and laptop layouts
- **Lane:** E · **Owner:** P2 · **Status:** DONE (this commit). Review, complaint and map checked against the local server
- **Needs:** E1
- **Writes in:** `app/src/screens/review/`, `app/src/screens/map/`, `app/src/screens/complaint/`, layout files in `app/src/ui/`
- **Requirements:** U5, R3–R6, W7
- **Steps:** Review (case cards: edit type, drag the pin on a Leaflet map with OSM tiles, delete, confirm; a pin can be placed by hand if location was denied or worse than 50 m); Complaint (editable text, copy, `navigator.share` or Capacitor Share); Map (lamps mark confirmed reports, type, date, share); a wide laptop layout for every screen; empty, loading, error and offline states. Build against mocks, then switch to the real API.
- **Done when:** every state works with mocks and with the real API, matching the visual style.
- **Verify:** `cd app && pnpm test:e2e -- review map`; screenshots in `quality/screenshots/E4/`

### F3 · README, captions and video script
- **Lane:** F · **Owner:** P2 · **Status:** CLAIMED by Vinay/seat-a on linux at 2026-12-26 16:29 IST (draft now; final pass after F2 approvals)
- **Needs:** F2
- **Writes in:** `README.md`, `story/video/`
- **Requirements:** T13, BRD "90-second video", submission checklist
- **Steps:** bring `README.md` up to date with the real commands, the screenshots, the job of each Sarvam product, the architecture, real test results (including failures) and the privacy note (including Sarvam's audio retention, checked in their docs); a video shot list and captions file in `story/video/`.
- **Done when:** a new developer can run the project from the README alone (another agent tries it in a fresh clone).
- **Verify:** fresh clone → follow the README → the app runs

### G3 · VAPT checks, load test and device tests
- **Lane:** G · **Owner:** P1 · **Status:** DONE (this commit; real-device rows wait for the domain, see quality/security/release-gate.md "Open")
- **Needs:** B5, C5, D6
- **Writes in:** `quality/security/`, `quality/load/`, `quality/devices/`
- **Requirements:** PRD "Security and VAPT", "Release gate"
- **Steps:** ZAP baseline against staging; manual checks of ownership (two users), uploads (fake, huge, broken), limits, CORS, injection in note and transcript, and report privacy; APK inspection for secrets, permissions, debug mode and cleartext (`apkanalyzer`, `strings | grep sk_`); a k6 or Gatling load test against our server only, with Sarvam faked; a device matrix (Android, iPhone web, laptop).
- **Done when:** the release gate passes (no Critical or High findings; every Medium has an owner), with evidence in `quality/security/`.
- **Verify:** read `quality/security/release-gate.md`

---

### A4 · Production Android app: final app ID, icons, permissions and pocket walking (X8)
- **Lane:** A + D · **Owner:** P1 · **Status:** BLOCKED: built and unit-tested; signed release APK built; waiting for Vinay to walk with the phone locked in a pocket
- **Needs:** A3, D6. **Person input:** the release signing key on the build machine
- **Writes in:** `app/android/`, `app/capacitor.config.ts`, `app/index.html`, `app/public/` (icons), `app/src/platform/pocket/`, `app/src/walk/controller/`, `app/src/story/`, `app/src/ui/`, `app/src/api/mocks/`, `app/src/app/access.ts`, `app/src/screens/walk/`, `app/src/i18n/`, `ops/`, `quality/reports/`, the background row in `docs/`
- **Requirements:** X8, X2, W2, S2
- **Steps:**
  1. App ID and package `in.stubdevs.wtp`.
  2. Launcher icon (adaptive and themed), splash, notification icon, and a browser favicon, all from the brand bell.
  3. Every permission the app uses is declared, and none that it does not use.
  4. Lyrics-style captions: the spoken line in full, its neighbours softer, one row each.
  5. In the Android app a walk goes on with the screen off and the phone in a pocket: story audio, step detection, voice answers and location. The screen may sleep to save battery. The browser keeps its current behaviour.
- **Done when:** on Android with the screen off, the story keeps playing, steps count, a stop pauses it, and the service ends with the walk. A real-phone pocket walk is recorded in `quality/devices/matrix.md`.
- **Verify:** `cd app && pnpm lint && pnpm test && pnpm build`, then `ops/build-apk.sh` and the screen-off row in `quality/devices/matrix.md`

---

### U7 · Theme mocks (static pictures only)
- **Lane:** E · **Owner:** P2 · **Status:** DONE (this commit)
- **Needs:** K3
- **Writes in:** `docs/design/theme-mocks/`
- **Steps:** Walk, Clue found and Welcome at 360 px in four themes plus a pre-dawn dark mode, on one page beside the current look. No app changes.
- **Done when:** the team can pick a direction from `docs/design/theme-mocks/index.html`.

### U8 · Theme picker: Morning, Dusk, Pre-dawn, Indian comic
- **Lane:** E · **Owner:** P2 · **Status:** DONE (this commit; not yet seen on a real phone)
- **Needs:** U7
- **Writes in:** `app/src/ui/`, `app/src/app/`, `app/src/i18n/`, `app/src/screens/`, `app/e2e/`, `quality/screenshots/U8/`
- **Steps:** turn three of the U7 mocks into real themes that recolour every screen and the moving street; a theme button on Welcome and Walk; keep the choice on the device; Morning (the current look) stays the default.
- **Done when:** every screen is readable in every theme (4.5:1), the choice survives a refresh, and the tests pass.
- **Verify:** `cd app && pnpm lint && pnpm test && pnpm test:e2e`; screenshots in `quality/screenshots/U8/`

### S1 · Five cases in eleven languages, unlocked one by one
- **Lane:** F + E + B · **Owner:** P1 · **Status:** DONE (this commit)
- **Needs:** F2, D6, U8. **Person input:** given 27 Dec by Vinay: five cases, voice spend up to ₹600 in all, the optional `case` field on `POST /walks` (both people agree), a Beta tag on unchecked languages
- **Writes in:** `docs/`, `contracts/`, `story/`, `app/`, `server/`, `quality/screenshots/S1/`
- **Steps:** the doc, then the contract; scripts for Cases 2 to 5; every script and every screen in the 11 languages Bulbul speaks (en, hi, bn, gu, kn, ml, mr, od, pa, ta, te); finishing a case opens the next one, kept on the device; one compact language picker; packs outside Hindi Case 1 load from the server, so the APK stays small.
- **Done when:** a walker can pick any of the 11 languages, play Case 1, and see Case 2 open; every pack passes the schema; the voice spend is recorded and under ₹600.
- **Verify:** `cd app && pnpm lint && pnpm test && pnpm test:e2e && pnpm validate:pack`; `cd server && ./mvnw verify`; screenshots in `quality/screenshots/S1/`

### S2 · Opening scene, suspect question, poster and bell ending
- **Lane:** F · **Owner:** P1 · **Status:** CLAIMED by Vinay/seat-a on linux at 2026-12-27 12:33 IST
- **Needs:** S1, DR9, DR10. **Person input:** given 27 Dec by Vinay: work with the other machine on the new features
- **Writes in:** `app/`, `story/`, `tasks/`, `quality/screenshots/S2/`
- **Steps:** switch on the suspect question in Case 1, and let the story go on by itself when nobody taps (phone in the pocket); add the poster to the closing screen; a short dark opening for first-time visitors, with one bell ring that cuts off; lamps that light one by one at the end, with the bell in Case 1.
- **Done when:** a first visit opens on the scene and one tap leads to Welcome; Case 1 finishes with and without a tap on a suspect; the poster is made from the closing screen; reduced motion shows everything at once.
- **Verify:** `cd app && pnpm lint && pnpm test && pnpm test:e2e`; screenshots in `quality/screenshots/S2/`
