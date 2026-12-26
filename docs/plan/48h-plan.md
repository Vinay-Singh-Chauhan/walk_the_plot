# Walk the Plot: 48-hour build plan

Dec 26, 2026 · All times are IST.

**Build window: 26 Dec 13:00 → 28 Dec 13:00 (feature freeze).** Then a buffer for street tests, polish, video and submission. **Submit by 29 Dec 20:00.** Sarvam closes submissions at 30 Dec 00:00.

Product: [product requirements](../brd/product-requirements.md) · Engineering: [technical solution](../prd/technical-solution.md) · Rules for agents: [AGENT.md](../../AGENT.md) · Task cards: [tasks/](../../tasks/README.md)

## 1. Goal in one line

A judge opens a public HTTPS link (or installs the APK), walks or uses desk mode, hears Inspector Tara, answers by voice in Hinglish, and sees one sentence move the story *and* create a reviewed street report. The whole thing is polished, with no dead ends.

## 2. Team and lanes

Two people. Each runs **3–4 agents at once**, with **at most one agent per lane**. Each lane owns its folders, so agents rarely touch the same files.

| Person | Lanes | Folders owned |
| --- | --- | --- |
| **Person 1: Backend and AI** | A Platform, B Server, C Voice AI, G Quality | `ops/`, `server/`, `quality/`, `.github/` |
| **Person 2: App, UI and Story** | D Walk, E UI, F Story | `app/`, `story/` |
| Shared (both agree before changing) | K Contracts | `contracts/`, `docs/` |

If the critical path slips, move agents off A, F or G and onto it.

## 3. Calendar

| Wave | Window | Cards, all run in parallel once their "Needs" are done | Gate at the end |
| --- | --- | --- | --- |
| **0 Foundation** | 26 Dec 13:00 → 16:00 | K0 plan commit (first) → **K1** scaffold + CI + Compose · **K2** contracts · **K3** tokens + Walk screen mock · **F1** script draft starts | 16:00: both people review K2 together |
| **1 Prove it** | 26 Dec 16:00 → 27 Dec 09:00 (agents keep working overnight) | A1 · B1 · B2 · C1 · C2 · D1 · D2 · D3 · E1 · E2 · F1 · G1 | **Gate 1, 27 Dec 09:00:** on a real street, in the browser and the APK, the story pauses on a stop and "gadda hai" is understood |
| **2 Full story** | 27 Dec 09:00 → 21:00 | A2 · B3 · B4 · C3 · C4 · D4 · D5 · E3 · F2 · G2 | **Gate 2, 27 Dec 21:00:** a teammate finishes the full 10-minute walk without help |
| **3 Full product** | 27 Dec 21:00 → 28 Dec 13:00 | A3 · B5 · B6 (P1, only if on track) · C5 · D6 · E4 · F3 · G3 | **Gate 3, 28 Dec 13:00: FEATURE FREEZE** |
| **4 Win it** | 28 Dec 13:00 → 29 Dec 20:00 | W1 polish (U6) · W2 five-person gate · W3 fix-only · W4 video · W5 clean-device check · W6 tag + submit | **Submitted by 29 Dec 20:00** |

### Sync check-ins

27 Dec 09:00 · 15:00 · 21:00 and 28 Dec 09:00 · 13:00. At each one:
1. Both people pull `main` and one person runs the real walk, in the browser and the APK.
2. Review the commits since the last sync, skimming for contract drift, secrets and AI attribution.
3. Update the card statuses, re-balance agents and re-check the cut list.

### Daily, before midnight

- Leaderboard update, using the email registered on Luma. Reviews take about 3 hours, and nothing is reviewed from 00:00 to 08:00.
- 1–2 good social clips tagging @SarvamAI and @SarvamForDevs with #SarvamYearEndHackathon.
- Real progress pushed to the public repo. Points are given per commit day and per Sarvam product used in public code.

## 4. Dependency graph

```text
K0 ─┬─ K1 ─┬─ A1 ─ A2 ─ A3
    │      ├─ D1 ──────────┐
    │      ├─ D3           │
    │      └─ G1 ─ G2 ─ G3 │
    ├─ K2 ─┬─ B1 ─ B3 ─┬─ B5
    │      ├─ B2 ─ B4 ─┴─ B6 (P1)
    │      ├─ C1 ┬─ C4 ─ C5
    │      ├─ C2 ┘
    │      ├─ C3 ─────── (B5)
    │      └─ D2 ─┬─ D4 ─ D6
    │             └─ D5
    ├─ K3 ─ E1 ─┬─ E2
    │           ├─ E3
    │           └─ E4
    └─ F1 ─ F2 ─ F3
```

**Critical path:** K2 → D1 + D2 → C1 + C2 → B2 → B4 → D4 → full walk (Gate 2) → D6 desk demo → submission.

## 5. Parallel-agent playbook

1. **Wave 0 is the only part that runs in order.** K0 lands first. K1, K2 and K3 then run in parallel, and F1 can start writing the script at the same time. Wave 1 starts when K1 and K2 are on `main`.
2. **Inside a wave, every card whose Needs are on `main` starts at once.** The app develops against MSW mocks generated from K2, and the server against fake Sarvam ports and WireMock. No lane waits on another lane's real code.
3. **One worktree per card:**
   ```bash
   git fetch origin && git worktree add ../wtp-b1 -b b1-domain origin/main
   cd ../wtp-b1 && claude   # paste the card's starter prompt
   ```
   On another machine, clone the repo, copy `.env`, run `scripts/install-hooks.sh`, then do the same.
