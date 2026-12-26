# 90-second video: shot list

Follows "90-second video" in the [product requirements](../../docs/brd/product-requirements.md). Captions are in [captions.srt](captions.srt), and the cue numbers below match it. Nothing has been filmed yet.

- **STREET:** film a real person on a real street, on a real phone.
- **CAPTURE:** a screen recording is fine.
- **CONDITION:** use the shot only when its condition is true. Otherwise use the fallback.

## Shots

| Time | Picture | Sound | Cues | Source |
| --- | --- | --- | --- | --- |
| 0:00–0:10 | A person walks past a pothole. Others pass it too. | Narrator: "We walk past the same broken things every day." | 1 | STREET |
| 0:10–0:20 | Thumb taps **Start walking**, then the phone and walking feet. The painted street moves. | Narrator: "Walk the Plot is a detective story powered by your feet." Tara: opening of `B1.mp3` | 2–3 | STREET, with a CAPTURE inset. CONDITION 1 |
| 0:20–0:30 | The person stops. The painted street stops. Tara checks in. | Silence, then `stop_1.mp3` | 4 | STREET. CONDITION 1 |
| 0:30–0:40 | Tara asks, the chime sounds, and the person answers aloud. | `Q1.mp3`, `chime.wav`, the walker's real voice, `filler_2.mp3` | 5–7 | STREET, live sound. CONDITION 2 |
| 0:40–0:55 | Split screen: the pothole clue on the left, two report drafts on the right. | `q1_pothole_1.mp3`, then narrator: "One sentence. The case moves, and the street gets a report." | 8–9 | CAPTURE of the **same take**. CONDITION 2 |
| 0:55–1:10 | Review: check the type, move the pin, confirm. Then the Hindi complaint, then the lamp on the map. | Narrator: "The walker checks everything before sharing." | 10 | CAPTURE of a full walk. CONDITION 3 |
| 1:10–1:20 | The bell rings on the Case closed screen, then the repaired bell. | Tara: parts of `B6.mp3` and `B7.mp3`, then `bell.wav` | 11–12 | CAPTURE |
| 1:20–1:30 | The walk's real step count, then the logo. | Narrator: "Walk to move the story. Talk to fix your street." | 13 | STREET for the steps, then a title card |

## Conditions

| # | Must be true first | Fallback |
| --- | --- | --- |
| 1 | Step detection starts and pauses the story on the phone being filmed | Film the desk demo's Walk/Stop switch. Show the on-screen "Desk demo" label and don't say or suggest that real steps drive it |
| 2 | Live Saaras and Prism turn this take's spoken sentence into a pothole **and** a streetlight | Film the tap answers and change cues 6 to 9: remove the spoken answer, and don't say "One sentence". A single tap gives one report, not two |
| 3 | The report comes from the filmed walk, and its pin is on that street | Capture the local stack with an "Example data" label |

Never use the no-key stack for the spoken answer. Its transcript comes from fake speech, and the desk demo plays a recorded sentence, not a person.

## Notes for the edit

- **The stop is a cut.** The app pauses after 4 seconds without a step, and Tara speaks about 6 seconds after that. The slot is 10 seconds long, so cut the wait and don't suggest she reacts at once.
- **The answer wait is also a cut** if it runs longer than the filler. Don't show a response time we haven't measured.
- **Tara's lines** in cues 3, 11 and 12 are parts of longer clips. Cut on the pauses, then adjust the cue times to the real audio.
- **Clue variants:** the app may play `q1_pothole_2` or `_3`. Use the caption for the clip that played; all are in the [script](../script/gayab-ghanti.md).
- **The complaint:** say Sarvam 105B wrote it only if that take used the live model, not the fixed template.
- **Optional overlay at 0:40**, only if condition 2 is met: "Saaras hears. Prism decides. Bulbul speaks."

## Before filming

- [ ] A person picks a safe, familiar street, in daylight
- [ ] A second person watches the traffic. The walker keeps their eyes off the screen while moving
- [ ] Faces, number plates, house numbers and shop names are avoided, blurred or used with consent
- [ ] The pothole and the broken light are both really there. If not, change the spoken line and cues 6 to 9
- [ ] A Hindi speaker has approved every Tara clip in the video
- [ ] The Sarvam workspace is set to "No retention" for Model APIs
- [ ] No notifications, keys or tokens show in any capture

## Before publishing

- [ ] Captions are timed to the final cut and can be read on a phone with the sound off
- [ ] Every condition is met, or its fallback was used
- [ ] The length fits Sarvam's final rules, checked on Discord
- [ ] The video opens in a private window, and its link is in the README

**TODO (person):** walker, narrator, street, phone model and logo card.
