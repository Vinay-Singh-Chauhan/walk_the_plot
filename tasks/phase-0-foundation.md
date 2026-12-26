# Phase 0: Foundation (26 Dec 13:00 → 16:00 IST)

**Exit:** K1 and K2 are on `main`, and both people have reviewed K2 together. K3 is approved on a phone. After that, Wave 1 starts.

K1, K2 and K3 run **in parallel** after K0. F1 (in phase 1) may start writing the script now.

---

### K0 · Plan, docs rename, coordination files
- **Lane:** K · **Owner:** P1
- **Status:** DONE (569d01c)
- **Needs:** none
- **Writes in:** `docs/`, `tasks/`, `AGENT.md`, `CLAUDE.md`, `AGENTS.md`, `README.md`, `.gitignore`, `.env.example`, `.claude/`, `scripts/`
- **Done when:** docs renamed to Walk the Plot, the 48-hour plan and all phase cards exist, hooks installed, and nothing secret is committed.

---

### K1 · Repository scaffold, CI and Compose
- **Lane:** A/K · **Owner:** P1
- **Status:** CLAIMED by P1/Claude Code on P1 laptop at 26 Dec 13:33 IST
- **Needs:** K0
- **Writes in:** `server/` (skeleton only), `app/` (skeleton only), `ops/`, `.github/`, root config files
- **Requirements:** T1, X1
- **Steps:**
  1. `server/`: Maven project with the Maven wrapper, Java 21, **the latest Spring Boot 4.x GA** (check start.spring.io and pin the version). Package `com.walktheplot` with modules `walk`, `understanding`, `report`, `handoff`, `bootstrap`, each with `domain/application/adapter`. Dependencies: web, validation, actuator, jdbc, flyway, postgresql, resilience4j, bucket4j, archunit, testcontainers, wiremock. Add `GET /api/v1/health` (it does not call Sarvam). Add an ArchUnit test: domain must not import Spring, SQL or adapters.
  2. `app/`: pnpm + Vite + React 19 + TypeScript (strict). Add Vitest, Playwright, ESLint and Prettier. Create the folders `walk/ story/ platform/ offline/ demo/ api/ ui/ screens/`. Add Capacitor 8 (`appId: app.walktheplot`, `appName: Walk the Plot`) and run `npx cap add android`. Android manifest: `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, fine and coarse location, microphone as optional hardware, cleartext off, backup off.
  3. Scripts in `app/package.json`: `dev`, `dev:mock`, `build`, `test`, `test:e2e`, `gen:api`, `validate:pack`, `lint`.
  4. Docker, following the mdify layout: `ops/compose.yaml` (local dev: `postgres:17`, `server`, `web`) and `ops/compose.prod.yaml` (images from GHCR, `env_file: .env.prod`, healthchecks, `restart: unless-stopped`, named volumes, network `wtp_net`, and **`web` published only on `127.0.0.1:${WEB_PORT:-8090}`**, because host nginx + certbot terminates TLS). `server/Dockerfile` (multi-stage, JRE 21) and `app/Dockerfile` (build, then `nginx:alpine` with `app/nginx.conf`: SPA fallback, `/api/` proxied to `server:8080`, `client_max_body_size 2m`, gzip, security headers). Postgres is never published to the host.
  5. `.github/workflows/ci.yml`: server `./mvnw -B verify`; app `pnpm install --frozen-lockfile && pnpm lint && pnpm test && pnpm build`; gitleaks; semgrep; trivy fs; an **attribution check** that fails if a commit message in the push contains `Co-Authored-By:` naming an AI tool, "Generated with", or 🤖, or if code under `server/`, `app/src`, `ops/` contains them.
  6. Copy `.env.example` → `.env` in the developer docs; the server reads `SARVAM_API_KEY` from the environment only.
  7. **Vercel (first web deploy, right after the scaffold builds):** `app/vercel.json` (framework `vite`, `buildCommand: pnpm build`, `outputDirectory: dist`, SPA rewrite of every non-file path to `/index.html`, security headers, no secrets). The app reads its API base from `VITE_API_BASE` (empty means same origin). Until a real API is reachable, the Vercel build runs with `VITE_USE_MOCKS=true`, so MSW serves the K2 examples. **Person input:** the repo owner imports `Vinay-Singh-Chauhan/walk_the_plot` on vercel.com with Root Directory `app`, production branch `main`, and sets those env vars in the Vercel project. Pushes to `main` then deploy automatically.
- **Done when:** both builds pass locally and in CI, `docker compose up` serves the app at `http://localhost:8090` with `/api/v1/health` returning 200, the debug APK builds, and the Vercel production URL serves the app shell over HTTPS.
- **Verify:**
  ```bash
  (cd server && ./mvnw -B verify)
  (cd app && pnpm install && pnpm lint && pnpm test && pnpm build)
  docker compose -f ops/compose.yaml up -d --build && curl -s http://localhost:8090/api/v1/health
  (cd app && npx cap sync android && cd android && ./gradlew assembleDebug)
  ```

