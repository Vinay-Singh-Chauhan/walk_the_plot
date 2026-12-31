# Phase 5: habits, records and accounts

After the hackathon. Walk the Plot becomes a daily walking habit: reminders, nudges, streaks, distance and per-day records, then an optional Google account that backs them up.

## Decisions

| Topic | Decision |
| --- | --- |
| What counts | Any walk in the app: story walks and a new **Free walk** (street and ambience, no story). Steps count only while an app walk runs. No all-day step counting |
| Walk day | At least **10 active walking minutes** on one local calendar day, summed across walks |
| Streak | Consecutive walk days ending today or yesterday. Today not yet walked doesn't break it until midnight. No freezes |
| Distance | Steps × stride. Stride is `height_cm × 0.415`, or 0.70 m with no height. No GPS and no route |
| Reminders | A notification with sound and vibration on chosen days and times, with a **Start walk** action. No full-screen alarm, which Google Play restricts |
| Nudges | Local notifications only (no push server). At most one a day, quiet 21:00 to 07:00 by default, each type can be turned off |
| Platforms | Reminders and nudges on Android. The web shows streaks and records and says reminders need the app |
| Account | Optional Google sign-in. Signed out, everything stays on the phone. Signed in, daily totals and solved cases are backed up and synced. Deletion in the app and on the web |

## Order

H0, H1 and H7 can start together. Then H2, H3, H4 and H6, then H5 and H8, then H9 and H10. Reminders and nudges (H1 to H5) ship without waiting for accounts.

**Needs a person:** agreeing the contract change (H0), creating the Google OAuth client IDs, the Play Data safety form, and deploys.

---

### H0 · Docs and contract for accounts and daily records
- **Lane:** K · **Status:** DONE (this commit); both people agreed on 31 December 2026
- **Needs:** none
- **Writes in:** `docs/brd/`, `docs/prd/`, `contracts/`, `app/src/api/`
- **Steps:** add this phase to the product requirements and technical solution; add `/auth/google`, `/auth/logout`, `/me`, `/me/days`, `/me/summary`, `/me/progress` to `contracts/openapi.yaml`; regenerate types and mocks in the same commit
- **Done when:** both people approve; contract tests pass
- **Verify:** `cd contracts && pnpm test && cd ../app && pnpm gen:api && pnpm build`

### H1 · Activity core: distance, daily ledger, streaks, records, milestones
- **Lane:** D · **Status:** DONE (this commit)
- **Needs:** none
- **Writes in:** `app/src/activity/`
- **Steps:** pure, test-first functions for stride and distance, a per-day ledger that splits walks across midnight, current and best streak, totals and personal bests, and milestones; a local store for days (IndexedDB) and activity settings (localStorage), with an in-memory fallback
- **Done when:** every rule above has a test; nothing here imports React or the network
- **Verify:** `cd app && pnpm test && pnpm lint && npx tsc -b`

### H2 · Count story walks in the daily ledger
- **Lane:** D · **Status:** DONE (this commit)
- **Needs:** H1
- **Writes in:** `app/src/walk/controller/`, `app/src/app/`
- **Steps:** on each progress save and at the end of a walk, add the steps and active seconds since the last save to today; count one walk per walk; count a solved case on the day it is solved
- **Done when:** a story walk run on sample data adds its steps and minutes to today, once, even after resume
- **Verify:** `cd app && pnpm test && pnpm test:e2e`

### H3 · Free walk
- **Lane:** E · **Status:** DONE (this commit)
- **Needs:** H1
- **Writes in:** `app/src/screens/free-walk/`, `app/src/app/`, `app/src/i18n/`
- **Steps:** a route with the painted street, the street sounds, live steps, minutes and km, and today's progress to 10 minutes; motion or the Walk/Stop switch; no story, mic or server walk; Pause and End; Android keeps going with the screen off
- **Done when:** a free walk with the switch adds to today; every state designed; screenshots at 360 px, a large phone and a laptop
- **Verify:** `cd app && pnpm test && pnpm test:e2e`

