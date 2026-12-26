# Phase 1: Prove it (26 Dec 16:00 → 27 Dec 09:00 IST)

**Gate 1 (27 Dec 09:00):** on a real street, in the browser **and** the debug APK, the story pauses when the walker stops, and a spoken "gadda hai" is understood as POTHOLE. Join A1, C1, C2, D1 and D3 for this.

All cards below run **in parallel** once K1 and K2 are on `main`. Agents may run overnight; each card's Verify must pass without a person present.

---

### A1 · VPS deploy with HTTPS, and the Android debug app
> **Hosting order:** the web app goes on **Vercel first** (set up in K1). Its `*.vercel.app` HTTPS link is the public link for Gate 1 sensor tests. The VPS steps below run **once the subdomain is supplied**. Where the API runs before then is an **open question** (see the technical solution). Keep the app's API base configurable (`VITE_API_BASE`) so either answer works without code changes.
- **Lane:** A · **Owner:** P1 · **Status:** BLOCKED: VPS subdomain and GitHub production secrets from the user (web app is on Vercel meanwhile)
- **Needs:** K1. **Person input:** the subdomain (DNS A record pointing at the VPS), SSH access, and the GitHub environment secrets below set on the `walk_the_plot` repo
- **Writes in:** `ops/`, `app/android/`
- **Requirements:** T1, X1, X2
- **Steps (mirror `~/barrack/projects/mdify/mdify-repo/.github/workflows/deploy-backend.yml`):**
  1. `.github/workflows/deploy.yml`, triggered on push to `main` (paths `server/**`, `app/**`, `story/packs/**`, `ops/**`) and `workflow_dispatch`. Job **build**: log in to GHCR with `GITHUB_TOKEN`, then buildx-push `ghcr.io/<owner>/walk-the-plot-server` and `ghcr.io/<owner>/walk-the-plot-web` tagged `latest` and `${{ github.sha }}`, with the gha cache. `<owner>` is the lower-case `github.repository_owner`.
  2. Job **deploy** (`environment: production`): `appleboy/scp-action` copies `ops/compose.prod.yaml` to `~/walk-the-plot` on the VPS; `appleboy/ssh-action` writes `.env.prod` from secrets (`chmod 600`), logs in to GHCR with `GIT_TOKEN_DEPLOY`, pulls, runs `docker compose -f compose.prod.yaml up -d`, prunes images, then polls `http://127.0.0.1:${WEB_PORT}/api/v1/health` (18 tries, 15 s apart) and prints logs if it fails.
  3. Secrets in the `production` environment: `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `VPS_PORT`, `GIT_TOKEN_DEPLOY`, `SARVAM_API_KEY`, `DB_PASSWORD`, `DOMAIN`, `WEB_PORT` (default 8090; it must not clash with mdify's 8000).
  4. Host nginx: `ops/nginx/walk-the-plot.conf`, a server block for `$DOMAIN` that proxies to `127.0.0.1:$WEB_PORT` with `client_max_body_size 2m`, `X-Forwarded-*` headers and HSTS. Install it once with `sudo certbot --nginx -d $DOMAIN`. Document the one-time steps in `ops/README.md`. Don't touch mdify's config.
  5. Rollback: `ops/rollback.sh <sha>` pins both images to a previous SHA tag.
  6. CORS allows exactly `https://$DOMAIN`, the Vercel production URL, and `https://localhost` (Capacitor). Debug APK pointed at `https://$DOMAIN` (`server.androidScheme: https`). A `/debug` page shows motion samples, mic level and GPS accuracy.
- **Done when:** the same `/debug` page works on the public HTTPS link and in the debug APK on one Android phone.
- **Verify:** `curl -s https://$DOMAIN/api/v1/health`; install `app-debug.apk`, open `/debug`, and see live motion, mic and GPS.

