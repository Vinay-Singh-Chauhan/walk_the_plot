# Phase 2: Full story (27 Dec 09:00 → 21:00 IST)

**Gate 2 (27 Dec 21:00):** a teammate who did not build it finishes the full 10-minute walk without help, using the real server and the real Sarvam APIs, on the public link and in the APK.

All cards run **in parallel** once their Needs are `DONE`.

---

### A2 · Request limits, logs, health checks, daily backup
- **Lane:** A · **Owner:** P1 · **Status:** DONE (this commit)
- **Needs:** A1
- **Writes in:** `ops/`, `server/src/main/resources/`, `server/**/bootstrap/`
- **Requirements:** PRD "Starting limits", "Monitoring"
- **Steps:** Bucket4j limits (start walk 30/h/IP, voice 8 per walk and 30/min/IP, map 60/min/IP, handoff redeem 10/h/IP); structured JSON logs with a request ID and **no** audio, transcript, location, token or key; actuator health (liveness + readiness, no Sarvam call); a nightly `pg_dump` with 7-day retention on the VPS (cron that runs `docker compose exec postgres pg_dump` into `~/walk-the-plot/backups`), and one restore practised.
- **Done when:** a restored backup starts correctly, a flood test gets 429s, and a log scan finds no private data.
- **Verify:** `ops/backup.sh && ops/restore.sh <file>` on staging; `cd server && ./mvnw -B test -Dtest='*RateLimit*,*LogRedaction*'`

### B3 · PostgreSQL adapters and Flyway migrations
- **Lane:** B · **Owner:** P1 · **Status:** CLAIMED by P1/Claude Code on P1 laptop at 26 Dec 14:01 IST · walk side (V1, walk repository, retention) DONE (cf165af) · report side DONE (this commit)
- **Needs:** B1
- **Writes in:** `server/**/adapter/out/persistence/`, `server/src/main/resources/db/migration/`
- **Requirements:** PRD "Database"
- **Steps:** `V1__init.sql` from the PRD (walk, answer, report, constraints, partial unique index, public area index); JdbcClient repositories; optimistic `version`; scheduled cleanup (transcripts after 7 days, unfinished walks and unconfirmed drafts after 24 h, deleted reports lose location and note at once).
- **Done when:** Testcontainers tests pass against real PostgreSQL, including two concurrent answers for one question.
- **Verify:** `cd server && ./mvnw -B verify -Dtest='*Jdbc*,*Migration*'`

### B4 · Walk and answer endpoints
- **Lane:** B · **Owner:** P1 · **Status:** DONE (this commit)
- **Needs:** B2 (B3 for real storage; use the in-memory fakes until then)
- **Writes in:** `server/**/adapter/in/web/`
- **Requirements:** W1, S4–S6, PRD "API", "Voice answer request", "Error format"
- **Steps:** `POST /walks` (256-bit token, SHA-256 hash stored), `POST /walks/{id}/answers` (multipart, 1 MB max, real file type checked), `/answers/tap`, `/finish` (idempotent), `/summary`, `GET /walks/{id}/answers/{answerId}/echo` (204 until C3). `X-Walk-Token` checked in every use case. Sarvam trouble → 200 `NEEDS_TAP`. Problem+JSON errors with no stack traces.
- **Done when:** replies match `openapi.yaml` (contract test), and the two-user ownership test passes on every private endpoint.
- **Verify:** `cd server && ./mvnw -B verify -Dtest='*Controller*,*Contract*,*Ownership*'`

