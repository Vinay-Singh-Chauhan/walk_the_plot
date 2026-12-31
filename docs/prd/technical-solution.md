# Walk the Plot: technical solution and build plan

Dec 26, 2026 · @Vineet Singh Chauhan

## Architecture at a glance

**Build one React codebase and one modular Spring Boot service, with hexagonal boundaries inside.** This gives clean parallel work without the cost of running several services in a 48-hour build. Product behaviour comes from the [product requirements](../brd/product-requirements.md). The hour-by-hour schedule and task cards are in the [48-hour plan](../plan/48h-plan.md) and [`tasks/`](../../tasks/README.md).

![Diagram: The domain core stays independent of phones, Sarvam and the database (System structure; lower arrows show adapters depending on the core)](images/chart-d187ebfc1cf47d42.png)

+ Web app and Android app · one React codebase, walk state, step detection · story player, recorder, offline queue
+ Content packs and recorded audio · static, versioned files; the story keeps · playing when the server is unavailable
+ one Spring Boot service
+ REST adapters: checks input, token and limits
+ Application and domain core (highlighted) · Walk, Street Report, Answer Evaluator · plain Java; defines the ports that the adapters below implement
+ Sarvam adapters · Saaras, Prism, 105B, Bulbul
+ PostgreSQL adapters · walks, answers, reports
+ Support adapters · clock, spending cap, metrics
+ Content packs and recorded audio → Web app and Android app
+ Web app and Android app → REST adapters: checks input, token and limits: HTTPS, walk token
+ REST adapters: checks input, token and limits → Application and domain core
+ Sarvam adapters → Application and domain core
+ PostgreSQL adapters → Application and domain core
+ Support adapters → Application and domain core

The phone owns the walk and story. The server owns understanding, reports and security.

### Decisions

| Decision | Choice | Why |
| --- | --- | --- |
| Server shape | Modular monolith | One deployment, clear module boundaries, easy to split later |
| Server stack | Java 21, Spring Boot 4.x (latest GA, pinned in K1), Maven | Current supported line; the team knows Spring |
| App stack | React, TypeScript, Vite, Capacitor 8 | Web and Android from one codebase |
| Data | PostgreSQL with Flyway | Transactions and unique rules do the hard work |
| Contract | OpenAPI file plus JSON Schema | Agents can work against mocks from the first hour |
| Story audio | Recorded in advance | Fast, reliable and works offline |
| Live AI | Only for answers, echo lines and complaints | A Sarvam failure never stops the story |
| Not now | Kafka, Redis, Kubernetes, microservices, CQRS | No current requirement needs them |

### Where we apply each practice

| Practice | Apply fully | Keep light |
| --- | --- | --- |
| Hexagonal | Server core and app core | Simple static pages |
| DDD | Walk, Report and evaluation rules | Content files and settings |
| TDD | Rules, state machine, contracts, security | Colours, layout and animation, which need visual review |
| VAPT | Our own checks before release | Independent test after the hackathon |

## Parallel execution plan

**Freeze the contracts first, then run seven lanes at once.** The dates in the diagram below are from the original four-day plan; the 48-hour calendar in the next table replaces them. Each lane writes only in its own folders and uses fakes for everything else, so it never waits for another lane inside a wave.

![Diagram: Seven lanes run in parallel once the contracts are frozen (Seven lanes across three parallel waves, with a gate after each)](images/chart-de8ad65a2b0eb51d.png)

+ Wave 0, today until 3 PM: repo, contracts, Walk screen design
+ Wave 1: prove it · Wave 2: full story · Wave 3: full product
+ 26 Dec, 3 to 9 PM · 27 Dec · 28 Dec
+ A Platform
+ CI, HTTPS host, debug app
+ Limits, logs, backups
+ Signed app, download page
+ B Server
+ Domain rules, use cases
+ Database, walk APIs
+ Reports, map, handoff APIs
+ C Voice AI
+ Saaras and Prism adapters
+ 105B, Bulbul, timeouts
+ Cost cap, failure drill
+ D Walk
+ Steps, states, recorder
+ Story player, offline queue
+ Desk demo, QR handoff
+ E UI
+ Design system, Walk screen
+ Listening, clue, ending
+ Review, map, laptop layout
+ F Story
+ Script and Tara voice
+ All audio, content pack
+ README, video script
+ G Quality
+ Test answers, scans
+ Accuracy, contract tests
+ VAPT, load, real devices
+ Gates
+ 1: works on a real street
+ 2: full walk, no help
+ 3: freeze at 9 PM
+ Wave 4, 29 Dec: fix, film, submit by 8 PM
+ 3: freeze at 9 PM → Wave 4, 29 Dec: fix, film, submit by 8 PM

### 48-hour calendar (IST, replaces the diagram dates)

| Wave | Window | Gate at the end |
| --- | --- | --- |
| 0 Foundation | 26 Dec 13:00 → 16:00 | Both people review K2 contracts |
| 1 Prove it | 26 Dec 16:00 → 27 Dec 09:00 | Gate 1: works on a real street, browser and Android app |
| 2 Full story | 27 Dec 09:00 → 21:00 | Gate 2: a teammate finishes the full walk without help |
| 3 Full product | 27 Dec 21:00 → 28 Dec 13:00 | Gate 3: feature freeze at 1 PM |
| 4 Win it | 28 Dec 13:00 → 29 Dec 20:00 | Submitted by 8 PM on 29 Dec; Sarvam closes at 30 Dec 00:00 |

### Four rules that keep it fast

1. **Contracts before code.** Wave 0 delivers the API, content format, names and example responses.
2. **Fakes from minute one.** The app uses mocked API replies; the server uses fake Sarvam replies.
3. **Commit small and often, straight to `main`.** Every finished card is committed to `main` with its ID in the message, after its checks pass locally. No lane keeps unpushed work overnight.
4. **Integrate at each sync: 27 Dec 09:00, 15:00, 21:00; 28 Dec 09:00, 13:00.** One person runs the real walk each time.

### Who runs what

| Person | Lanes to supervise |
| --- | --- |
| Person 1: Backend and AI | A Platform, B Server, C Voice AI, G Quality |
| Person 2: App, UI and Story | D Walk, E UI, F Story |