---

### K2 · Contracts: OpenAPI, content-pack schema, enums, examples, generated types, mocks
- **Lane:** K · **Owner:** P1 (P2 reviews)
- **Status:** DONE (29d6e20)
- **Needs:** K0
- **Writes in:** `contracts/`, `app/src/api/` (generated types + MSW handlers only)
- **Requirements:** PRD "Contracts to freeze first", BRD "APIs", "Data", "Walk states"
- **Steps:**
  1. `contracts/openapi.yaml` (OpenAPI 3.1): every path in the PRD API table, using exactly those status codes. `X-Walk-Token` header security. Multipart voice answer (`audio`, `clientAnswerId`, `beatId`, `lat`, `lng`, `accuracyM`). Problem+JSON error schema with `code` and `requestId`. Enums: ProblemType, ClueKey, Outcome, ReportStatus, BeatType, EvaluatorType.
  2. `contracts/content-pack.schema.json` (JSON Schema 2020-12): id, version, language, evaluator, firstBeat, beats[] with `audio{file, caption, durationMs, sha256}`, STREET questions need all four clue keys, and `next` values must resolve (checked by a validator script, not only by the schema).
  3. `contracts/examples/`: walk-start, answer-result (PROBLEM with two findings, CLEAR, NEEDS_TAP, STOP), summary, report, complaint, map list, error, and a minimal sample pack (`sample-pack.json`) with 2 narration beats, 1 question and the ending.
  4. Validate every example against the schema or OpenAPI in a test.
  5. App: `pnpm gen:api` (openapi-typescript) → `app/src/api/schema.d.ts`; MSW handlers in `app/src/api/mocks/` that serve the examples, so `pnpm dev:mock` runs the full flow with no server.
  6. Server: the controller DTOs are written later by B4; add a contract test helper that validates responses against `openapi.yaml`.
- **Done when:** examples validate, TS types are generated, and the mock server answers every path. **Both people review it at 16:00.**
- **Verify:** `cd app && pnpm gen:api && pnpm validate:pack ../contracts/examples/sample-pack.json && pnpm test -- contracts`

---

### K3 · Design tokens and the finished Walk screen design (U1)
- **Lane:** E · **Owner:** P2
- **Status:** CLAIMED by Vinay/seat-a on linux at 2026-12-26 13:34 IST
- **Needs:** K0 (`frontend-design` plugin installed by the user)
- **Writes in:** `app/src/ui/tokens/`, `app/src/ui/art/`, `docs/design/`
- **Requirements:** U1, U2, BRD "UI and experience"
- **Steps:**
  1. Use the `hallmark` + `frontend-design` skills.
  2. Tokens as CSS custom properties + a TS export: colours (night `#14182B`, lamp `#FFB547`, paper `#FFF4DE`, teal `#2FB8A6`, coral `#FF6B4A`, plus checked tints), type scale (Baloo 2 titles, Mukta text, via `@fontsource`, Devanagari + Latin), spacing, radii, shadows, motion durations and easings, a reduced-motion switch, and a 56 px minimum touch size.
  3. Original layered SVG for the dusk lane (3–4 parallax layers, lamps that can glow or go dark), Tara's silhouette in 4 moods, and clue icons (pothole, garbage, light, all clear).
  4. A static, finished Walk-screen mock at 360 px and laptop width (captions, Pause, End, lane), as `docs/design/walk-screen.html` or a route in the app, plus PNG screenshots.
- **Done when:** both people approve it on a real phone. Contrast at 4.5:1 or better is checked.
- **Verify:** open the mock on a phone; screenshots saved in `quality/screenshots/K3/`.