### C3 · 105B and Bulbul adapters (echo line and complaint)
- **Lane:** C · **Owner:** P1 · **Status:** DONE (this commit)
- **Needs:** K2
- **Writes in:** `server/**/understanding/adapter/out/sarvam/language/`
- **Requirements:** S7 (P1), R4, BRD "Echo line prompt" and "Complaint prompt"
- **Steps:** check the current docs first. `LineWriter` → `POST /v2/chat/completions`, `sarvam-105b-conversations`, explicit `max_tokens`, `response_format` json_schema where useful; validate the echo (one sentence, 15 words or fewer, no link or phone number) and the complaint (facts only, 90 words or fewer, falls back to a fixed template in Hindi and English). `SpeechSynthesizer` → `POST /text-to-speech`, `model: bulbul:v4-flash`, Tara's speaker, mp3, base64 decoded.
- **Done when:** too-long, empty, late and prompt-injection replies all use the fallbacks.
- **Verify:** `cd server && ./mvnw -B test -Dtest='*LineWriter*,*Bulbul*,*Complaint*'`

### C4 · Timeouts, circuit breakers and spend record
- **Lane:** C · **Owner:** P1 · **Status:** DONE (this commit)
- **Needs:** C1, C2
- **Writes in:** `server/**/understanding/adapter/out/sarvam/support/`
- **Requirements:** PRD "Voice pipeline", "Protecting the walk"
- **Steps:** Resilience4j time limiters (Saaras 2.5 s, Prism 1 s, overall 4.5 s); separate bulkheads for speech, decision and writing; circuit breakers that return taps at once while open; one retry only if 1.5 s or more remain; a `UsageBudget` that records an estimated cost per call in the DB.
- **First failing test:** when Saaras takes 10 s, the server returns NEEDS_TAP within 4.5 s.
- **Done when:** slow or failed Sarvam calls return taps within 5 s.
- **Verify:** `cd server && ./mvnw -B test -Dtest='*Resilience*,*Budget*'`

### D4 · Content-pack player and preloading
- **Lane:** D · **Owner:** P2 · **Status:** DONE (fe18cc6)
- **Needs:** D2
- **Writes in:** `app/src/story/`
- **Requirements:** S1, W4, W5, W6, PRD "Audio"
- **Steps:** load and validate a pack (against the schema); preload the first 3 beats before Start, then stay 2 beats ahead; resume from the same sentence; captions synced; a clue variant chosen per clue key (no immediate repeats); filler while THINKING; screen wake lock; pause on `visibilitychange`, calls and audio focus loss; wire it to the D2 effects and the D1/D3 ports.
- **Done when:** the sample pack plays from start to end in the browser and the APK, both with mocks and with the real server.
- **Verify:** `cd app && pnpm test -- story && pnpm test:e2e -- full-walk-mock`

### D5 · Offline queue and resume
- **Lane:** D · **Owner:** P2 · **Status:** DONE (f774665)
- **Needs:** D2
- **Writes in:** `app/src/offline/`
- **Requirements:** W7, X4, BRD "No network" rule
- **Steps:** IndexedDB (`idb`): pack version, beat, steps and pending taps saved after each completed beat; send pending answers in order with their original IDs; keep the old pack until its walk ends; voice that can't be sent asks for a tap instead.
- **First failing test:** reopening the app resumes from the last completed beat.
- **Done when:** closing mid-walk and reopening, in the browser and the APK, returns to the last completed beat.
- **Verify:** `cd app && pnpm test -- offline`

### D7 · App integration: walk controller and routes
- **Lane:** D · **Owner:** P2 · **Status:** DONE (this commit). Demo and full walk finish on mocks and on the local server with the Sarvam fake. Still open: a real phone, live speech, and a recorded demo answer (the demo recorder sends a tone, not speech)
- **Needs:** D1, D2, D3, D4, D5, D6, E2, E3, E4
- **Writes in:** `app/src/walk/controller/`, `app/src/app/`, `app/src/App.tsx`, `app/src/App.test.tsx`, `app/e2e/`
- **Requirements:** W1–W7, S1–S6, D1–D3, R3–R6, X2, X4, X5
- **Steps:** a walk controller that runs the D2 effects against the D1/D3/D4/D5 ports and the K2 client (real or MSW); routes for welcome, permissions, walk, review, complaint, map, demo and download; send `language` on `POST /walks`; mocks first, then the real API.
- **Done when:** the full walk and the desk demo finish in a browser with mocks and with the real server, with every permission denied too.
- **Verify:** `cd app && pnpm test && pnpm test:e2e`