Each person runs three or four agents at once, at most one agent per lane. Finish D, E and the walk APIs before starting reports.

**Critical path:** contracts, step detection, one understood answer, story player, full walk, desk demo, submission. If any of these is late, move help there from A, F or G.

## Task cards

Cards in the same wave can run together unless “Needs” names another card. Requirement IDs such as W3 and X2 refer to the product requirements.

### Wave 0: foundation, 26 December 13:00 to 16:00

| ID | Build | Writes in | Needs | Done when |
| --- | --- | --- | --- | --- |
| K1 | Repository, module folders, CI, empty server and app | root, `ops/` | None | Both builds pass in CI |
| K2 | OpenAPI file, content-pack schema, enums, example replies | `contracts/` | None | Examples validate; mock server and TypeScript types are generated |
| K3 | Finished Walk screen design and design tokens (U1) | `app/src/ui/tokens` | None | The team approves it on a phone |

K1, K2 and K3 run in parallel. **The team reviews K2 together before Wave 1.**

### Wave 1: prove it, 26 December 16:00 to 27 December 09:00

| ID | Build | Writes in | Needs | Done when |
| --- | --- | --- | --- | --- |
| A1 | HTTPS deployment and Android debug app (X1) | `ops/`, `app/android/` | K1 | The same test page opens in both |
| B1 | Walk and Report domain rules | `server/**/domain` | K2 | Domain tests pass without Spring |
| B2 | Submit-answer use case with fake ports | `server/**/application` | K2 | Every outcome and duplicate case passes |
| C1 | Saaras adapter | `server/**/sarvam/speech` | K2 | A real clip returns text; failures map to our errors |
| C2 | Prism adapter and decision rules | `server/**/sarvam/decision` | K2 | “Gadda nahi hai” creates no pothole |
| D1 | Step detector and sensor adapter (W3) | `app/src/walk/steps` | K1 | Recorded walks and one real phone pass |
| D2 | Walk state machine | `app/src/walk/state` | K2 | Every allowed and blocked transition is tested |
| D3 | Recorder with chime, silence stop and 12-second limit | `app/src/platform/audio` | K1 | Clips from browser and Android app play back |
| E1 | Shared components and moving lane | `app/src/ui` | K3 | The lane starts, stops and respects reduced motion |
| E2 | Welcome, Permissions and Walk screens | `app/src/screens` | K3 | All states work with mocked data |
| F1 | Final script and three Tara voice samples | `story/` | None | A Hindi speaker approves both |
| G1 | 30 labelled answers and security scans in CI | `quality/`, CI files | K1 | The test set includes noise, negatives and two-problem answers |

**Gate 1:** join A1, C1, C2, D1 and D3 on a real street, in the browser and Android app.

### Wave 2: full story, 27 December 09:00 to 21:00

| ID | Build | Writes in | Needs | Done when |
| --- | --- | --- | --- | --- |
| A2 | Request limits, logs, health checks, daily backup | `ops/`, server config | A1 | A restored backup starts correctly |
| B3 | PostgreSQL adapters and migrations | `server/**/persistence` | B1 | Tests pass against real PostgreSQL |
| B4 | Walk and answer endpoints | `server/**/web` | B2 | Replies match the OpenAPI file |
| C3 | 105B and Bulbul adapters | `server/**/sarvam/language` | K2 | Too-long, empty and late replies use fallbacks |
| C4 | Timeouts, circuit breakers and spending record | `server/**/sarvam/support` | C1, C2 | Slow Sarvam calls return taps within 5 seconds |
| D4 | Content-pack player and preloading | `app/src/story` | D2 | A sample pack plays from start to end |
| D5 | Offline queue and resume (X4) | `app/src/offline` | D2 | Closing mid-walk returns to the last completed beat |
| E3 | Listening, Clue and Case closed screens | `app/src/screens` | E1 | They pass the UI checks on a phone |
| F2 | All clips, captions and content pack | `story/packs` | F1 | Schema passes and every clip has been heard |
| G2 | Accuracy report and contract tests | `quality/` | G1, C2 | At least 27 of 30 correct, or thresholds are changed and retested |

**Gate 2:** a teammate completes the whole walk without help.

### Wave 3: full product, 27 December 21:00 to 28 December 13:00

| ID | Build | Writes in | Needs | Done when |
| --- | --- | --- | --- | --- |
| A3 | Signed Android app and download page (X7) | `app/android/`, `ops/` | A1 | It installs on a clean phone |
| B5 | Reports, complaint and map endpoints | `server/**/report` | B3, C3 | Drafts stay private; confirmed reports appear on the map |
| B6 | Short-lived handoff link (X6, P1) | `server/**/handoff` | B4 | It expires, can be revoked and works once |
| C5 | Daily spending cap and failure drill | `server/**/sarvam/support` | C4 | The walk finishes with Sarvam blocked |
| D6 | Desk demo and QR code (D1 to D3, X5) | `app/src/demo` | D4 | A laptop user finishes in 90 seconds |
| E4 | Review, Map and laptop layouts | `app/src/screens` | E1 | All states work with mocks, then the real API |
| F3 | README, captions and video script | `README.md`, `story/` | F2 | A new developer can run the project |
| G3 | VAPT checks, load test and device tests | `quality/` | B5, C5, D6 | The release gate below passes |

**Gate 3:** freeze features at 1 PM on 28 December.

### Wave 4: win it, 28 December 13:00 to 29 December 20:00

1. Test with five new people on the afternoon of 28 December and the morning of 29 December.
2. Fix only failed checks, one owner per bug.
3. Film while fixes continue in a separate copy.
4. Test the final public link and Android app on clean devices.
5. Tag the release and submit by 8 PM.

## Domain design

Walk and Street Report are the core. Sarvam, audio files and the database are details around them.

| Context | Owns | Never does |
| --- | --- | --- |
| Walk | One walk, its answers, steps and progress | Call Sarvam directly |
| Answer Understanding | Turning words into a result | Save data or choose story audio |
| Street Report | Drafts, corrections, confirmation and complaints | Publish without the walker’s approval |
| Story Content | Beats, questions, clues and captions | Contain application rules |