### B1 · Walk and StreetReport domain rules
- **Lane:** B · **Owner:** P1 · **Status:** CLAIMED by P1/Claude Code on P1 laptop at 26 Dec 14:01 IST · report side DONE (this commit)
- **Needs:** K2
- **Writes in:** `server/src/main/java/com/walktheplot/*/domain/`, matching tests
- **Requirements:** PRD "Domain design"
- **Steps:** value objects (`WalkId`, `ReportId`, `ClientAnswerId`, `BeatId`, `ProblemType`, `Confidence`, `GeoPoint`, `Transcript`, `Finding`, `StepCount`) that check themselves; the `Walk` aggregate (one answer per question, idempotent client answer ID, finished walks reject answers, demo walks create only demo reports); the `StreetReport` aggregate (DRAFT → CONFIRMED/DELETED, confirmation needs a type and location, demo or unconfirmed reports are never public, deleting erases location and note); events `AnswerAccepted`, `WalkFinished`, `ReportConfirmed`.
- **First failing tests:** a finished walk rejects a new answer; an unconfirmed or demo report can never become public.
- **Done when:** domain tests pass without Spring, branch coverage is 90% or more, and ArchUnit is green.
- **Verify:** `cd server && ./mvnw -B test -Dtest='*Domain*,*Arch*'`

### B2 · SubmitAnswer use case with fake ports
- **Lane:** B · **Owner:** P1 · **Status:** DONE (this commit)
- **Needs:** K2 (B1 may land in parallel; the same agent may do B1 then B2)
- **Writes in:** `server/src/main/java/com/walktheplot/*/application/`, tests, `server/src/test/**/fakes/`
- **Requirements:** S4, S5, S6, PRD "Voice pipeline"
- **Steps:** ports `SpeechToText`, `ProblemClassifier`, `AnswerEvaluator`, `WalkRepository`, `ReportRepository`, `UsageBudget`, `Clock`; use cases `StartWalk`, `SubmitAnswer` (voice + tap), `FinishWalk`; idempotency by `clientAnswerId`; tap beats late voice; UNCLEAR → retry once → NEEDS_TAP; 4.5 s overall budget; no transaction held during Sarvam calls; in-memory fakes for every port.
- **First failing tests:** the same client answer ID returns the same result and creates no second report; a tap accepted first beats a late voice result.
- **Done when:** every outcome (PROBLEM, CLEAR, UNCLEAR, NEEDS_TAP, STOP) and the duplicate cases pass.
- **Verify:** `cd server && ./mvnw -B test -Dtest='*SubmitAnswer*,*StartWalk*,*FinishWalk*'`

### C1 · Saaras speech-to-text adapter
- **Lane:** C · **Owner:** P1 · **Status:** CLAIMED by P1/Claude Code on P1 laptop at 26 Dec 14:01 IST
- **Needs:** K2
- **Writes in:** `server/src/main/java/com/walktheplot/understanding/adapter/out/sarvam/speech/`, tests
- **Requirements:** S4, PRD "Sarvam adapters"
- **Steps:** check the current docs first. `POST https://api.sarvam.ai/speech-to-text`, multipart `file`, `model=saaras:v4`, `mode=codemix`, `language_code=hi-IN` (or `unknown`), `keyterms` (gadda, kachra, streetlight, khamba, batti, naali, …), `api-subscription-key` header. Map 400/402/403/429/5xx and timeouts to our own errors. Never log the audio or the transcript.
- **Done when:** a real clip from `quality/answers/` returns text (live test behind `-Plive`), and WireMock tests cover the success path, every error and the timeout.
- **Verify:** `cd server && ./mvnw -B test -Dtest='*Saaras*'` and `./mvnw -B test -Plive -Dtest='*SaarasLive*'` (needs `.env`)