4. **Claim, build, commit to main.** The full protocol is in [tasks/README.md](../../tasks/README.md).
5. **Suggested starts:**

| When | Person 1 agents | Person 2 agents |
| --- | --- | --- |
| 26 Dec 13:30 | K1, K2 | K3, F1 |
| 26 Dec 16:00 | A1, B1 + B2, C1 + C2, G1 | D1 + D2, D3, E1 → E2, F1 |
| 27 Dec 09:00 | A2, B3 → B4, C3 + C4, G2 | D4, D5, E3, F2 |
| 27 Dec 21:00 | A3, B5 (+B6), C5, G3 | D6, E4, F3 |
| 28 Dec 13:00 | W2, W3, W5 | W1, W3, W4 |

"+" means one agent does both cards in order. "→" means start the second card when the first is done.

## 6. Cut order, if time runs short

1. Neighbour confirmation (R7, R8: already Phase 4)
2. Map clustering
3. Live echo line (S7)
4. Handoff link (B6, X6)
5. Third question (Q3)

**Never cut:** UI quality, desk demo, tap fallback, report review, safety message, the Android APK (P0). If the APK blocks progress for more than 2 hours, finish the web flow first and come back to it.

## 7. Requirement → card map

| Product task (BRD) | Requirement IDs | Cards |
| --- | --- | --- |
| T1 Repo, HTTPS, health | X1 | K1, A1 |
| T2 Walk detector + debug screen | W2, W3, X2 | D1 |
| T3 Record, transcribe, classify one answer | S2, S3, S4, S5 | D3, C1, C2 |
| T4 Final Hindi script | Story section | F1 |
| T5 Story audio | S1 | F2 |
| T6 Story player | S1, W4, W5, W6 | D2, D4 |
| T7 Answer API + fallbacks | S4, S5, S6 | B2, B4, C4 |
| T8 30 labelled answers | S4 | G1, G2 |
| T9 Report drafts | R1, R2, R3, W7, X4 | B3, B5, D5, E4 |
| T10 Map + complaint | R4, R5, R6 | B5, C3, E4 |
| T11 Desk demo | D1, D2, D3, X5 | D6 |
| T12 Street tests | Quality gate | W2, G3 |
| T13 Video, README, submission | — | F3, W4, W6 |
| T14 UI | U1–U6, X3 | K3, E1–E4, W1 |
| T15 Android + handoff | X1, X2, X5–X7 | A1, A3, D6, B6 |
| Echo line (P1) | S7 | C3, B4 |
| Safety, privacy, cost | Safety table | A2, C5, G3 |

## 8. Fixed decisions

| Topic | Decision |
| --- | --- |
| Stack | Java 21 + Spring Boot 4.x (hexagonal modular monolith) + PostgreSQL/Flyway; React + TypeScript + Vite + Capacitor 8 |
| Git | Commit **straight to `main`** when each task is done, with the card ID in the message. **No AI attribution** anywhere |
| Hosting | **Web app on Vercel first** (GitHub integration, root `app/`, deployed right after K1). Later, when the subdomain is supplied: our VPS (shared with mdify), one subdomain serving app and `/api` from one origin; Docker Compose bound to `127.0.0.1`; host nginx + certbot for TLS; GitHub Actions → GHCR → SSH deploy, copying mdify's workflow |
| UI | `hallmark` + `frontend-design` skills; original layered SVG/CSS art; palette and fonts from the BRD |
| Story | Agents draft the script and generate `bulbul:v4-flash` audio; a Hindi speaker approves every clip |
| Android | Signed APK is P0 |
| Cost | ₹150/day Sarvam cap, at most 8 voice answers per walk |
| Secrets | `.env` only (gitignored); the Sarvam key never reaches the browser or the APK |

## 9. Risks for this 48-hour window

| Risk | Early sign | Response |
| --- | --- | --- |
| Contracts change mid-build | Agents edit `contracts/` | Only with both people agreeing; announce in the team chat; regenerate types and mocks in the same commit |
| Agents collide on `main` | Rejected pushes, rebase conflicts | Folder ownership; small commits; `git pull --rebase` before every push |
| Walk detection unreliable | False pauses at Gate 1 | Hand-held demo; tune thresholds with recorded sensor data (D1) |
| Street noise | Fewer than 7 of 10 understood outdoors | Earbud mic, Saaras keyterms, tap fallback |
| Sarvam slow or down | NEEDS_TAP above 25% | Circuit breaker returns taps; story keeps playing (C4, C5) |
| Credits run out | Spend over 80% of the daily cap | Turn off echo lines first; recorded clues always work |
| Android build stalls | No debug APK by Gate 1 | Web flow first; return to the APK within 2 hours |
| Sleep debt | Gate slips | Hand overnight cards to agents with clear Verify commands; people sleep in shifts |
| Track name unknown | — | Confirm on Discord before the 29 Dec submission |
| API host undecided while on Vercel | Gate 1 needs a real answer round-trip | Decide by 26 Dec evening: VPS by IP behind a Vercel rewrite, a managed backend, or mocks until the domain arrives |