### Aggregates

**Walk** is the root for its accepted answers:

- One client answer ID produces one result, even after retries.
- Each question accepts one answer. A tap that arrives first beats late speech.
- A finished walk accepts no new answers.
- Demo walks can create only demo reports.

**StreetReport** is a separate root, because it lives longer than the walk:

- It starts as DRAFT.
- Only its walker can edit, confirm or delete it.
- Confirmation needs a valid type and location.
- It keeps the point of the answer, never the route.
- Only CONFIRMED and FIXED reports can be public. Demo reports never can.

### Value objects

`WalkId`, `ReportId`, `ClientAnswerId`, `BeatId`, `ProblemType`, `Confidence`, `GeoPoint`, `Transcript`, `Finding`, `StepCount`

Each checks itself when created. For example, `Confidence` must be from 0 to 1, and `GeoPoint` rejects impossible coordinates.

### Events

| Event | What reacts |
| --- | --- |
| `AnswerAccepted` | Street Report creates one draft per finding |
| `WalkFinished` | Summary becomes available |
| `ReportConfirmed` | Report appears on the public map |

Events stay inside the service for now. The answer and its drafts save in one transaction. Add an outbox only when another system must receive events reliably.

## Hexagonal structure

**Dependencies point inward.** Domain code imports only Java. Application code uses the domain and ports. Adapters may use Spring, SQL and Sarvam.

```text
walk-the-plot/
  contracts/        openapi.yaml, content-pack.schema.json, examples/
  server/src/main/java/com/walktheplot/
    walk/
      domain/       Walk, Answer, value objects, events
      application/  StartWalk, SubmitAnswer, FinishWalk, ports
      adapter/      in/web, out/persistence
    understanding/
      domain/       AnswerEvaluator, DecisionPolicy, Assessment
      application/  ports
      adapter/      out/sarvam: speech, decision, language, support
    report/         domain, application, adapter
    handoff/        domain, application, adapter
    tester/         domain, application, adapter: sign-ups for the closed test
    account/        domain, application, adapter: optional sign-in, daily records and solved cases
    bootstrap/      Spring wiring and configuration
  app/src/
    walk/           pure TypeScript rules and state machine
    story/          content-pack player
    platform/       motion, audio, location, storage: web and Android
    offline/  demo/  api/
    ui/  screens/
  app/android/
  story/packs/
  quality/          answers, sensor recordings, load and security tests
  ops/              Docker Compose (dev + prod), host nginx config, backup, deployment
```

### Server ports

```java
public interface SpeechToText {
    Transcript transcribe(AudioClip clip, Language language, Duration budget);
}

public interface ProblemClassifier {
    ProblemProbabilities classify(Transcript transcript, Duration budget);
}

public interface AnswerEvaluator {
    EvaluatorType type();
    Assessment evaluate(Transcript transcript, QuestionContext context, Duration budget);
}

public interface WalkRepository {
    Optional<Walk> find(WalkId id);
    void save(Walk walk);
}
```

Other ports: `ReportRepository`, `LineWriter`, `SpeechSynthesizer`, `ContentCatalog`, `UsageBudget` and `Clock`.

### App ports

```ts
export interface MotionSource {
  requestAccess(): Promise<'granted' | 'denied'>;
  start(onSample: (t: number, x: number, y: number, z: number) => void): () => void;
}
export interface Recorder {
  record(options: { maxMs: number; silenceMs: number }): Promise<Blob>;
  stop(): void;
}
```

The desk demo is just another `MotionSource` and `Recorder`. The player doesn’t know the difference.

### SOLID in this codebase

| Principle | Our rule |
| --- | --- |
| Single responsibility | A controller translates HTTP; a use case coordinates; the domain decides |
| Open/closed | A new mode adds an evaluator and content pack, not an `if` in SubmitAnswer |
| Liskov substitution | Fake and real adapters pass the same contract tests |
| Interface segregation | Speech, decisions and writing are separate ports, not one `SarvamService` |
| Dependency inversion | Use cases receive ports through constructors |

ArchUnit tests fail the build if domain code imports Spring, SQL or an adapter. Don’t add an interface when only one implementation makes sense and it isn’t an outside dependency.

## Contracts to freeze first

`contracts/openapi.yaml` is the source of truth. Change it only after both people agree, in one small commit named `K2:`.

### API

Every path starts with `/api/v1`. Private calls send the walk token in `X-Walk-Token`, never in the URL.

| Method and path | Success | Important failures |
| --- | --- | --- |
| `POST /walks` | 201: walk ID, token, pack URL | 400, 429 |
| `POST /walks/{id}/answers` | 200: answer result | 400, 401, 409, 413, 415, 429 |
| `POST /walks/{id}/answers/tap` | 200: answer result | 400, 401, 409 |
| `GET /walks/{id}/answers/{answerId}/echo` | 200: audio, or 204: use recorded clue | 401, 404 |
| `POST /walks/{id}/finish` | 200: same result if repeated | 401 |
| `GET /walks/{id}/summary` | 200: steps, clues and drafts | 401, 404 |
| `PATCH /reports/{id}` | 200: updated report | 400, 401, 404, 409 |
| `POST /reports/{id}/complaint` | 200: complaint text | 401, 404, 409, 429 |
| `GET /reports?bbox=` | 200: at most 200 public reports | 400, 429 |
| `POST /walks/{id}/handoff` (P1) | 201: one-use code, valid 24 hours | 401, 429 |
| `POST /handoffs/redeem` (P1) | 200: token limited to that walk | 404, 429 |
| `POST /testers` | 204: email saved for the closed test on Google Play, same reply if repeated | 400, 429 |
| `POST /auth/google` | 200: account token, its expiry and the account | 400, 401, 429, 503 |
| `POST /auth/logout` | 204: this token no longer works | 401 |
| `GET /me` | 200: the account | 401 |
| `PATCH /me` | 200: updated account | 400, 401 |
| `DELETE /me` | 204: the account and everything saved with it is deleted | 401 |
| `GET /me/days?from=&to=` | 200: daily totals across all devices | 400, 401 |
| `PUT /me/days` | 200: the uploaded dates, as totals across all devices | 400, 401, 429 |
| `GET /me/summary?today=` | 200: streak, totals and personal bests | 400, 401 |
| `GET /me/progress` | 200: solved cases | 401 |
| `PUT /me/progress` | 200: every solved case, old and new | 400, 401, 429 |

