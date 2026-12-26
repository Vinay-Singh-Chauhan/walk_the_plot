# Desk-demo cut of the video

A scripted 88-second cut made from the **live desk demo** at <https://walktheplot.stubdevs.in/demo>. It is the
fallback the [shot list](../shot-list.md) allows when street footage is not ready: the Walk switch stands in for
feet (and the video says so), and a recorded Bulbul sentence stands in for a voice. That sentence goes through
live Saaras and Prism on the server.

| Step | Command | Makes |
| --- | --- | --- |
| 1. Capture | `node story/video/build/capture.mjs` | Screen frames from Chrome plus a log of every sound the page played |
| 2. Narration | `node story/video/build/narrate.mjs` | Narrator lines, Bulbul v4-flash `shubh_en_narration` (about ₹1; key from `.env`) |
| 3. Cards | `node story/video/build/cards.mjs` | Title, end card, side panels and phone frame, in the app's fonts and colours |
| 4. Edit | `node story/video/build/edit.mjs` | `out/walk-the-plot-demo.mp4` (1920×1080, 30 fps, −16 LUFS) and `.srt` captions |

`edit.json` holds the whole edit: segments, holds, narration lines, panel text and timings. Tara's audio comes
from the clips the page actually played, at the times it played them. ffmpeg runs from the
`mwader/static-ffmpeg:7.1` image. `out/` is gitignored.

If you recapture, check the marks it prints and adjust the `capture` times in `edit.json`.