### H4 · Walk reminders on Android
- **Lane:** A · **Status:** DONE (this commit)
- **Needs:** H1
- **Writes in:** `app/src/platform/notify/`, `app/android/`, `app/src/screens/profile/`
- **Steps:** a `Notifier` port with Android, web (no-op) and fake versions; weekly reminders at chosen times and days with sound and vibration; **Start walk** opens Free walk; ask for notification permission only when a reminder is turned on; say when exact timing isn't allowed
- **Done when:** on an emulator a reminder set two minutes ahead fires, survives a reboot and opens Free walk
- **Verify:** `cd app && pnpm test`; emulator check recorded in `quality/devices/`

### H5 · Regular notifications
- **Lane:** D · **Status:** DONE (this commit)
- **Needs:** H1, H4
- **Writes in:** `app/src/activity/`, `app/src/i18n/`
- **Steps:** a pure scheduler for streak at risk (19:00, streak of 2 or more, not walked today), the weekly summary (Sunday 18:00), a new case waiting (next morning) and milestones; one a day, quiet hours, a toggle per type; texts in all 11 languages; reschedule on app open, walk end and settings change
- **Done when:** scheduler tests cover quiet hours, one a day and rescheduling twice giving the same set
- **Verify:** `cd app && pnpm test`

### H6 · Profile and records screen
- **Lane:** E · **Status:** DONE (this commit)
- **Needs:** H1
- **Writes in:** `app/src/screens/profile/`, `app/src/app/`, `app/src/i18n/`
- **Steps:** today, streak and the last 7 days, totals and personal bests, the last 30 days, settings (height, reminders, nudges, quiet hours, language, look), and clear data on this phone; empty, loading and offline states
- **Done when:** screenshots at 360 px, a large phone and a laptop; contrast and 56 px buttons checked
- **Verify:** `cd app && pnpm test && pnpm test:e2e`

### H7 · Server accounts
- **Lane:** B · **Status:** DONE (this commit). The GitHub variable `GOOGLE_CLIENT_ID` turned it on for the live server on 31 Dec, for testing
- **Needs:** H0
- **Writes in:** `server/src/main/java/com/walktheplot/account/`, `server/src/main/resources/db/migration/`
- **Steps:** allow `X-Account-Token` and the `PUT` and `DELETE` methods in CORS, and keep the token out of logs; verify Google ID tokens (signature, issuer, audience, expiry); create the account by Google `sub`; issue an opaque session token stored hashed; `/me`, `PATCH /me`, `/auth/logout`, `DELETE /me`; rate limits; ArchUnit rules for the new module
- **Done when:** a fake key set proves bad signatures, wrong audiences and expired tokens are refused; deletion removes everything
- **Verify:** `cd server && ./mvnw -B verify`

### H8 · Server daily records and progress sync
- **Lane:** B · **Status:** DONE (this commit)
- **Needs:** H7
- **Writes in:** `server/src/main/java/com/walktheplot/account/`, migrations
- **Steps:** per-device, per-day records that only grow; sums across devices; summary with the same streak rules as H1; solved cases as a union; sanity limits
- **Done when:** repeated uploads change nothing; two devices on one day add up
- **Verify:** `cd server && ./mvnw -B verify`

### H9 · Google sign-in and sync in the app
- **Lane:** E · **Status:** DONE on mocks (this commit); hidden in the public site and app until the GitHub variable `SHOW_GOOGLE_SIGN_IN` is `true`, which waits for H10, and the real-phone check waits for a person
- **Needs:** H6, H8, Google OAuth client IDs from a person
- **Writes in:** `app/src/account/`, `app/src/screens/profile/`, `app/android/`
- **Steps:** Sign in with Google on Android and the web; upload local days and solved cases, then pull the merged result; push changes after walks and on app open; sign out keeps local data; delete account
- **Done when:** sign-in, sync, sign-out and deletion pass on mocks and on one real phone
- **Verify:** `cd app && pnpm test && pnpm test:e2e`

### H10 · Privacy, deletion page and release
- **Lane:** W · **Status:** TODO (the page `/delete-account` is built and hidden with the rest of the accounts; the on-device record and notifications are in the privacy policy already; the account parts are drafted in `docs/legal/privacy-policy-with-accounts-draft.md` and wait for H9 and a person's approval)
- **Needs:** H9
- **Writes in:** `docs/legal/`, `app/src/screens/`
- **Steps:** privacy policy for account data, daily totals and height; a web page to delete an account; Play Data safety form (person); release and a real-phone check
- **Done when:** a person has approved the policy and the store listing
- **Verify:** `node app/scripts/legal-pages.mjs`; real-phone checklist