**Cases and languages.** `POST /walks` takes two optional fields. `language` is a BCP 47 tag; `case` is a case ID such as `ulti-ghadi`. Without them the server plays its default language and the first case, so older app versions keep working. A pack ID is `<case>-<language code>`, for example `ulti-ghadi-ta`. The order of cases, and which one is open, live in the app: finishing a case opens the next one on that device. A walk never needs an account, so the server does not check the order; a locked case is a nudge, not a secret.

The echo, handoff and tester paths are technical additions to the product document.

### Accounts and daily records (Phase 5)

**Signing in is optional.** Signed out, everything stays on the phone and every other path works as before. Account calls send the token in `X-Account-Token`, never in the URL. A walk token never opens an account, and an account token never opens a walk or report.

- **Sign-in.** The app sends the Google ID token once. The server checks its signature, issuer, audience (our web client ID, on the web and on Android) and expiry. A bad token is 401 `GOOGLE_TOKEN_INVALID`. If Google’s keys can’t be loaded, it is 503 `SIGN_IN_UNAVAILABLE`.
- **What we keep.** Google’s account ID (`sub`), height if given, daily totals and solved cases. Not the name, email or photo: the app may show the email from the ID token, but it doesn’t send it anywhere else.
- **Token.** Random 256-bit, stored only as a SHA-256 hash, valid for 90 days. Then the walker signs in again. A missing, wrong or expired token is 401 `ACCOUNT_TOKEN_INVALID`.
- **Days.** `date` is the calendar day on the phone. A device uploads **its own** counts for up to 100 days at a time, with a random `deviceId` that the app makes. The server keeps one row per device and day, and a value there only grows, so a repeated or late upload changes nothing.
- **In the app.** Walks are saved on the phone first and copied to the account when the app opens, comes back online or finishes a walk. The app shows its own days plus what other devices added. Signing out keeps the phone's record; clearing the phone's record signs out. With no `GOOGLE_CLIENT_ID` at build time, nothing about accounts is shown.
- **Totals.** Steps, active seconds, walks and solved cases are added up across devices. `longestWalkSeconds` is the longest one. Active seconds stop at 86,400 a day.
- **Never upload totals that came from the server**, or other devices’ steps would count twice. The app keeps its own counts apart from the merged ones. After “clear data on this phone” it makes a new `deviceId`, because the old rows can’t shrink.
- **Limits per day and device:** 345,600 steps (4 a second), 86,400 active seconds, 1,000 walks and 1,000 solved cases. A date later than tomorrow in UTC is 400.
- **Summary.** Uses the rules in `app/src/activity`: a walk day is 600 active seconds, and the streak ends today or yesterday. The phone sends `today`, because only it knows the local date. The server returns steps, not distance; the app works out distance from height.
- **Progress.** Solved cases are a union: a case is never un-solved.
- **Deleting.** `DELETE /me` removes the account, sessions, days and solved cases at once. Walks and reports hold no account ID, so they stay under their own rules.

### Voice answer request

Multipart fields: `audio`, `clientAnswerId`, `beatId`, `lat`, `lng` and `accuracyM`. Location fields are optional. The server ignores any problem type sent by the app.

**Sarvam trouble isn’t an HTTP error.** Return 200 with `NEEDS_TAP`, so the story continues.

### Error format

```json
{
  "type": "https://walktheplot.app/errors/answer-already-accepted",
  "title": "This question already has an answer",
  "status": 409,
  "code": "ANSWER_ALREADY_ACCEPTED",
  "requestId": "req_7f2"
}
```

The address above is a placeholder until we have a domain. Never return a stack trace, SQL detail or Sarvam error to the user.

### Enums

| Name | Values |
| --- | --- |
| ProblemType | POTHOLE, GARBAGE, STREETLIGHT |
| ClueKey | POTHOLE, GARBAGE, STREETLIGHT, CLEAR |
| Outcome | PROBLEM, CLEAR, UNCLEAR, NEEDS\_TAP, STOP |
| ReportStatus | DRAFT, CONFIRMED, FIXED, DELETED |
| BeatType | NARRATION, QUESTION, ENDING |
| EvaluatorType | STREET; EXAM is reserved |

### Content-pack rules

- Every pack has an ID, version, language, evaluator, first beat and beat list.
- Every `next` value points to an existing beat, and every path reaches ENDING.
- Every audio file has a caption, duration and SHA-256 checksum.
- Every STREET question has clips for all four clue keys.
- A published version never changes. Fixes create a new version.
- Voiced languages are the 11 that Bulbul speaks: English, Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia (`od-IN`, as Sarvam writes it), Punjabi, Tamil and Telugu.
- Text in a language stays marked Beta in the app until a native speaker has approved its clips.

## Web and Android app

**Keep the walk rules in plain TypeScript.** React displays the state; it doesn’t decide it. This lets us test a whole walk without a phone.

### State machine

Write one pure function: `next(state, event) -> { state, effects }`. Effects are instructions such as `PLAY_AUDIO`, `START_RECORDING` and `SEND_ANSWER`. Use the states and timings in the product requirements.

| Case | Expected behaviour |
| --- | --- |
| Walker stops at a road crossing | Pause, one gentle line, then silence |
| Walker taps before the speech result | Accept the tap; ignore the late result |
| Phone call, or the browser page sent to background | Stop recording, save progress, enter PAUSED |
| Android app with the screen off or in the background | The walk goes on through a foreground service (`PocketWalkService`); a phone call still pauses it |
| Same event arrives twice | State and effects don’t repeat |
| User denies the microphone | Go straight to tap answers |

Give every answer request a sequence number. Ignore any reply that doesn’t match the current question and number.

### Step detection

Use the size of the acceleration, not its direction, so phone position matters less.

