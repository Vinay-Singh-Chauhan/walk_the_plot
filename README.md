# Walk the Plot

**Walk to move the story. Talk to fix your street.**

Walk the Plot is an audio detective story that plays only while you walk. Inspector Tara asks what you see, and your spoken answer, in Hindi, English or Hinglish, does two things at once: it moves her case forward **and** it creates a located report about your street (potholes, garbage, broken streetlights). You review the reports at the end of the walk and share a ready-made complaint.

Built for the [Sarvam Year-End Hackathon 2026](https://www.sarvam.ai/year-end-hackathon).

> **Status:** in active build (48-hour plan, feature freeze 28 Dec 2026 13:00 IST). The progress board is in [`tasks/`](tasks/README.md). Commands marked *(after K1)* work once the scaffold card K1 has landed.

---

## Contents

- [How it works](#how-it-works)
- [Sarvam products we use](#sarvam-products-we-use)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Prerequisites](#prerequisites)
- [Setup](#setup)
- [Running locally](#running-locally)
- [Tests and checks](#tests-and-checks)
- [Android app](#android-app)
- [Deployment](#deployment)
- [Environment variables](#environment-variables)
- [Working on this repo (people and agents)](#working-on-this-repo-people-and-agents)
- [Troubleshooting](#troubleshooting)
- [Privacy and safety](#privacy-and-safety)
- [Docs](#docs)

## How it works

1. Open the link (or the Android app) and tap **Start walking**, or **Try at your desk** for a 90-second demo.
2. The story plays while your phone detects steps. Stop walking and Tara pauses. After a few seconds she asks, once, "Ruk kyun gaye?"
3. At three moments Tara asks a question. A chime marks when to speak.
4. Your answer is transcribed (Saaras) and classified (Prism). Tara plays the matching recorded clue straight away, and a draft report is saved with the place where you answered.
5. At the end, the mystery of the missing bell is solved. You review each draft (change the type, move the pin, delete) and share a complaint written from confirmed facts only.

![One spoken answer moves the story and creates a report](docs/brd/images/chart-5258549c3c0aa239.png)

The phone owns the walk and the story, which keep working offline. The server owns understanding, reports and security. If Sarvam is slow or down, the story continues with tap answers.

## Sarvam products we use

| Job | Product | Model / endpoint |
| --- | --- | --- |
| Hear the walker's answer (Hinglish, code-mixed) | **Saaras** speech-to-text | `saaras:v4`, `mode=codemix`, `POST /speech-to-text` |
| Decide which street problems were reported | **Sarvam Prism** decisions | `sarvam-prism`, `POST /v2/systemone` |
| Echo line and civic complaint text | **Sarvam 105B** | `sarvam-105b-conversations`, `POST /v2/chat/completions` |
| Tara's voice (story audio and echo lines) | **Bulbul** text-to-speech | `bulbul:v4-flash`, `POST /text-to-speech` |

Story audio is generated in advance with Bulbul and shipped as static files, so the plot never depends on a live AI call. The Sarvam key stays on the server only.

## Tech stack

| Layer | Choice |
| --- | --- |
| App (web + Android) | React 19, TypeScript, Vite, Capacitor 8, plain CSS design tokens, Leaflet + OpenStreetMap, IndexedDB (`idb`), MSW for mocks |
| Server | Java 21, Spring Boot 4.x, Maven, Spring JDBC, Flyway, Resilience4j, Bucket4j, a hexagonal modular monolith |
| Database | PostgreSQL 17 |
| Contracts | OpenAPI 3.1 (`contracts/openapi.yaml`), JSON Schema for content packs, generated TypeScript types |
| Testing | JUnit 5, ArchUnit, Testcontainers, WireMock, Vitest, Playwright |
| Hosting | Docker Compose on a VPS (bound to `127.0.0.1`), host nginx + certbot for HTTPS, images on GHCR |
| CI/CD | GitHub Actions: builds, tests, gitleaks, semgrep, trivy, attribution check; deploy job builds images to GHCR and deploys over SSH |

## Repository layout

```text
walk-the-plot/
  AGENT.md            rules for every coding agent (CLAUDE.md and AGENTS.md point here)
  docs/
    brd/              product requirements
    prd/              technical solution
    plan/             48-hour build plan
  tasks/              per-phase task cards and the claim protocol
  contracts/          openapi.yaml, content-pack.schema.json, examples/      (K2)
  server/             Spring Boot service, com.walktheplot.{walk,understanding,report,handoff,bootstrap}   (K1)
  app/                React + Capacitor app: walk/ story/ platform/ offline/ demo/ api/ ui/ screens/   (K1)
  app/android/        Capacitor Android project                               (K1)
  story/              script, TTS tools, content packs and audio              (F1, F2)
  quality/            labelled answers, sensor recordings, security, load, screenshots
  ops/                compose.yaml (dev), compose.prod.yaml, host nginx config, backup, rollback   (K1, A1)
  scripts/            git hooks and helper scripts
```

## Prerequisites

| Tool | Version | Check |
| --- | --- | --- |
| Java (JDK) | 21 | `java --version` |
| Maven | 3.9+ (or use `./mvnw`) | `mvn --version` |
| Node.js | 22 LTS (22.13+) | `node --version` |
| pnpm | 12 (pinned by `packageManager`; run `corepack enable`) | `pnpm --version` |
| Docker + Compose | 24+ / v2+ | `docker compose version` |
| Android SDK + platform tools | API 35+, set `ANDROID_HOME` | `adb --version` |
| A Sarvam API key | from [indus.sarvam.ai](https://indus.sarvam.ai) | — |

Phone sensors and the microphone need a **secure page**. `localhost` counts as secure on your laptop. On a phone, use the deployed HTTPS domain or a tunnel.

## Setup

```bash
git clone https://github.com/Vinay-Singh-Chauhan/walk_the_plot.git
cd walk_the_plot

# 1. Git hooks: block AI-attribution lines and leaked keys
scripts/install-hooks.sh

# 2. Secrets: never commit .env
cp .env.example .env
# edit .env and set SARVAM_API_KEY=...

# 3. Dependencies (after K1)
(cd app && pnpm install)
(cd contracts && pnpm install)   # validate:pack and gen:api use it
(cd server && ./mvnw -B -q dependency:go-offline)
```

## Running locally

*(after K1)*

```bash
# App only, against mocked API replies (no server or key needed)
cd app && pnpm dev:mock            # http://localhost:5173

# Server (reads .env) with a throwaway PostgreSQL from Testcontainers (Compose never publishes Postgres)
cd server && set -a && . ../.env && set +a && ./mvnw spring-boot:test-run   # http://localhost:8080/api/v1/health

# App against the local server
cd app && pnpm dev                 # proxies /api to :8080

# Everything behind HTTPS, as in production
docker compose -f ops/compose.yaml --env-file .env up --build   # http://localhost:8090
```

To test on a phone, use the deployed domain, or tunnel the local stack (for example `cloudflared tunnel --url http://localhost:8090`), because phone sensors need HTTPS.

## Tests and checks

*(after K1)*

| What | Command |
| --- | --- |
| All server tests (unit, ArchUnit, Testcontainers, WireMock, contract) | `cd server && ./mvnw -B verify` |
| Live Sarvam tests (cost credits, run by hand) | `cd server && ./mvnw -B test -Plive` |
| App unit tests | `cd app && pnpm test` |
| App end-to-end (Playwright) | `cd app && pnpm test:e2e` |
| Lint | `cd app && pnpm lint` |
| Regenerate API types from OpenAPI | `cd app && pnpm gen:api` |
| Validate a content pack | `cd app && pnpm validate:pack ../story/packs/<pack>/pack.json` |
| Secret scan | `gitleaks detect` |

## Android app

*(after K1 / A3)*

```bash
cd app
pnpm build
npx cap sync android
cd android && ./gradlew assembleDebug          # app/build/outputs/apk/debug/app-debug.apk
adb install -r app/build/outputs/apk/debug/app-debug.apk

# Signed release (keystore kept outside the repo)
ops/build-apk.sh
```

The release APK is published at `https://<domain>/download/walk-the-plot.apk`. iPhone users use the web app, which can be added to the home screen.

## Deployment

### Web app on Vercel (first deploy, after K1)

The Vercel project imports this repo with **Root Directory `app`** and production branch `main`. Every push to `main` deploys, and other branches get preview links. `app/vercel.json` holds the build settings and the SPA rewrite.

| Vercel env var | Purpose |
| --- | --- |
| `VITE_API_BASE` | API base URL (empty means same origin) |
| `VITE_USE_MOCKS` | `true` serves the mocked API (MSW) until a real API is reachable |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1`, so Vercel uses the pnpm version pinned in `app/package.json` |

The Sarvam key is **never** set in Vercel. It belongs to the server only.

### API and full stack on the VPS (once the subdomain is supplied)

*(after A1)* This copies the deploy flow used in our mdify project.

```text
push to main ──► GitHub Actions
                  ├─ build: server + web images ─► ghcr.io/<owner>/walk-the-plot-{server,web}:{latest,sha}
                  └─ deploy (environment "production"):
                       scp ops/compose.prod.yaml ─► VPS ~/walk-the-plot
                       ssh: write .env.prod from secrets ─► docker login ghcr ─► pull ─► compose up -d ─► health check
VPS: host nginx + certbot (HTTPS for $DOMAIN) ─► 127.0.0.1:$WEB_PORT (web: app + /api proxy) ─► server ─► postgres
```

**One-time VPS setup** (details in `ops/README.md`):

```bash
# on the VPS
mkdir -p ~/walk-the-plot
sudo cp walk-the-plot.conf /etc/nginx/sites-available/ && sudo ln -s /etc/nginx/sites-available/walk-the-plot.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d $DOMAIN
```

**GitHub environment `production` secrets:** `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `VPS_PORT`, `GIT_TOKEN_DEPLOY` (a PAT with `read:packages`), `SARVAM_API_KEY`, `DB_PASSWORD`, `DOMAIN`, `WEB_PORT` (default `8090`; mdify uses `8000`).

| Task | How |
| --- | --- |
| Deploy | Push to `main`, or *Actions → Deploy → Run workflow* |
| Roll back | `ops/rollback.sh <commit-sha>` on the VPS (images are tagged by SHA) |
| Backup | Nightly `pg_dump` cron into `~/walk-the-plot/backups`, kept 7 days |
| Health | `curl https://$DOMAIN/api/v1/health` |

## Environment variables

See [`.env.example`](.env.example). The main ones:

| Variable | Purpose |
| --- | --- |
| `SARVAM_API_KEY` | Sarvam API key (server only, never sent to the browser or APK) |
| `SARVAM_DAILY_CAP_INR` | Daily Sarvam spending cap, default `150` |
| `FEATURE_ECHO` | Live echo lines (turned off first when the budget is low) |
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | PostgreSQL connection |
| `PUBLIC_ORIGIN` | Allowed CORS origin (the public site); `https://localhost` is always allowed for the Android app |
| `DOMAIN` | Public subdomain (host nginx + certbot) |
| `WEB_PORT` | Port the web container publishes on `127.0.0.1` (default `8090`) |

## Working on this repo (people and agents)

Two people run several coding agents in parallel, across machines. Before any work:

1. Read [`AGENT.md`](AGENT.md) and the [48-hour plan](docs/plan/48h-plan.md).
2. Claim a card in [`tasks/`](tasks/README.md), work in its own git worktree, and write only in its folders.
3. Commit **straight to `main`** when the card is done, with a message like `B2: add SubmitAnswer use case`.
4. No AI attribution in code, comments, commits or branch names. The hooks and CI enforce this.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Motion or mic never asks for permission | The page must be HTTPS, and on iPhone the request must come from a tap |
| Story stops when the screen locks | Expected on the web; keep the screen on (the app uses a wake lock) |
| Android app can't reach the API | The server's CORS list must include `https://localhost`, and the domain must be HTTPS |
| Answers always fall back to taps | Check `SARVAM_API_KEY`, the daily cap, and the server logs for 402, 403 or 429 |
| `./gradlew` fails | Set `ANDROID_HOME` and install the SDK platform from `app/android/variables.gradle` |

## Privacy and safety

- Watch the traffic, not the screen. Use one earbud or low volume. Walk familiar routes in daylight. **Not for emergencies.**
- Voice is sent only for transcription and is never stored on our server. *(Sarvam's audio retention policy will be stated here before submission.)*
- Only the point where you answered is saved, never your route. Reports stay private until you confirm them, and the public map shows no personal details.
- A single report is labelled "reported by a walker", never "verified".

## Docs

- [Product requirements](docs/brd/product-requirements.md)
- [Technical solution](docs/prd/technical-solution.md)
- [48-hour build plan](docs/plan/48h-plan.md)
- [Task cards](tasks/README.md)
