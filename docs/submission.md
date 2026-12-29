# Submission form text

Ready to paste into the Sarvam submission form (W6). Submit by **29 Dec, 20:00 IST**. Items marked **TODO** need a person.

| Field | Text |
| --- | --- |
| Project | Walk the Plot |
| Team | stubdevs |
| Members | Vineet Singh Chauhan, Vinay Singh Chauhan |
| Track | Hit the Gym |
| Live link | https://walktheplot.stubdevs.in |
| Desk demo | https://walktheplot.stubdevs.in/demo |
| Code | https://github.com/Vinay-Singh-Chauhan/walk_the_plot |
| Android app | https://walktheplot.stubdevs.in/download |
| Video | https://drive.google.com/file/d/1tfvDqP80fzoS00TBok70L9uxtCNC1XX7/view (**TODO:** replace it if a newer one is recorded) |

## One line

Walk to move the story. Talk to fix your street.

## Why Hit the Gym

The gym is your own street, and the habit is a story. Two things get you out of the door:

1. **Walk to hear the story.** It plays only while you walk and pauses when you stop. Solving a case unlocks the next of five, so there is a reason to get up tomorrow.
2. **Talk to fix your street.** Say what you see, and the same sentence that gives Tara a clue drafts a report about a pothole, garbage or a broken streetlight.

## Short description

Walk the Plot is an audio detective story that plays while you walk and pauses when you stop. Inspector Tara asks what you see. Say "bada gadda hai, light bhi band hai" and one sentence does two things: it moves her case forward, and it drafts reports about the pothole and the broken streetlight. Five cases, 11 languages, on the web and Android.

## Problem

People pass the same potholes, garbage and dark streetlights every day and rarely report them, because reporting means stopping, typing and filling in a form. Many people also want to walk daily and find it hard to keep going.

## Solution

The story is the reason to walk, and an answer to Tara is the report. You keep your eyes on the street and use your voice. After the case you check each draft, move its pin and confirm it. You get a complaint letter to send, and the report appears on a public map without your name.

## How we use Sarvam

- **Saaras** (`saaras:v4`, codemix) turns the spoken answer into text, including mixed Hindi and English.
- **Prism** (`sarvam-prism`) gives a probability for each street problem. Our own rules make the final decision.
- **Sarvam 105B** (`sarvam-105b-conversations`) writes the complaint in Hindi or English, and a short line that echoes what you said. It also drafted the story texts for the nine Beta languages.
- **Bulbul** (`bulbul:v4-flash`) is Tara's voice in all 11 languages it speaks.

If any call fails or is slow, tap choices and recorded audio keep the story going.

## Why it needs voice

You are walking, with the phone away and your eyes on traffic. Listening and speaking are the interface.

## Try it in a minute

Open the desk demo. It needs no sign-up and no permissions: a Walk/Stop switch stands in for your feet, and a recorded sample answer stands in for your voice.

## What is tested, and what isn't

- 48 of 50 generated speech clips were understood correctly (26 Dec), after we improved our rules on the same clips. Not yet measured with real voices.
- 50 walkers at once with Sarvam faked: 714 walks, 0 failed requests.
- No open Critical or High security findings on our local stack.
- Nine languages are in Beta until native speakers check them.
- **TODO:** add the street walk and five-person results, or say they were not done.

## Before you press submit

- [ ] Everything marked TODO above is filled in
- [ ] All links open in a private window
- [ ] The README says the same as this page
- [ ] The final commit is tagged: `git tag v1.0.0 && git push origin v1.0.0`
