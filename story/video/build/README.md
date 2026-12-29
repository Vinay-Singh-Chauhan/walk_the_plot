# The two-minute demo video

A scripted 120-second cut in the current design. The first cut (88 seconds, 26 December) is in the git history at `9cb2adb`.

- **Live site:** the opening, the desk demo and its result come from <https://walktheplot.stubdevs.in>. The Walk switch
  stands in for feet and a recorded Bulbul sentence stands in for a voice; the video says so. That sentence goes through
  live Saaras and Prism.
- **Sample data:** the suspects, the complaint, the map, the languages and the looks come from the app on the mock API. The suspects,
  complaint and map say "sample data" on screen. The complaint shown is the mock's text, not one written by Sarvam 105B.

| Step | Command | Makes |
| --- | --- | --- |
| 1. Serve sample data | `cd app && VITE_USE_MOCKS=true pnpm build && pnpm preview --port 4173` | The app on the mock API |
| 2. Capture | `node story/video/build/capture.mjs live case report looks languages` | One folder per take: screen frames and a log of every sound played (`case` runs about 4 minutes) |
| 3. Narration | `node story/video/build/narrate.mjs` | Narrator lines, Bulbul v4-flash `shubh_en_narration` (about ₹1; key from `.env`) |
| 4. Cards | `node story/video/build/cards.mjs` | Title, end card, side panels and phone frame, in the app's fonts and colours |
| 5. Edit | `node story/video/build/edit.mjs` | `out/walk-the-plot-demo.mp4` (1920×1080, 30 fps, −16 LUFS) and `.srt` captions |

`edit.json` holds the whole edit: segments, holds, narration, clips and panel text. Tara's audio comes from the clips the
page actually played, at the times it played them. Her four greetings are the packs' own clips. ffmpeg runs from the
`mwader/static-ffmpeg:7.1` image. `out/` is gitignored.

If you recapture, check the marks it prints and adjust the `capture` times in `edit.json`. Narration that exists is not
made again: delete its file in `out/narration/` after changing a line.
