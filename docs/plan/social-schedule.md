# Walk the Plot: social and leaderboard schedule

26–29 Dec 2026 · All times are IST. Submissions close **30 Dec 00:00**.

## Rules this plan is built on

From the [hackathon page](https://www.sarvam.ai/year-end-hackathon) and [FAQ](https://www.sarvam.ai/year-end-hackathon/faq), read 26 Dec. **Check the Discord #rules channel before the first post in case anything has changed.**

| Rule | What it means for us |
| --- | --- |
| Social posts: **4 points each, up to 5 a day** | 20 posts across 4 days = **80 points**. Never post a 6th in a day; it earns nothing |
| The daily count **resets at 00:00 IST** | Post 1 of each day can go out just after midnight. Spread the rest so each one has something new to show |
| Posts go on X, LinkedIn, Instagram or another listed platform, tagging **@SarvamAI** and **@SarvamForDevs** with **#SarvamYearEndHackathon** | Every post below carries all three. X is the main channel. The same post on LinkedIn is optional reach, but only counts if the rules allow it |
| Updates are reviewed in **about 3 hours**, and **nothing is reviewed from 00:00 to 08:00** | Send the day's leaderboard update by **20:00** so it is reviewed the same day |
| Updates must use the **email registered on Luma** | Use the same email and the same team name every time |
| Ties go to whoever sent their **first update or post earlier** | Post 1 and update 1 go out **today, as soon as possible** |
| Points also come from: progress stages, **each Sarvam product used in public code**, **each day with commits**, **Indian languages**, **live link**, **demo video**, **README**, project score, and **product feedback (+10, once)** | See the points checklist below |

**Quality bar:** every post shows something real, such as a screen recording, a street clip, a test result or a commit. No filler and no claims we can't show. Judges give 90% of the score, so posts must make the product look good.

## Points checklist (non-social)

| Item | Points source | When | Owner |
| --- | --- | --- | --- |
| Commits every day (26, 27, 28, 29) | Commit days | Daily (26 Dec ✅ active) | Both |
| Sarvam products in public code: Saaras, Prism, Sarvam 105B, Bulbul | Per product | ✅ all 4 on `main` (`51b2cd1`, `f1c02d4`, `2f35bc7`, `4f3b7e3`) | P1 |
| Indian languages | Per language | Hindi voice pack live (`4f3b7e3`); i18n ready for 12 (`a5e24c5`); expand on 27 Dec | P2 |
| Live link (Vercel) | Live link | 26 Dec (in progress; `app/vercel.json` + build green) | P2 |
| README | README | Now; update daily as screens/tests land | Both |
| Demo video | Demo video | 28–29 Dec | P2 |
| Product feedback form | +10, once | **26 Dec**, after first real Sarvam use (Bulbul 70/70 already done) | P1 |
| Leaderboard progress updates | Progress stages | Daily by 20:00 | P1 |

## Daily leaderboard updates

| Day | Send by | Progress to report |
| --- | --- | --- |
| 26 Dec | **18:00** (tie-break: earlier is better) | Full-scope EOD push: contracts + `B1–B6` + `C1–C5` (all 4 Sarvam products, ₹150 cap, failure drill) + `A2/A3` + `G1` (50 labelled answers) + `F2` (70/70 Bulbul clips, `ishita_enhi_companion`) + `D1–D6` + pastel first-person street (`K3/E1`) + `E2–E4` integration + Vercel link |
| 27 Dec | 20:00 | 12 Indian languages live, real street walk results, signed Android APK tested on device |
| 28 Dec | 20:00 | Five-person outside test results, bug fixes, polish on Android/iPhone/laptop, map & complaint sharing |
| 29 Dec | **17:00** (leave time for a fix before close) | Final: 90 s demo video, live link, signed APK, README, test & security evidence |

## Post schedule (5 a day)

Media to capture is listed per post. Keep clips under 30 s, vertical 9:16 for X, with captions burned in.

### Day 1 — Fri 26 Dec: "Full-stack build day" (target: end-to-end by 23:00 IST)

| # | Time | Theme | Media |
| --- | --- | --- | --- |
| 1 | **15:00** (ASAP) | Announce the idea + visual direction | Image: `quality/screenshots/K3/walk-412.png` (pastel first-person watercolour street) |
| 2 | 17:00 | Tara's voice (Bulbul v4-flash) | 15 s audio-over-image: `story/packs/gayab-ghanti-hi/v1/audio/B1.mp3` (`ishita_enhi_companion`) over `listening-360.png` (voice ribbon + अ, అ, A) |
| 3 | 19:00 | Hinglish understanding (Saaras + Prism) | Terminal/UI clip: "bada gadda hai, light bhi band hai" → two findings, and "gadda nahi hai" → zero reports (from real API or `G1` 50-row set) |
| 4 | 21:00 | Real API + desk demo working end to end | Screen recording: 90 s desk demo (`Walk/Stop` switch, side-by-side transcript/clue/report draft, QR handoff) |
| 5 | 23:15 | Day 1 full-scope wrap | Collage: Walk + Listening ribbon + Review/Map + APK `/download` page + real commit count |

**1 · 15:00**
> We walk past the same broken streets every day. 🚶
>
> So we're building **Walk the Plot**: a first-person audio detective story that moves only while *you* walk. Inspector Tara asks what you see; one sentence moves the case *and* drafts a civic report.
>
> Soft watercolour Indian street, archways, golden-hour light — because reporting your neighbourhood shouldn't feel gloomy.
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**2 · 17:00**
> Meet Inspector Tara. 🕵️‍♀️ Her voice (`ishita_enhi_companion`) is generated with Bulbul v4-flash in Hinglish — all 70 story lines pre-recorded for ~₹14, so the plot keeps playing even on flaky mobile data.
>
> 🔊 Sound on.
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**3 · 19:00**
> You say: "bada gadda hai, light bhi band hai."
> Saaras v4 (`codemix`) hears it. Sarvam Prism decides: pothole ✅ streetlight ✅.
> Tara plays the matching clue, the next street lamp goes dark, and two report drafts are saved — from one sentence.
>
> And "gadda nahi hai"? Zero reports. Tested against our 50-answer set with negatives and noise.
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**4 · 21:00**
> Judging from a desk? 💻
> "Try at your desk" runs the case in 90 seconds — a Walk/Stop switch drives the first-person street, a sample street replaces GPS, and you see transcript → story clue → draft report side by side.
>
> No sign-up. No permissions required. <live link>
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**5 · 23:15**
> Day 1 of building Walk the Plot:
> ✅ OpenAPI + pack contracts frozen (`B1–B6`, `A2/A3`)
> ✅ All 4 Sarvam products wired: Saaras, Prism, 105B, Bulbul (+ ₹150/day cap & failure drill)
> ✅ 70/70 Hindi voice clips generated (~₹14)
> ✅ First-person pastel street, voice ribbon & offline resume (`D1–D6`, `E1–E4`)
> ✅ 50-answer test set + noise mixer (`G1`)
> Tomorrow: 12 Indian languages & real street walks. 🇮🇳
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

### Day 2 — Sat 27 Dec: "12 Indian languages & real street tests"

| # | Time | Theme | Media |
| --- | --- | --- | --- |
| 1 | 00:05 | Teaser for 12 languages | Image: `listening-360.png` (lavender→orange voice ribbon with अ, అ, A glyphs) |
| 2 | 10:00 | First real street walk | Vertical street clip: walking, stopping at crossing, Tara pauses |
| 3 | 14:00 | 12 Indian languages live | Clip switching languages on the Welcome screen (`POST /walks` with `language`) |
| 4 | 18:00 | One sentence, two results on the street | Split screen: speak outdoors → dark lamp / clue card + pinned draft |
| 5 | 22:30 | Android APK + offline resume | Clip: installing APK from `/download`, closing mid-walk, resuming same beat |

**1 · 00:05**
> One story. Twelve Indian languages. 🗣️
> Today Walk the Plot expands beyond Hindi — packs per language, one UI, and Saaras + Bulbul + Prism + 105B speaking your language.
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**2 · 10:00**
> First real street test. ☀️
> We walk, the first-person street scrolls with our real step cadence. We stop at the crossing, and Tara stops too: "Ruk kyun gaye?"
> Safety first: "Traffic pehle, Tara baad mein."
>
> Step detection runs on-device — no route tracking, no GPS breadcrumbs.
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**3 · 14:00**
> Walk the Plot now supports <N> Indian languages. 🇮🇳
> Pick your language on the Welcome screen — same mystery, same Inspector Tara, language-specific voice pack, and Saaras hears your answer in it too.
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**4 · 18:00**
> One sentence, two results. ✨
> 🗣️ "Kachra pada hai yahan"
> 🔎 Tara: the thief stopped near the garbage. Clue unlocked!
> 📍 One draft report pinned where you answered (never your full route).
> Nothing goes public until *you* review and confirm it.
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**5 · 22:30**
> Walk the Plot is on Android too — same React codebase via Capacitor 8. 📱
> Signed APK, HTTPS-only, backup off, microphone optional (tap fallback works everywhere). Close mid-walk and reopen right at your last completed beat via IndexedDB.
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

### Day 3 — Sun 28 Dec: "Story to civic report & outside testing"

| # | Time | Theme | Media |
| --- | --- | --- | --- |
| 1 | 00:05 | The mystery hook (no spoilers) | Image: brass bell art (`brass-bell.svg`) + arch framing the street |
| 2 | 10:30 | Review & complaint (Sarvam 105B) | Clip: case cards, drag Leaflet pin, edit & copy/share complaint |
| 3 | 14:00 | Failure resilience & ₹150/day cap | Short clip/diagram: Sarvam off / mic denied / offline — walk still finishes |
| 4 | 18:00 | Real street & accuracy numbers | Image: real scorecard (stops, 50-answer accuracy, 5 outside testers) |
| 5 | 22:00 | Public map of confirmed reports | Clip: pastel lamps on the OSM map, zero demo reports |

**1 · 00:05**
> The brass bell outside the community hall has vanished. 🔔
> Everyone suspects a thief. Inspector Tara isn't so sure.
> Can you solve it in a 10-minute walk?
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**2 · 10:30**
> After the walk, your clues become case cards. 🗂️
> Fix the type, drag the pin on the map, delete what's wrong, then Sarvam 105B drafts a polite complaint using **only** the facts you confirmed (with a fixed template fallback). You read and edit before sharing.
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**3 · 14:00**
> What happens if the street breaks your demo? We rehearsed every failure:
> 📵 Offline → downloaded pack keeps playing, taps queue in IndexedDB
> 🎙️ Mic denied → 4 large tap buttons
> ⏱️ Sarvam slow (>4.5 s) → circuit breaker returns taps immediately
> 💰 ₹150/day spending cap → echo lines turn off first, story never stops
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**4 · 18:00**
> We tested Walk the Plot with five people who'd never seen it. Real numbers:
> 👣 <x>/10 stops detected
> 🗣️ <y>/50 answers understood
> ✅ <z>/5 finished the walk unaided
> Including what failed, and what we fixed.
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**5 · 22:00**
> Every lamp on this map is a problem a walker saw, confirmed and chose to share. 🏮
> Demo reports never appear on it. No names, no routes — just "reported by a walker."
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

### Day 4 — Mon 29 Dec: "Ship it"

| # | Time | Theme | Media |
| --- | --- | --- | --- |
| 1 | 00:05 | Countdown | Image: Case Closed finished street |
| 2 | 11:00 | How it's built (hexagonal + 4 Sarvam APIs) | Architecture image + repo link |
| 3 | 15:00 | **Demo video** | The 90 s video |
| 4 | 18:30 | Submitted | Screenshot of the submission |
| 5 | 21:30 | Thank you + next case | Image: next-case hook + closing line |

**1 · 00:05**
> Final day of the #SarvamYearEndHackathon. ⏳
> Walk the Plot: walk to move the story, talk to fix your street.
>
> @SarvamAI @SarvamForDevs

**2 · 11:00**
> How Walk the Plot is built (hexagonal Java 21 / Spring Boot 4 + React 19 / Capacitor 8):
> 🎙️ Saaras v4 (`codemix`): hears Hinglish and <N-1> more Indian languages
> ⚖️ Sarvam Prism: decides what the walker reported (`noul` + `choice`)
> ✍️ Sarvam 105B: echo lines & facts-only complaints, with fallbacks
> 🔊 Bulbul v4-flash: Tara's voice (`ishita_enhi_companion`)
> Open source: github.com/Vinay-Singh-Chauhan/walk_the_plot
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**3 · 15:00**
> 90 seconds. One walk. One mystery. One fixed street. 🎬
> <video link>
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**4 · 18:30**
> Submitted! ✅ Walk the Plot is live on the web and Android.
> Try it at your desk or on your street: <live link>
>
> @SarvamAI @SarvamForDevs #SarvamYearEndHackathon

**5 · 21:30**
> Tara's closing line stays with us:
> "Cheezein ek din mein nahi toot-ti. Hum dekhna band kar dete hain."
> Thank you @SarvamAI @SarvamForDevs for four days of building. Case 2 is coming. 🔍
>
> #SarvamYearEndHackathon

## Before each post

- [ ] The media shows the real product, no mock-ups presented as finished
- [ ] Both handles and the hashtag are in the post
- [ ] No keys, emails, tokens, exact home locations or faces of people who didn't agree
- [ ] Placeholders (`<live link>`, `<N>`, `<x>/<y>/<z>`, `<video link>`) are replaced with real values. Skip a claim if it isn't true yet
- [ ] Count today's posts: stop at 5
- [ ] Log it below

## Log

| Day | # | Time posted | Platform | Link |
| --- | --- | --- | --- | --- |
| 26 Dec | 1 | | X | |