### D8 · Deliver an offline ending after the app was closed
- **Lane:** D · **Owner:** P2 · **Status:** DONE (this commit). Checked on mocks; the real-server check is still open
- **Needs:** D5, D7
- **Writes in:** `app/src/offline/`, `app/src/walk/controller/`, `app/src/app/`, `app/e2e/`
- **Requirements:** W7, X4
- **Steps:** remember that a finish is owed, with its steps and active seconds; on app start and when back online, send waiting taps in order and then the finish; keep active time across a resume.
- **Done when:** a walk that ends offline, with the app closed, reaches the server the next time the app opens online.
- **Verify:** `cd app && pnpm test && pnpm test:e2e`

### E3 · Listening, Clue found and Case closed screens
- **Lane:** E · **Owner:** P2 · **Status:** DONE (this commit). Browser e2e and a real-phone check run with the wired app in D7
- **Needs:** E1
- **Writes in:** `app/src/screens/listening/`, `app/src/screens/clue/`, `app/src/screens/case-closed/`, `app/src/screens/tap-answer/`
- **Requirements:** U4, U5, S6, BRD "Screens"
- **Steps:** Listening (the lamp glows with voice level, a clear "speak now" cue, tap to finish, never looks frozen); Thinking (filler animation); Tap answer (Pothole, Garbage, Light, All clear); Clue found (the clue drops into a case notebook, vibrates where supported, type + tick, the lamp in the lane reacts); Stopped ("Ruk kyun gaye?" caption); Case closed (bell, finished lane, steps, clues, next-case hook).
- **Done when:** they pass the UI checks on a phone in every state.
- **Verify:** `cd app && pnpm test:e2e -- screens`; screenshots in `quality/screenshots/E3/`

### F2 · All clips, captions and the content pack
- **Lane:** F · **Owner:** P2 · **Status:** CLAIMED by Vinay/seat-a on linux at 2026-12-26 14:05 IST
- **Needs:** F1
- **Writes in:** `story/packs/`, `app/public/packs/` (copy step), `story/tools/`
- **Requirements:** T5, S1
- **Steps:** generate every clip with the chosen Bulbul speaker (mp3); compute duration and SHA-256; write `story/packs/gayab-ghanti-hi/v1/pack.json` plus a `demo` pack (90 s, one question); a sound bed (footsteps, chime, bell), always quieter than Tara; a Hindi speaker listens to every clip and the approvals are logged in `story/packs/.../approvals.md`. Estimate the credit cost before generating.
- **Done when:** the schema passes and every clip has been heard and approved.
- **Verify:** `cd app && pnpm validate:pack ../story/packs/gayab-ghanti-hi/v1/pack.json`

### G2 · Accuracy report and contract tests
- **Lane:** G · **Owner:** P1 · **Status:** IN PROGRESS (runner and contract checks done; the live accuracy run waits for the user to run it with the key, command in quality/reports/accuracy-2026-12-26.md)
- **Needs:** G1, C2 (C1 for the live run)
- **Writes in:** `quality/`
- **Requirements:** S4 target (27 of 30)
- **Steps:** a script that runs the labelled set through Saaras + Prism + DecisionPolicy (live, by hand, to control cost) and writes `quality/reports/accuracy-<date>.md` with a confusion table and latency; tune the thresholds and re-run; contract tests for the server against OpenAPI and for the app's MSW mocks against OpenAPI; a test-only `EXAM` evaluator that proves extension works without editing SubmitAnswer.
- **Done when:** 27 or more of 30 are correct, or the thresholds are changed and retested with the results recorded honestly.
- **Verify:** `cd server && ./mvnw -B test -Plive -Dtest='*AccuracyRun*'`; read the report