```ts
export class StepDetector {
  private mean = 9.81; private dev = 0; private above = false;
  private last = -1e9; private steps: number[] = [];

  push(t: number, x: number, y: number, z: number) {
    const m = Math.hypot(x, y, z);
    this.mean += 0.02 * (m - this.mean);
    const d = m - this.mean;
    this.dev += 0.02 * (Math.abs(d) - this.dev);
    const high = Math.max(0.7, 0.8 * this.dev);
    if (!this.above && d > high && t - this.last > 300) {
      this.above = true; this.last = t; this.steps.push(t);
    }
    if (d < high * 0.3) this.above = false;
    this.steps = this.steps.filter(s => t - s <= 3000);
  }
  isWalking(t: number) { return this.steps.filter(s => t - s <= 3000).length >= 3; }
  isStopped(t: number) { return t - this.last >= 4000; }
}
```

**Tested only on simulated data.** A JavaScript version counted every step in 16 synthetic one-minute walks, at 30 and 60 readings a second, with no false stops. It noticed walking in 1 to 1.4 seconds. Test hand, pocket and bag positions on real phones before trusting it.

### Audio

- Unlock audio and request permissions from the Start tap.
- Finish Tara’s question and chime before opening the microphone.
- Stop after 1.5 seconds of silence, a tap or 12 seconds.
- Pick a recording format the phone supports. Saaras accepts WebM, MP4, OGG and WAV.
- Download the pack’s first three beats before Start, then stay two beats ahead.
- Pause cleanly for calls, Bluetooth changes and other audio.

### Android

- Declare **both** `RECORD_AUDIO` and `MODIFY_AUDIO_SETTINGS`; Capacitor needs both for microphone access.
- Declare location permissions and ask for them only when needed.
- Mark the microphone as optional hardware, so tap-only phones can install the app.
- Allow only our API address. Block unencrypted traffic.
- The app’s own pages run from `https://localhost`, so the server’s CORS list must include exactly that address.

### Offline and seamless

- Save the pack version, beat, steps and waiting answers in IndexedDB after each completed beat.
- Store waiting taps, not voice recordings. If voice can’t be sent, ask for a tap.
- Send waiting answers in order with their original IDs.
- Keep the old pack until its walk ends, even if a new version is released.
- Use the same screens on web and Android. Only `platform/` may contain platform checks.

## Voice pipeline

**The clue must play within 4 seconds in most cases, and the app shows taps after 5.** The server therefore gives itself 4.5 seconds.

1. Check the token, size, file type and limits.
2. Look up `clientAnswerId`. Return the saved result if it already exists.
3. Send audio to Saaras, with 2.5 seconds at most.
4. Send the transcript to Prism, with 1 second at most.
5. Apply our decision rules.
6. Save the answer and drafts in one short transaction.
7. Return the result. Create the echo line afterwards, if time and budget allow.

Never keep a database transaction open during a Sarvam call. Retry a dropped connection once only if at least 1.5 seconds remain. Don’t retry a rejected request.

### Sarvam adapters

