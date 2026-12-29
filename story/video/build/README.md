# The two-minute demo video

A scripted 120-second cut for the **Hit the Gym** track: keep walking to hear the story, solve a case to unlock the next,
and talk to fix your street. When the walker stops, the story, the music, the bounce and the footprints all stop.

- **Live site:** the opening, the Walk/Stop scene, the question, the answer and its result come from
  <https://walktheplot.stubdevs.in>. The switch stands in for feet and a recorded Bulbul sentence stands in for a voice; the
  video says so. That sentence goes through live Saaras and Prism.
- **Sample data:** the case list, the complaint, the map, the suspects, the languages and the looks come from the app on the
  mock API. The complaint shown is the mock's text, not one written by Sarvam 105B; that scene and the map say "Sample data".
- **Unlocking:** solving a case opens the next one at once. The app has no daily lock, so the video doesn't claim one.

| Step | Command | Makes |
| --- | --- | --- |
| 1. Serve sample data | `cd app && VITE_USE_MOCKS=true pnpm build && pnpm preview --port 4173` | The app on the mock API |
| 2. Capture | `node story/video/build/capture.mjs live stopgo case cases report looks languages` | One folder per take: screen frames and a log of every sound played (`case` runs about 4 minutes) |
| 3. Narration | `node story/video/build/narrate.mjs` | The lines in `narration.json`, Bulbul v4-flash `sunny_en_social` (about ₹1.30; key from `.env`) |
| 4. Picture | `node story/video/build/render.mjs` | Every frame of `stage.mjs`, drawn in Chromium (about 2.5 minutes). Add seconds, such as `12 24.6`, for stills only |
| 5. Sound | `node story/video/build/sound.mjs` | `out/walk-the-plot-demo.mp4` (1920×1080, 30 fps, −16 LUFS), a version without music, and `.srt` captions |

`timeline.mjs` holds the edit: what the phone shows, every sound and the captions. The tune is written in `sound.mjs`, so
there is no music licence to clear. ffmpeg must be installed. `out/` is gitignored.

If you recapture, check the marks it prints against the times in `timeline.mjs`. Narration that exists is not made again:
delete its file in `out/narration/` after changing a line.
