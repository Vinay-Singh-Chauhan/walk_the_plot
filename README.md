# Walk the Plot

**Walk to move the story. Talk to fix your street.**

Walk the Plot is an audio detective story for people out on a walk. It plays while you walk and pauses when you stop. Inspector Tara asks what you see. When you answer aloud, one sentence does two things: it moves her case forward, and it drafts a report about a pothole, garbage or a broken streetlight. You check each report before anything is shared.

**Five cases, 11 languages.** Solve one case to open the next.

Built for the [Sarvam Year-End Hackathon 2026](https://www.sarvam.ai/year-end-hackathon) by team **stubdevs**.

**Live:** <https://walktheplot.stubdevs.in> · **Desk demo:** <https://walktheplot.stubdevs.in/demo> · **Android app:** [signed APK, 24 MB](https://walktheplot.stubdevs.in/download)

<p>
  <img src="quality/screenshots/U6/dusk-walk-playing-360.png" width="200" alt="Walking screen: a lane at dusk, the line Inspector Tara is speaking, and a Pause button">
  <img src="quality/screenshots/U6/dusk-clue-pothole-360.png" width="200" alt="Clue screen: a pothole opens on the lane, and the report is saved as a draft">
  <img src="quality/screenshots/U6/dusk-accusation-asking-360.png" width="200" alt="Who did it? A choice of three suspects before the last clue">
  <img src="quality/screenshots/U6/morning-welcome-ready-360.png" width="200" alt="Welcome screen in the Morning look">
</p>

More: [walk on a laptop](quality/screenshots/U6/dusk-walk-playing-1440.png) · [clue on a laptop](quality/screenshots/U6/dusk-clue-pothole-1440.png) · [share poster](quality/screenshots/S2/poster-pick.png)

### Demo video (2 minutes)

[![Demo video: a phone showing the Walk the Plot start screen beside the words "Meet your new gym! Your morning walk, your evening walk, a mystery, your own two feet"](story/video/walk-the-plot-demo.jpg)](https://drive.google.com/file/d/1Ps_vbPMFqnaG5tkMiR1wS09_WTmQ-Ots/view)

[Watch the video on Google Drive](https://drive.google.com/file/d/1Ps_vbPMFqnaG5tkMiR1wS09_WTmQ-Ots/view) · [captions](story/video/walk-the-plot-demo.srt) · [how it was made](story/video/build/README.md)

An animated cut of screen recordings for the **Hit the Gym** track, with Tara's real audio and an English narrator made with Bulbul. The opening, the walking, and the question and answer were recorded on the live site on 29 December. At a desk the Walk switch stands in for your feet and a recorded Bulbul sentence stands in for a voice; the video says so. That sentence goes through live Saaras and Prism. The complaint and the map use sample data and are marked that way. The street version in the [shot list](story/video/shot-list.md) has not been filmed yet.

## Try it

| Where | How |
| --- | --- |
| Public link | <https://walktheplot.stubdevs.in>. On a phone, choose **Start walking** |
| Desk demo | <https://walktheplot.stubdevs.in/demo>. No permissions or sign-up, about a minute. It plays in the chosen language |
| Android app | [Signed APK](https://walktheplot.stubdevs.in/download), always the build the site runs. Allow your browser to install unknown apps when Android asks. Not yet tested on a street walk |
| Google Play closed test | Follow the three steps on the [download page](https://walktheplot.stubdevs.in/download): join the [tester group](https://groups.google.com/g/walktheplot/about), become a tester, then install from Google Play. Use the same Google account each time |
| Sign in (optional) | In **Your walks**, sign in with Google to back up steps, streak and solved cases and use them on another phone. Nothing needs an account. [Delete an account](https://walktheplot.stubdevs.in/delete-account) |
| Demo video | [Two-minute demo](https://drive.google.com/file/d/1Ps_vbPMFqnaG5tkMiR1wS09_WTmQ-Ots/view) (see [above](#demo-video-2-minutes)) |
| On your machine, no Sarvam key | [Run it locally](#run-it-locally), then open <http://localhost:8090> |

At a desk, choose **Try at your desk**. A Walk/Stop switch stands in for your feet, a sample street stands in for your location, and there is one question. It needs no permissions and no sign-up.

## Status on 29 December 2026

**Works, checked**

- **Live site.** On 27 December the opening, the notebook and the whole desk demo ran in English in a phone-sized browser with no errors. On 26 December the Hindi desk demo ran there with live Sarvam: Saaras heard the sample sentence as "यहाँ बड़ा गड्ढा है और street light भी बंद है।", and Prism turned it into a pothole clue and two report drafts.
- **Five cases, each in 11 languages.** All 55 combinations start on a local server. A scripted browser finished Case 1, and that opened Case 2.
- **Without permissions or a Sarvam key.** On the local stack a scripted browser finished the full walk by tapping, reviewed a report, placed the pin, confirmed it, opened the complaint and saw the report on the public map.
- **Tests and security.** The automated tests pass ([results](#test-results)), and the [release gate](quality/security/release-gate.md) has no open Critical or High findings on the local stack.

**Not done yet**

- **No real street walk.** Step detection is proven only on synthetic sensor recordings, and walking with the phone locked is untested.
- **No accuracy result for real voices.** Live Saaras and Prism got [48 of 50 clips right](quality/reports/accuracy-2026-12-26.md), but the clips are computer-generated speech. The first run got 41 right; we then improved our rules and ran the same clips again, so expect a lower score on new speech.
- **Spoken answers are weaker outside Hindi and English.** In a small test with generated clips, "pothole" was understood in all 11 languages, but "the street light is out" in only 4. In most of the others the tap choices appeared; in Telugu it was taken for a pothole.
- **Cases 2 to 5 have not been played to the end.** We checked that they load and start.
- **No native speaker has checked nine languages.** Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu carry a **Beta** tag. Sarvam 105B drafted their texts and we corrected them. A Hindi speaker has not yet approved the Hindi clips either.
- **No five-person test.**
- **The desk demo's answer is a recorded sentence** made with Bulbul, not a person's voice, and the screen says so. With no key, fake speech supplies the transcript.

## How it works

1. Choose a language and tap **Start walking**. Every permission has a fallback: a Walk/Stop switch for motion, taps for the microphone, and a pin you place yourself for location.
2. The story plays while steps are detected and pauses after 4 seconds without one. If you stay stopped for 6 more seconds, Tara checks in once.
3. Tara asks three questions. After a chime you say what you see, for example "bada gadda hai, light bhi band hai" (big pothole, and the light is out too).
4. She plays the matching recorded clue and adds an object to her notebook, and each problem becomes a private draft. If your answer is unclear, you tap a choice instead.
5. Before the last clue you name a suspect. If you don't choose within 30 seconds, the story goes on.
6. After the ending you change, move, delete or confirm each draft. A confirmed report gets a ready-made complaint and appears on the public map. You can also share a "Case Closed" poster, and the next case opens.

## What each Sarvam product does

| Product | Its job | Model and endpoint in our code | If it fails |
| --- | --- | --- | --- |
| **Saaras** | Turns the spoken answer into text, with Hindi and English mixed. We send street words such as "gadda" as key terms | `saaras:v4`, `codemix` mode, `POST /speech-to-text` ([adapter](server/src/main/java/com/walktheplot/understanding/adapter/out/sarvam/speech/SaarasSpeechToText.java)) | Tap answers |
| **Prism** | Gives a probability for pothole, garbage and streetlight, and for the answer overall: problem, clear, unclear or stop. Our own rules make the final decision | `sarvam-prism`, `POST /v2/systemone` ([adapter](server/src/main/java/com/walktheplot/understanding/adapter/out/sarvam/decision/PrismProblemClassifier.java)) | Keyword matching, then taps |
| **Sarvam 105B** | Writes the complaint in Hindi or English from confirmed facts (other languages use our fixed letter), and a short line that echoes what you said | `sarvam-105b-conversations`, `POST /v2/chat/completions` ([adapter](server/src/main/java/com/walktheplot/understanding/adapter/out/sarvam/language/SarvamLineWriter.java)) | Fixed complaint template; recorded clue |
| **Bulbul** | Tara's voice in all 11 languages it speaks. The story clips were made in advance; the server also speaks the live echo line | `bulbul:v4-flash`, speaker `ishita_enhi_companion`, `POST /text-to-speech` ([adapter](server/src/main/java/com/walktheplot/understanding/adapter/out/sarvam/language/BulbulSpeechSynthesizer.java)) | Recorded clue |

Every story line and clue is recorded in advance. If an answer isn't understood within 5 seconds, tap choices appear. Every call has a timeout, and a daily spending cap (₹150 by default) switches the walk to taps and recorded audio. The Sarvam key stays on the server.

## Architecture

```text
Phone or laptop                          Spring Boot server                    Outside
React app (web, Android)   ── HTTPS ──►  walk: answers and story packs   ──►   PostgreSQL
  step detection, story player           understanding: what was said    ──►   Sarvam APIs
  recorder, tap queue                    report: drafts, map, complaint
  story pack (static files)              handoff: private links (off by default)
```

- **The app owns the walk and the story**, so a slow server never stops the plot. Tap answers wait on the phone when there is no network.
- **The server owns understanding, reports and access.** Each module keeps its domain code free of Spring, SQL and Sarvam, and ArchUnit tests enforce this.
- **Stories are content packs:** JSON plus audio, checked against a [schema](contracts/content-pack.schema.json). The API is defined in [OpenAPI](contracts/openapi.yaml).

React 19, TypeScript, Vite, Capacitor 8 and Leaflet · Java 21, Spring Boot 4 and Flyway · PostgreSQL 17 · Docker Compose. The [technical solution](docs/prd/technical-solution.md) has the detail.

| Folder | What is in it |
| --- | --- |
| [`app/`](app) | React app and the Android project |
| [`server/`](server) | Spring Boot service |
| [`contracts/`](contracts/README.md) | API and story pack definitions, with examples |
| [`story/`](story/README.md) | Script, audio tools, story packs and video plan |
| [`quality/`](quality) | Test reports, labelled answers, security scans and screenshots |
| [`ops/`](ops/README.md) | Compose files, nginx, backup, rollback and APK build |
| [`docs/`](docs) and [`tasks/`](tasks/README.md) | Requirements, plan and task cards |

## Run it locally

### Everything, with Docker

You need Docker with Compose v2. You do not need a Sarvam key.

```bash
git clone https://github.com/Vinay-Singh-Chauhan/walk_the_plot.git
cd walk_the_plot
cp .env.example .env
docker compose -f ops/compose.yaml --env-file .env up --build
```

Open <http://localhost:8090>. To check the server, run `curl http://localhost:8090/api/v1/health`; it should print `{"status":"healthy"}`.

With no key, the server uses fake speech and a fixed complaint template. To use live Sarvam, set `SARVAM_API_KEY` in `.env` and start the stack again. Live calls cost money.

### For development

You need Java 21 (the build refuses other versions), Node.js 22.13 or newer, pnpm 12 and Docker.

```bash
scripts/install-hooks.sh                      # once per clone: blocks leaked keys and AI attribution
corepack enable                               # provides the pinned pnpm
(cd contracts && pnpm install)
(cd app && pnpm install)
```

**App only, on sample data.** Nothing else needs to run:

```bash
cd app && pnpm dev:mock                       # http://localhost:5173
```

**App and server.** Use two terminals. The server starts its own throwaway PostgreSQL in Docker:

```bash
# Terminal 1. Port 8080 must be free.
cd server && set -a && . ../.env && set +a && ./mvnw spring-boot:test-run

# Terminal 2. Sends /api to port 8080.
cd app && pnpm dev                            # http://localhost:5173
```

**On a phone,** sensors and the microphone need HTTPS, so use the live link or an HTTPS tunnel to port 8090.

### Settings

[`.env.example`](.env.example) lists every setting. These matter most:

| Variable | Meaning |
| --- | --- |
| `SARVAM_API_KEY` | Empty means fake speech. Never commit it or put it in a `VITE_*` variable |
| `SARVAM_DAILY_CAP_INR` | Daily Sarvam spending cap, in rupees |
| `FEATURE_ECHO` | Live echo lines on or off |
| `FEATURE_MAP_PUBLISH` | `false` empties the public map at once |
| `WEB_PORT` | Local web port, normally `8090` |

### If something goes wrong

| Problem | Fix |
| --- | --- |
| Maven says it "builds with Java 21" | Point `JAVA_HOME` at a JDK 21 |
| The server says port 8080 is in use | Stop the other program. The app's development proxy expects 8080 |
| `pnpm` fails through corepack | Use `npx -y pnpm@12.14.0` in place of `pnpm` |
| Every answer becomes a tap | Check the microphone permission, the key and the daily cap |

## Test results

The test, build and lint rows were run again on 29 December 2026 at `0c5b95a`. The accuracy, security, load and leaked-key rows are from 26 and 27 December.

| Check | Command | Result |
| --- | --- | --- |
| App unit tests | `cd app && pnpm test` | 500 Vitest and 42 node:test tests pass |
| App in a browser, sample data | `cd app && pnpm test:e2e` | 70 of 70 pass in Chromium |
| Server unit, database, API and architecture tests | `cd server && ./mvnw -B verify` | 612 run: 604 pass, 8 live Sarvam tests skipped |
| API and pack contracts | `cd contracts && pnpm test` | 15 of 15 pass |
| Story tools | `node --test story/tools/*.test.mjs` | 25 of 25 pass |
| Story pack | `cd app && pnpm validate:pack ../story/packs/gayab-ghanti-hi/v1/pack.json` | Valid |
| App build | `cd app && pnpm build` | Builds |
| App lint | `cd app && pnpm lint` | Passes |
| Live speech accuracy | [Report and clips](quality/reports/accuracy-2026-12-26.md) (26 Dec) | 48 of 50 generated clips right, 95% of answers within 0.86 s on the server. One garbage answer became a pothole. **Not run** with real voices |
| Security: ZAP baseline and manual checks | [`quality/security/manual-checks.sh`](quality/security/manual-checks.sh) | ZAP: 0 failures, one Low finding accepted. Manual: 39 of 39 pass. Local stack only, not yet run against the live site |
| Load: 50 walkers at once, Sarvam faked | [`quality/load/`](quality/load/README.md) | 714 whole walks, 0 failed requests. Our server's share of an answer was 11.9 ms at p95 |
| Leaked keys | gitleaks on the full git history; search of the live site's files and the APK | None found |
| Real phone, street and five-person tests | By hand | **Not run** |

Before the browser tests, install the browser once with `pnpm exec playwright install chromium` (not re-run for this README).

Other evidence: [failure drill](quality/drills/2026-12-26.md) (server side only) · [security scans](quality/security/scans-2026-12-26.md) (the High finding, a root web container, is fixed) · [release gate](quality/security/release-gate.md) · [device matrix](quality/devices/matrix.md) · [backup and restore](quality/reports/backup-restore.md) (local only) · [release APK check](quality/reports/apk-release-2026-12-26.md).

## Android and deployment

The site's [download page](https://walktheplot.stubdevs.in/download) serves the signed app with its version and SHA-256. The Deploy workflow builds, signs and checks a new APK (version `1.2.<run>`) on every push to `main` that touches the app, server, story packs or deploy files, once CI has passed. It publishes the APK to the [android-latest release](https://github.com/Vinay-Singh-Chauhan/walk_the_plot/releases/tag/android-latest) and puts it on the site. The app is also in closed testing on Google Play, which we update by hand. Version 1.0 was opened on a phone, which is how we found the map bugs in the [bug list](quality/bugs.md); no full phone test is recorded yet. To build a debug APK you also need the Android SDK. These commands were **not run** for this README:

```bash
cd app && pnpm build && npx cap sync android
cd android && ./gradlew assembleDebug
```

Server setup, backup, rollback and release APK steps are in [`ops/README.md`](ops/README.md). The [Deploy workflow](.github/workflows/deploy.yml) builds both images, pushes them to GHCR and starts them on the server; the live site is deployed with it. Setting the `DEPLOY_ENABLED` repository variable to `false` makes it manual again.

## Privacy and safety

For walkers: [about](docs/about.md) · [privacy policy](docs/legal/privacy-policy.md) · [terms of use](docs/legal/terms-of-use.md). `node app/scripts/legal-pages.mjs` turns them into the site's `/about.html`, `/privacy.html` and `/terms.html`.

**On your device**

- Your latest walk is saved so you can resume it for 24 hours: progress, step count and the problems found. It holds no recording and no route. Tap answers given offline wait here, with their location, until they are sent.
- Your language, look and finished cases are also saved. Clearing the site's or app's data removes all of this.
- **The "Case Closed" poster can quote your own words** and shows your steps, clues and minutes. It is made on your device and goes only where you share it. It shows no location.

**On our server**

- **Voice:** used to get a transcript, then dropped. We store no recordings. The server handles them in memory, though nginx in front of it may hold an upload in a temporary file until the request ends.
- **Transcripts:** erased from the database by an hourly job once they are 7 days old. Where nightly backups are on, a backup can hold a transcript for up to 7 more days.
- **Location:** only the point where you answered, never your route. In review you can move the pin, or delete the report and its location.
- **Reports:** private until you confirm them. Unconfirmed drafts are deleted after 24 hours. The public map shows the type, date, status and a point rounded to about 11 metres, with no names.
- **Tester emails:** testers join a Google Group, where only the team can see the members. Emails from the earlier sign-up form are deleted from the database after 90 days; a copy stays in the team mailbox and the Google Play tester list until the test ends or you ask us to remove it.
- **Logs:** our app writes no recordings, transcripts, locations or keys to its logs. Like any website, the web server's log can record your IP address and the pages you ask for.
- **Demo reports:** never appear on the public map.

**What leaves our server**

- Sarvam receives the recording (Saaras), the transcript (Prism, and 105B for the echo line), and the confirmed complaint facts: type, rounded location, date and your note (105B).
- **How long Sarvam keeps data is a workspace setting.** Its [data retention page](https://docs.sarvam.ai/api/platform/data-retention), read on 26 December 2026, says data is "retained indefinitely" until the workspace owner sets a period. It also says Model APIs support zero retention.
- **TODO (person):** the workspace owner must choose "No retention" for Model APIs, then record the setting and date here. Until then, assume Sarvam keeps the recordings. The change does not affect data already stored.
- Google knows which account joined the tester group and the closed test.
- Map images load from OpenStreetMap, which can see which area you view.

**On the street:** watch the traffic, not the screen. Use one earbud or low volume, and walk a familiar route in daylight. This app is not for emergencies. One report means "reported by a walker", not "verified".

## Known limits

- In a browser, keep the screen on while you walk. The Android app is built to follow a walk with the screen off, but we have not yet tested that on a real phone.
- There are three problem types and up to 8 voice answers per walk.
- Complaints are for you to copy or share. We do not file them with the city.
- Offline, only tap answers are queued. Voice answers need a connection.

## Contributing

Read [`AGENT.md`](AGENT.md) first, then claim a card in [`tasks/`](tasks/README.md). The [submission text](docs/submission.md) is ready to paste. The [product requirements](docs/brd/product-requirements.md) and [48-hour plan](docs/plan/48h-plan.md) explain what we are building and when.

## Team

Team **stubdevs**:

- Vineet Singh Chauhan
- Vinay Singh Chauhan

Hackathon track: **Hit the Gym**.