| Port | Request | Watch for |
| --- | --- | --- |
| SpeechToText | [`POST https://api.sarvam.ai/speech-to-text`](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/rest-api), multipart, `saaras:v4`, `codemix` | Key goes in `api-subscription-key`; clips up to 30 seconds |
| ProblemClassifier | [`POST https://api.sarvam.ai/v2/systemone`](https://docs.sarvam.ai/api/token-factory/models/sarvam-prism), `sarvam-prism` | Only `type`, `instructions` and `criteria` per question; extra fields (and `temperature`, `stream`) return 422 |
| LineWriter | [`POST https://api.sarvam.ai/v2/chat/completions`](https://docs.sarvam.ai/api/token-factory/models/sarvam-105b), `sarvam-105b-conversations` | `response_format` supports `json_object` and `json_schema`; set `max_tokens` explicitly on v2 |
| SpeechSynthesizer | [`POST https://api.sarvam.ai/text-to-speech`](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/rest-api), `bulbul:v4-flash` | Reply is `{"audios": ["<base64>"]}`; name the model, because the default is `bulbul:v3`; `output_audio_codec: mp3` is available; speakers look like `simran_hi_news` |

All four accept the key in `api-subscription-key`; `Authorization: Bearer` also works. A bad key returns 403, no credits 402, rate limit 429. Saaras accepts up to 50 `keyterms` (64 characters each) with `saaras:v4`.

**Prism reply shape:** `{"answers": {"pothole": {"type": "noul", "noul": 0.93}, "overall": {"type": "choice", "choice": "problem", "confidence": 0.8, "probabilities": {...}}}}`. `noul` is the probability of yes.

### Prism request

```json
{
  "model": "sarvam-prism",
  "state": { "question": "Aage raasta kaisa hai?", "answer": "bada gadda hai, light bhi band hai" },
  "questions": {
    "pothole": { "type": "noul", "instructions": "Does the speaker say there is a pothole or broken road here now?" },
    "garbage": { "type": "noul", "instructions": "Does the speaker say there is garbage here now?" },
    "streetlight": { "type": "noul", "instructions": "Does the speaker say a streetlight here is not working now?" },
    "overall": {
      "type": "choice",
      "instructions": "Classify the speaker's answer.",
      "criteria": {
        "problem": "Reports at least one street problem",
        "clear": "Says the street is fine",
        "unclear": "Does not answer or cannot be understood",
        "stop": "Asks to stop or end the walk"
      }
    }
  }
}
```

`noul` is Sarvam’s documented name for a yes/no question, not a typing mistake.

### Decision order

1. `stop` at 0.75 or higher returns STOP.
2. Accept every problem at 0.75 or higher.
3. If none is accepted but one is at least 0.45, return NEEDS\_TAP.
4. `clear` at 0.75 or higher returns CLEAR.
5. Everything else returns UNCLEAR; the second time, NEEDS\_TAP.

If one problem is certain and another is doubtful, accept the certain one. The user can add the other during review.

### Safe AI output

- Treat the transcript as untrusted text. AI receives no tools, keys or private report data.
- Accept an echo line only if it is one sentence, has at most 15 words and contains no link or phone number.
- Build the complaint’s facts in code. If the AI adds facts or fails, use our fixed template. Code then adds a Google Maps link to the same rounded place.
- Let the user read and edit every complaint before sharing it.

## Database

PostgreSQL enforces the most important rules, even if two requests arrive together. B3 must run this migration against a real PostgreSQL container; it is a design and hasn’t been executed yet.

```sql
CREATE TABLE walk (
  id              uuid PRIMARY KEY,
  token_hash      bytea NOT NULL UNIQUE,
  pack_id         varchar(80) NOT NULL,
  pack_version    integer NOT NULL,
  is_demo         boolean NOT NULL DEFAULT false,
  started_at      timestamptz NOT NULL,
  ended_at        timestamptz,
  steps           integer NOT NULL DEFAULT 0 CHECK (steps >= 0),
  active_seconds  integer NOT NULL DEFAULT 0 CHECK (active_seconds >= 0),
  version         bigint NOT NULL DEFAULT 0
);

CREATE TABLE answer (
  id                uuid PRIMARY KEY,
  walk_id           uuid NOT NULL REFERENCES walk(id) ON DELETE CASCADE,
  client_answer_id  uuid NOT NULL,
  beat_id           varchar(40) NOT NULL,
  source            varchar(8) NOT NULL CHECK (source IN ('VOICE', 'TAP')),
  outcome           varchar(16) NOT NULL CHECK (
                      outcome IN ('PROBLEM', 'CLEAR', 'UNCLEAR', 'NEEDS_TAP', 'STOP')),
  transcript        varchar(1000),
  result            jsonb NOT NULL,
  accepted          boolean NOT NULL,
  created_at        timestamptz NOT NULL,
  UNIQUE (walk_id, client_answer_id)
);
CREATE UNIQUE INDEX one_accepted_answer_per_question
  ON answer (walk_id, beat_id) WHERE accepted;

CREATE TABLE report (
  id          uuid PRIMARY KEY,
  walk_id     uuid REFERENCES walk(id) ON DELETE SET NULL,
  answer_id   uuid REFERENCES answer(id) ON DELETE SET NULL,
  is_demo     boolean NOT NULL,
  type        varchar(16) NOT NULL CHECK (type IN ('POTHOLE', 'GARBAGE', 'STREETLIGHT')),
  lat         double precision CHECK (lat BETWEEN -90 AND 90),
  lng         double precision CHECK (lng BETWEEN -180 AND 180),
  accuracy_m  real CHECK (accuracy_m >= 0),
  note        varchar(300),
  status      varchar(12) NOT NULL CHECK (status IN ('DRAFT', 'CONFIRMED', 'FIXED', 'DELETED')),
  created_at  timestamptz NOT NULL,
  version     bigint NOT NULL DEFAULT 0,
  CHECK (status NOT IN ('CONFIRMED', 'FIXED') OR (lat IS NOT NULL AND lng IS NOT NULL)),
  UNIQUE (answer_id, type)
);
CREATE INDEX public_report_area
  ON report (lat, lng) WHERE status IN ('CONFIRMED', 'FIXED') AND NOT is_demo;
```

- **Accepted answers:** PROBLEM, CLEAR and STOP. UNCLEAR and NEEDS\_TAP leave the question open for another answer.
- **Tester emails:** kept only for the Google Play tester list and deleted after 90 days. No API returns them; read them on the server with `ops/testers.sh`.
- **Accounts:** `account`, `account_session`, `account_day` and `account_case`, all removed by `DELETE /me`. No walk or report row points to an account.
- **Transcripts:** delete them after 7 days. The report keeps only its type and the user’s approved note.
- **Deleted reports:** erase location and note at once.
- **Unfinished walks:** delete them after 24 hours, with drafts the user never confirmed.
- **Later:** add PostGIS when the map needs distance search or grouping.

## Test plan

**For every rule: write a failing test, make it pass, then clean up.** Agents commit the test with the code and note the failing result in the task card.

### Write these tests first

| Owner | First failing test |
| --- | --- |
| B1 | A finished walk rejects a new answer |
| B1 | An unconfirmed or demo report can never become public |
| B2 | The same client answer ID returns the same result and creates no second report |
| B2 | A tap accepted first beats a late voice result |
| C2 | “Gadda nahi hai” doesn’t create a pothole |
| C2 | “Bada gadda hai, light bhi band hai” creates two findings |
| C4 | When Saaras takes 10 seconds, the server returns NEEDS\_TAP within 4.5 |
| D1 | A stopped walker is detected after 4 seconds |
| D2 | A late answer for question 1 can’t affect question 2 |
| D5 | Reopening the app resumes from the last completed beat |

```java
@Test
void repeated_answer_returns_the_first_result() {
    var command = anAnswer().withClientAnswerId(ID).saying("bada gadda hai");

    var first = submitAnswer.handle(command);
    var second = submitAnswer.handle(command);

    assertThat(second).isEqualTo(first);
    assertThat(reports.forWalk(WALK)).hasSize(1);
    assertThat(speechToText.calls()).isEqualTo(1);
}
```

### Test levels

| Level | Covers | Runs |
| --- | --- | --- |
| Unit | Domain, decision rules, step detector, state machine | Every save and every push |
| Architecture | Import rules, using ArchUnit | Every push to main |
| Adapter | PostgreSQL in Testcontainers; Sarvam replies through WireMock | Every push to main |
| Contract | Server and app against OpenAPI; packs against JSON Schema | Every push to main |
| Browser | Full demo walk with Playwright | Every push to main |
| Live Sarvam | 30 labelled answers | By hand before each gate, to control cost |
| Real phone | Street walk in browser and Android app | Every gate |
| Visual | All screens and states at 360 pixels, large phone and laptop | Every UI commit |

Require at least 90% branch coverage for domain, decision and state-machine code. Don’t chase coverage in wiring or visual code.

### Failures we must rehearse

Turn off Sarvam, the network, the microphone, motion and location, one at a time. **The user must still finish the walk each time.**

## Security and VAPT

The largest risks are exposed location data, a leaked Sarvam key and someone spending our credits. We use OWASP Top 10:2025 as the checklist, and aim for the relevant Level 1 checks in [OWASP ASVS 5.0](https://github.com/OWASP/ASVS).

| Threat | Control | Proof |
| --- | --- | --- |
| Reading another person’s walk | Random 256-bit token per walk; save only its SHA-256 hash; check ownership in every use case | Two-user test on every private endpoint |
| Forged or replayed sign-in | Check the ID token’s signature, issuer, audience and expiry; never trust an ID sent beside it | Tests with a fake key set |
| Reading another person’s record | Every `/me` path finds the account only from the token; no account ID in a path or reply | Two-user test |
| Stolen token | Keep it out of URLs and logs; expire it 24 hours after the walk | Log scan and expiry test |
| Leaked Sarvam key | Server environment only; secret scan before merge; replace the key if exposed | Search the website and APK files |
| Credit theft | Limits per IP address and walk, plus a daily spending cap | Automated flood test |
| Dangerous upload | At most 1 MB; check actual file type and length; never execute it or save it to disk | Fake, huge and broken files |
| SQL or script injection | Bound SQL values, React escaping, strict content policy, no raw HTML | Injection tests in note and transcript |
| Prompt injection | AI has no tools; fixed outputs; code validates every reply | “Ignore instructions” test answers |
| Location exposure | No route, name, token or exact time on the map; confirmed reports only | Inspect the public reply |
| Cross-site requests | Allow only our website and `https://localhost`; use a header token, not cookies | Requests from another origin fail |
| Unsafe packages | Locked versions, dependency and container scans | CI report |
| Altered Android app | Release signing; key stored outside the repo; backup and unencrypted traffic off | Inspect the final APK |
| Fake reports | Drafts first, limits, “reported by a walker” label, quick hide control | Abuse drill |

### Starting limits

| Action | Limit |
| --- | --- |
| Start a walk | 30 an hour per IP address (code default); **120 in production** for the judging window, where many people share one Wi-Fi address |
| Voice answers | 8 per walk and 30 a minute per IP address |
| Public map | 60 requests a minute per IP address |
| Redeem a handoff code | 10 attempts an hour per IP address |
| Sign up as a tester | 20 an hour per IP address |
| Sign in with Google | 30 an hour per IP address |
| Upload days or solved cases | 60 an hour per account |

Many users can share one mobile network address, so watch blocked requests and raise limits if real users are affected. The walk-start and voice-answer limits are set by `RATE_LIMIT_START_WALK` and `RATE_LIMIT_VOICE_ANSWER` without a rebuild.

### VAPT steps

1. **Every push to main:** Gitleaks for secrets, Semgrep for code, Trivy for packages and containers.
2. **27 December, Wave 2:** ZAP baseline scan against our own staging site.
3. **28 December:** test ownership, uploads, limits, CORS, injection and report privacy by hand.
4. **28 December:** inspect the APK for secrets, permissions, debug mode and unencrypted traffic.
5. **29 December:** retest every fix and save the evidence in `quality/security/`.

Test only our own systems. Never scan or load-test Sarvam; use fake replies instead.

### Release gate

- [ ] No open Critical or High finding
- [ ] Every Medium finding has an owner, a reason and a fix date
- [ ] No secret in Git history, website files or APK
- [ ] One user can’t access another user’s walk or report
- [ ] Data deletion and token expiry work
- [ ] Privacy note matches what the app really does

This is our own VAPT, not a certificate. Get an independent test and a legal review of Indian data-protection duties before a wide public launch.

## Scale, reliability and deployment

**Sarvam’s request limit will bind before our server does.** The pay-as-you-go plan [allows](https://docs.sarvam.ai/api/getting-started/rate-limits) 150 speech requests, 120 Prism requests and 60 chat requests a minute, per account. With up to 4 voice answers in a 10-minute walk, speech supports about 375 walkers at once and Prism about 300 if answers arrive evenly. Chat (echo lines and complaints) at 60 a minute binds first, so echo lines are the first thing to turn off. Plan for fewer walkers, because answers arrive in bursts.

| When | Change |
| --- | --- |
| Hackathon | One server, PostgreSQL, cached static audio, limited concurrent Sarvam calls |
| Speech use stays above 70% of the limit | Upgrade the Sarvam plan before adding servers |
| One server isn’t enough or downtime matters | Run two stateless servers; move shared limits to Redis |
| Audio traffic grows | Put packs and clips behind a CDN |
| Complaint filing needs retries | Add an outbox and a worker |
| One module needs separate scaling or a separate team | Split that module into a service |

### Protecting the walk

- Give speech, decisions and writing separate connection limits, so a slow writer can’t block answers.
- Open a circuit breaker after repeated failures. Return taps immediately while it is open.
- Turn off echo lines first when the budget or rate limit is low. Keep answer understanding longest.
- Health checks must not call Sarvam. Its failure must not restart our server.

### Rough cost per walk

| Item | Estimate before GST |
| --- | --- |
| Speech: 4 answers of about 8 seconds, at ₹0.49 a minute | ₹0.26 |
| Echo voice: 4 lines of about 100 characters, at ₹2 per 1,000 | ₹0.80 |
| Prism and 105B text | A few paise |
| **Total** | **About ₹1.10** |

Turning off echo lines cuts this to roughly ₹0.30. Prices can change, so C4 records actual use. **The daily spending cap is ₹150**, enforced by C5.

### Monitoring

| Watch | Act when |
| --- | --- |
| Answer time | More than 1 in 20 answers takes over 5 seconds |
| NEEDS\_TAP rate | Above 25% over 20 answers |
| Sarvam errors and rate limits | Any rate-limit reply, or errors above 5% |
| Spending | 50%, 80% and 100% of the daily cap |
| Walk completion by beat | Many users leave at the same beat |
| Server errors | More than 1% over 5 minutes |

Give each request an ID. Never log audio, transcripts, exact locations, tokens or keys.

### Deployment

1. CI builds one server image and one web image from the same commit and pushes both to GHCR, tagged `latest` and with the commit SHA.
2. The deploy job runs automatically after a push to `main`: copy the compose file, write `.env.prod` from GitHub environment secrets, pull, restart, and poll the health check.
3. Smoke tests start a walk, submit a sample answer and finish it.
4. A person approves production.
5. Production keeps the previous image for quick rollback.

Database changes must work with both the old and new server version. Back up before every release and practise one restore. Use feature flags for echo lines, handoff links and map publishing.

## Extending to Exam Case

**Exam Case adds a new pack source and evaluator. It doesn’t change step detection, the player, the recorder or SubmitAnswer.**

| Part | Reused | Added later |
| --- | --- | --- |
| Walk | States, steps, pause, resume | None |
| Story player | Beats, captions, preloading | None |
| Content | Pack format and validation | Builder that turns a PDF chapter into a pack |
| Understanding | `AnswerEvaluator` port | `ExamEvaluator`: correct, partly correct or wrong, with a page number |
| Results | Walk summary | Known points and weak points |
| Reports | Not used | Exam answers never create street reports |

### Order of work after the hackathon

1. Add private, expiring PDF upload with malware and page limits.
2. Extract text and keep page numbers.
3. Create key points; ask a person to review the first sets.
4. Generate questions, summary audio and an exam pack.
5. Add `ExamEvaluator` with its own labelled tests.
6. Add missed questions later in the same walk.

To prove the design now, G2 adds a test-only evaluator without editing SubmitAnswer. **Don’t build any other Exam Case code during the hackathon.**

The same design supports new languages through packs, new problem types through the STREET evaluator, and city filing through a `ComplaintSubmission` port.

## How agents work together

Each agent takes one card, works in its own Git worktree and changes only that card’s folders. The full working rules are in [`AGENT.md`](../../AGENT.md); task cards and the claim protocol are in [`tasks/`](../../tasks/README.md).

1. Read this card, the contract and linked requirement IDs. State any conflict before coding.
2. Write the first failing test.
3. Build the smallest complete change. Use fakes outside your lane.
4. Run format, tests and scans.
5. Rebase on `main`, run the card’s verify commands, mark the card DONE and push straight to `main` with the card ID in the commit message. Put evidence and UI screenshots in `quality/`.
6. A different agent or the other person reviews recent commits at each sync. A person approves security, contracts, story and UI.
7. Update the card before taking another.

**Stop and ask a person when** a contract must change, two sources disagree, a real secret is needed, or a task fails twice for the same reason. Don’t guess and don’t disable a failing test.

### No AI attribution

**Code, commits and pull requests must not carry AI attribution.** This applies to every agent and tool.

- No “Generated with”, “Written by AI” or similar lines in code, comments, commit messages, PR titles or PR descriptions.
- No `Co-Authored-By` lines for AI tools, and no AI tool links, badges or signatures.
- No AI tool names in branch names, such as `claude/` or `copilot/`. Use the card ID: `b2-submit-answer`.
- Commit with the responsible teammate’s own Git name and email. That person reviews the change and answers for it.
- Turn off automatic attribution in each tool before the first commit. The `commit-msg` hook rejects these lines.

Naming Sarvam as part of the product is fine and required in the README. If the hackathon asks how we used AI tools, we answer truthfully.

### Starter prompt

```text
You are the owner of card {{ID}} for Walk the Plot.

Read first:
1. Product requirements: sections linked to {{requirement IDs}}
2. Technical solution: your card, contracts, structure and test plan
3. contracts/openapi.yaml and contracts/content-pack.schema.json

Goal: {{Build}}
You may write only in: {{Writes in}}
Dependencies: {{Needs}}. Use the provided fakes if one is not merged.
Done when: {{Done when}}

Work test-first. Keep domain code free of frameworks.
Do not change contracts, add services, commit secrets or build later phases.
Do not add AI attribution to code, comments, commits, branches or PRs:
no "Generated with" lines, AI co-authors, tool links or signatures.
Check current official documentation before calling an external API.
For UI, finish every state and attach phone and laptop screenshots.

Claim the card in tasks/ first. Commit to main with the card ID when done.

Return: summary, files changed, tests run with results, risks and next card unblocked.
```

### Definition of done

- [ ] The card’s check passes, with evidence, and the code, commits and PR carry no AI attribution
- [ ] Tests cover success, failure, retry and late replies where relevant
- [ ] Architecture, contract and security checks pass
- [ ] Logs contain no private data
- [ ] UI meets the product quality rules on a real phone
- [ ] A teammate can switch the feature off or roll it back

## Open questions

- [x] Hosting: our VPS (shared with mdify). Docker Compose with the web container bound to `127.0.0.1`; host nginx + certbot terminates TLS for one subdomain that serves both the app and `/api`. GitHub Actions builds images to GHCR and deploys over SSH, with secrets in a GitHub environment, as in mdify. The subdomain is supplied at A1.
- [x] Lanes: Person 1 runs A, B, C and G; Person 2 runs D, E and F.
- [x] Daily Sarvam spending cap: ₹150.
- [x] Sarvam key: only in each machine's gitignored `.env` and the VPS environment.
- [x] First web deploy: Vercel via the GitHub integration (root `app/`), right after K1; the VPS follows once the subdomain is supplied.
- [ ] Where does the API run while the web app is on Vercel and before the subdomain exists?
- [ ] Where will the Android signing key be stored? (Never in the repo.)
- [ ] Does every teammate have permission from their employer to join, where needed?

## Sources

Checked on 26 December 2026; some pages were read from copies saved a day or two earlier.

- [Product requirements](../brd/product-requirements.md)
- Sarvam: [rate limits](https://docs.sarvam.ai/api/getting-started/rate-limits), [text to speech API reference](https://docs.sarvam.ai/api-reference/text-to-speech/convert), [chat completions](https://docs.sarvam.ai/api/token-factory/chat-completions), [Prism](https://docs.sarvam.ai/api/token-factory/models/sarvam-prism), [speech to text](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/rest-api) and [105B](https://docs.sarvam.ai/api/token-factory/models/sarvam-105b)
- From search listings only: Sarvam [prices](https://www.sarvam.ai/api-pricing); [Spring Boot versions](https://stevenpg.com/references/spring-version-compatibility/); [Capacitor microphone permissions](https://github.com/Web-Programming-uce/SkillCheck/pull/30); [OWASP Top 10:2025](https://owasp.org/Top10/2025/) and [ASVS](https://github.com/OWASP/ASVS)