### C2 · Prism adapter and decision rules
- **Lane:** C · **Owner:** P1 · **Status:** CLAIMED by P1/Claude Code on P1 laptop at 26 Dec 14:01 IST
- **Needs:** K2
- **Writes in:** `server/src/main/java/com/walktheplot/understanding/adapter/out/sarvam/decision/`, `.../understanding/domain/` (DecisionPolicy), tests
- **Requirements:** S4, S5, R1, PRD "Prism request" and "Decision order"
- **Steps:** `POST https://api.sarvam.ai/v2/systemone`, `model: sarvam-prism`, state `{question, answer}`, questions `pothole`/`garbage`/`streetlight` (`noul`) + `overall` (`choice`: problem/clear/unclear/stop). Use only the keys `type`, `instructions` and `criteria` (anything else returns 422). Parse `answers.<id>.noul` and `choice/probabilities`. `DecisionPolicy` with thresholds 0.75 and 0.45 taken from config. If Prism fails, fall back to keyword matching that handles negation ("nahi", "theek", "kal").
- **First failing tests:** "gadda nahi hai" creates no pothole; "bada gadda hai, light bhi band hai" creates two findings.
- **Done when:** decision tests pass at 90% branch coverage or more, and the adapter's WireMock tests pass.
- **Verify:** `cd server && ./mvnw -B test -Dtest='*Prism*,*DecisionPolicy*,*Keyword*'`

### D1 · Step detector and motion adapter
- **Lane:** D · **Owner:** P2 · **Status:** CLAIMED by Vinay/seat-a on linux at 2026-12-26 13:55 IST
- **Needs:** K1
- **Writes in:** `app/src/walk/steps/`, `app/src/platform/motion/`, `quality/sensors/` (recordings)
- **Requirements:** W2, W3, X2, T2
- **Steps:** a `StepDetector` (magnitude-based, from the PRD) in pure TS; a `MotionSource` port, implemented with web `DeviceMotionEvent` (with iOS `requestPermission` from a tap) and in the Capacitor webview; a sensor recorder on the `/debug` page that exports JSON; tests that replay the recordings.
- **First failing test:** a stopped walker is detected after 4 seconds.
- **Done when:** recorded walks (hand, pocket) pass, plus one real phone.
- **Verify:** `cd app && pnpm test -- steps`

### D2 · Walk state machine
- **Lane:** D · **Owner:** P2 · **Status:** DONE (this commit)
- **Needs:** K2
- **Writes in:** `app/src/walk/state/`
- **Requirements:** BRD "Walk states and rules", PRD "State machine"
- **Steps:** pure `next(state, event) → {state, effects}` with the states READY, PLAYING, STOPPED, ASKING, LISTENING, THINKING, TAP_ANSWER, PAUSED, ENDING. Effects: PLAY_AUDIO, PAUSE_AUDIO, PLAY_STOP_LINE, START_RECORDING, STOP_RECORDING, SEND_ANSWER, SHOW_TAPS, SAVE_PROGRESS, OPEN_REVIEW. Timers come in as events. Answer sequence numbers. One stop line per stop. A 5 s speech timeout opens taps. Duplicate events are ignored.
- **First failing test:** a late answer for Q1 can't affect Q2.
- **Done when:** every allowed and blocked transition is tested, with 90% branch coverage or more.
- **Verify:** `cd app && pnpm test -- state --coverage`

### D3 · Recorder with chime, silence stop and 12 s limit
- **Lane:** D · **Owner:** P2 · **Status:** CLAIMED by Vinay/seat-a on linux at 2026-12-26 14:00 IST
- **Needs:** K1
- **Writes in:** `app/src/platform/audio/`
- **Requirements:** S2, S3, X2
- **Steps:** a `Recorder` port; MediaRecorder with format negotiation (WebM/Opus, then MP4, then OGG); an AnalyserNode for the level meter and for stopping after 1.5 s of silence; a hard stop at 12 s; tap to finish; audio unlocked from the Start tap; the mic opens only after the chime ends. An `AudioPlayer` port for beats.
- **Done when:** clips recorded in the browser and in the Android app play back, and none is longer than 12 s.
- **Verify:** `cd app && pnpm test -- audio`, then a manual check on the `/debug` page in both builds

