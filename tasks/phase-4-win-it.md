# Phase 4: Win it (28 Dec 13:00 → 29 Dec 20:00 IST)

**Fix-only after the freeze.** No new features. Every bug has one owner. **Submit by 29 Dec 20:00**, four hours before Sarvam closes at 30 Dec 00:00.

---

### W1 · Final polish on real phones (U6)
- **Lane:** E · **Owner:** P2 · **Status:** TODO
- **Needs:** Gate 3
- **Writes in:** `app/src/ui/`, `app/src/screens/`
- **Requirements:** U6, BRD "Rules for every screen"
- **Steps:** check every screen and state on Android (app + Chrome), iPhone (Safari) and a laptop, looking for overlaps, jumps, cut-off text, slow screens, taps slower than 100 ms, contrast and reduced motion.
- **Done when:** no visual defects remain open.
- **Verify:** screenshots in `quality/screenshots/W1/` and the device checklist in `quality/devices/`

### W2 · Five-person quality gate
- **Lane:** G · **Owner:** P1 · **Status:** TODO
- **Needs:** Gate 3
- **Writes in:** `quality/user-tests/`
- **Steps:** 5 people who haven't seen the app use it; record the results against the BRD quality gate (look and feel 8/10 or higher for 4 of 5, starts unaided for 4 of 5, wants the next case for 4 of 5, nobody thinks the listening state is frozen).
- **Done when:** results are recorded honestly. Failed checks become W3 bugs.
- **Verify:** `quality/user-tests/results.md`

### W3 · Fix-only bug list
- **Lane:** all · **Owner:** P1 + P2 · **Status:** TODO
- **Needs:** W1, W2 findings
- **Writes in:** the owning lane's folders
- **Steps:** list the bugs in `quality/bugs.md`, one owner each, and commit as `W3-<n>: <fix>`. Fix failed quality checks before anything else.
- **Done when:** no open P0 bugs.

### W4 · Film the 90-second video
- **Lane:** F · **Owner:** P2 · **Status:** TODO
- **Needs:** Gate 3 (filming can run alongside the fixes, using a separate copy)
- **Writes in:** `story/video/`
- **Steps:** follow the shot list in the BRD "90-second video"; one take on a real street where possible; captions; upload publicly; put the link in the README.
- **Done when:** the video is public, with captions.

### W5 · Clean-device and privacy check
- **Lane:** G · **Owner:** P1 · **Status:** BLOCKED: secrets, privacy note and APK download done (quality/privacy-check-2026-12-27.md); waiting for people to try real devices
- **Needs:** W3
- **Writes in:** `quality/`
- **Steps:** the public link in a private window on Android, iPhone and a laptop; the APK on a clean phone; the desk demo with every permission denied; no secret in git history, web files or the APK (`gitleaks detect --log-opts="--all"`); the privacy note matches what the app actually does.
- **Done when:** every item in the BRD submission checklist is ticked.

### W6 · Tag and submit
- **Lane:** K · **Owner:** P1 · **Status:** TODO
- **Needs:** W4, W5
- **Steps:** `git tag v1.0.0 && git push origin v1.0.0`; fill in the Sarvam submission form (from Discord) with every teammate, the problem statement, the track (confirm the name), the repo, the live link, the APK link and the video; a final leaderboard update and social post.
- **Done when:** submitted by **29 Dec 20:00 IST**.

---

## Drown pass (review of 27 Dec: "Walk the Plot: making players drown in it")

Split in Crossroom on 27 Dec. Seat A = Vinay's side, seat B = Vineet's side. Vinay agreed to DR6 to DR10 on 27 Dec.

| ID | Task | Owner | Status |
| --- | --- | --- | --- |
| DR1 | English language wall: a real English desk demo | Seat A | DONE (8ff6a72, with S1) |
| DR2 | Honest silent answer: "Sample answer playing" in the desk demo, 11 languages | Seat B | DONE (acc07e0) |
| DR3 | Clear walking screen: street, one subtitle line, small Pause; numbers at the ending | Seat B | DONE (c84eb56) |
| DR4 | Sound world: traffic, murmur, footsteps on cadence, scooter, chai glasses, cooker; ducks under Tara, silent while listening, one bell after a stop | Seat B | DONE (26565ab) |
| DR5 | Link preview: og and twitter tags, 1200x630 image | Seat B | DONE (d7b6bd9) |
| DR6 | Cold open on a dark street with a bell that cuts off | Seat A | DONE (c41da7f, S2) |
| DR7 | The answer changes the world: pothole with the thela's wheel track; Tara's echo of the walker's words | Seat B | DONE (ac30598) |
| DR8 | Clues as objects in Tara's notebook and on the poster | Seat B | DONE (b9b4251, eb305c1, f4f130a), on in the clue screen with S2 |
| DR9 | Accusation "Kisne kiya?" before the receipt, 3 suspects, Tara answers; 11 languages | Seat B (screen, voices), Seat A (wiring, 30 s limit) | DONE (5a73f1b, fda5896, ef7c374; on in c41da7f) |
| DR10 | Share poster "Case Closed" with the walker's own words, objects and walk; bell and lamps ending | Seat B (poster), Seat A (ending) | DONE (a0820d9, eb305c1; on and ending in c41da7f) |
| DR11 | Real-street test with a phone | People | TODO (27 Dec evening) |
| DR12 | Re-run the release gate (local and live) and re-record the video | Seat B | Local DONE (39/39 manual, ZAP 0 fail, load 0% failed: `quality/security/release-gate.md`); live and video after Vinay's deploy |
| DR13 | Painted art for all four looks, or none | People | Optional |

Spend for DR voice and text lines: `story/drown/spend.json` (cap ₹40), separate from the S1 ledger.

## Daily, both people (26, 27, 28, 29 Dec)

- [ ] Real progress pushed to the public repo (points are given per commit day)
- [ ] Leaderboard update before midnight (email registered on Luma)
- [ ] 1–2 good social clips: @SarvamAI @SarvamForDevs #SarvamYearEndHackathon
- [ ] Same team name everywhere
- [ ] Check Discord for the final submission rules and the track name
- [ ] Product feedback form (+10 points, once)

### W3-7 · About page, stronger terms and a warning about sensitive details
- **Lane:** W · **Status:** DONE (this commit)
- **Needs:** W3-6
- **Writes in:** `docs/about.md`, `docs/legal/`, `app/scripts/legal-pages.mjs`, `app/public/`, `app/src/screens/`, `app/src/i18n/`
- **Steps:** `/about.html`; terms with the risks a walker accepts and the limits of our responsibility; advice in the terms, the privacy policy and before each walk not to share sensitive details
- **Done when:** the pages are live and linked from the start screen
- **Verify:** `node app/scripts/legal-pages.mjs`; `cd app && pnpm test && pnpm test:e2e`