### E1 · Shared components and the moving lane
- **Lane:** E · **Owner:** P2 · **Status:** CLAIMED by Vinay/seat-a on linux at 2026-12-26 14:00 IST
- **Needs:** K3
- **Writes in:** `app/src/ui/`
- **Requirements:** U2, U3
- **Steps:** Button (56 px or taller, primary/secondary/danger, pressed and disabled states), Caption bar, Lamp level meter, Case card, Toast, Sheet, Icon set; the `<Lane walking={bool} />` parallax lane driven by step events, with lamps that can glow or go dark and reduced-motion support; a 60 fps check on a mid-range Android phone.
- **Done when:** the lane starts and stops with a prop, and respects reduced motion. No one-off styles.
- **Verify:** `cd app && pnpm test -- ui`; screenshots in `quality/screenshots/E1/`

### E2 · Welcome, Permissions and Walk screens
- **Lane:** E · **Owner:** P2 · **Status:** TODO
- **Needs:** K3 (and E1; the same agent can do E1 then E2)
- **Writes in:** `app/src/screens/welcome/`, `app/src/screens/permissions/`, `app/src/screens/walk/`
- **Requirements:** U4, W1, W2, W6, BRD "Main journey" steps 1–4
- **Steps:** Welcome (the lane lights up; the promise; Start walking; Try at your desk); Permissions (Tara asks for motion, mic and location in character, each with a fallback); Safety check ("Traffic pehle, Tara baad mein"); Walk (lane, captions, Pause, End). Design every state against MSW mocks: loading, denied, offline, error.
- **Done when:** all states work with mocked data at 360 px and on a laptop.
- **Verify:** `cd app && pnpm dev:mock`; `pnpm test:e2e -- welcome`; screenshots in `quality/screenshots/E2/`

### F1 · Final script and three Tara voice samples
- **Lane:** F · **Owner:** P2 · **Status:** CLAIMED by Vinay/seat-a on linux at 2026-12-26 13:34 IST
- **Needs:** none (can start in Wave 0)
- **Writes in:** `story/`
- **Requirements:** T4, BRD "Story: Case 1, Gayab Ghanti" and "Voice and writing rules"
- **Steps:** write `story/script/gayab-ghanti.md`: beats B1–B7, Q1–Q3, 3 versions of each clue × 4 clue keys × 3 questions, 5 or more "Ruk kyun gaye?" lines, 4 or more thinking fillers, the safety line, re-ask lines, a 90 s desk-demo cut with one question, everyday Hinglish, sentences under 15 words. `story/tools/tts.mjs` (or Java) calls Bulbul `bulbul:v4-flash` with the key from `.env` (never committed) to make 3 voice samples of B1 with different `_hi_` or `_enhi_` speakers.
- **Done when:** a Hindi speaker approves the script and picks Tara's voice. Record the speaker ID in `story/README.md`.
- **Verify:** `node story/tools/tts.mjs --sample B1` creates 3 playable files in `story/samples/` (gitignored if large)

### G1 · 30 labelled answers and security scans in CI
- **Lane:** G · **Owner:** P1 · **Status:** DONE (this commit). Synthetic clips only; real teammate recordings still needed (quality/answers/README.md). CI scan jobs wait for the workflow scope (quality/ci-additions.md)
- **Needs:** K1
- **Writes in:** `quality/answers/`, `.github/workflows/`
- **Requirements:** T8, S4, S5
- **Steps:** record 30 or more short clips (consenting teammates only, with street noise) into `quality/answers/audio/`, which is gitignored and shared privately because the repo is public. Label them in `quality/answers/labels.csv` (file, transcript, expected outcome, expected types). Include negatives ("gadda nahi hai", "light theek hai", "kal kachra tha"), two-problem answers, English-only, pure Hindi, "ruk jao / band karo", and prompt-injection text. Check that gitleaks, semgrep and trivy run in CI.
- **Done when:** the set covers noise, negatives and two-problem answers, and CI scans are green.
- **Verify:** `wc -l quality/answers/labels.csv`; the CI run is green
