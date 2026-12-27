# Walk the Plot: first-person watercolour street design notes (K3)

> **Replaced on 27 December 2026.** The owner found the painted street and its cartoon people too childish. The app now shows one lane in two main looks, Dusk (the default) and Morning, with Pre-dawn and Indian comic as further choices. There are no people, arch, vines or portraits; words sit on a fade and not in boxes; type is Anek. The current rules are in [`app/src/ui/tokens/README.md`](../../app/src/ui/tokens/README.md). The screen states and actions below still hold.

Deliverables for requirements **U1** and **U2**, updated to the product owner's visual direction in commit `1d318d1` (`docs/brd/product-requirements.md`). Open [`walk-screen.html`](walk-screen.html) directly in a browser (zero CDN requests, works offline via `file://`) to preview every state, test cadence speed, toggle broken dark lamps, and test reduced motion.

## 1. Visual idea: you are walking down the street

A soft, warm, golden-hour Indian street framed by a cusped sandstone arch hung with sage vines. Edges dissolve gently into a cream paper vignette with a static lightweight grain overlay.

- **Walk:** shops, palms, glowing warm-orange street lamps, an elder, and a parent with child travel outward from the misty vanishing point (`horizon-backdrop.svg` featuring a temple gopuram and India-Gate-like monument arch) past both edges. Velocity scales live with walking cadence.
- **Stop:** the street stops immediately; Tara speaks calmly once per stop.
- **Broken streetlight reported:** the approaching lamp switches to `prop-lamp-dark.svg` with a subtle dashed coral clue ring and pool glow underneath on the road, while the clue drops into Tara's Case Notebook card.
- **Listening:** a flowing lavender-to-orange voice ribbon pulses smoothly with script glyphs (`अ`, `అ`, `A`) in soft circles to celebrate our 11 languages.
- **No dark night theme (`#14182B` retired), zero heavy per-frame SVG blur filters, zero stock art.**

## 2. Core watercolour pastel palette and type

| Role | Token | Hex | Accessible text / button note |
| --- | --- | --- | --- |
| Cream ground | `--wtp-cream` | `#FBF5EE` | Primary background; plum ink is **11.48:1** |
| Lavender | `--wtp-lavender` | `#B8A4E3` | Pastel ribbon / accents; plum ink is **5.60:1** |
| Deep lavender | `--wtp-lavender-deep` | `#7C6BC4` | Ribbons / borders; use `--wtp-lavender-btn` (`#5B4B9E`) for white-text buttons (**7.13:1**) |
| Peach | `--wtp-peach` | `#F7CDB0` | Horizon sky, warm wash; plum ink is **8.47:1** |
| Warm orange | `--wtp-orange` | `#F2994A` | Lamp glow, ribbon end; plum ink is **5.58:1**, `--wtp-orange-ink` (`#A64D0A`) is **5.26:1** on cream |
| Sandstone | `--wtp-sandstone` | `#E8D2B5` | Scalloped arch pillars & warm borders; plum ink is **8.47:1** |
| Sage leaf | `--wtp-sage` | `#7FA36B` | Vines, palms, foliage fills; `--wtp-sage-ink` (`#3E5C2E`) is **6.99:1** on cream |
| Haze blue | `--wtp-haze-blue` | `#DCE4F2` | Upper golden-hour sky wash; plum ink is **9.72:1** |
| Plum ink | `--wtp-plum` | `#3B2F4A` | Primary text ink across cream and pastel surfaces |
| Alert coral | `--wtp-coral` | `#FF6B4A` | Problems ONLY (potholes, broken lamps, mic off, errors); `--wtp-coral-ink` (`#B53017`) is **5.70:1** on cream |

- **Display type:** `Baloo 2` (600, 700, 800; Devanagari + Latin) — warm rounded headings, pills, and buttons.
- **Body & captions:** `Mukta` (400, 500, 600, 700; Devanagari + Latin) — crisp legibility while walking.
- **Touch targets:** every interactive button and tap tile uses `min-height: var(--wtp-touch-min)` (`56px`).

## 3. Layout wireframes

### Phone (360 px to 430 px)

```text
+-----------------------------------+
| [Bell] Gayab Ghanti   [o Walking] |  quiet top HUD inside arch
| \  vines     /\ arch     vines  / |
|  [gopuram] [gate] [palms]         |  2.5D vanishing-point street
|  shops / lamps / people -> edges  |  melts into cream vignette
+-----------------------------------+
| [======-------------] Beat 3 / 10 |  quiet progress line
| [Tara] Inspector Tara             |  warm paper caption card
|        "Chor thela lekar bhaaga   |  16-18px Mukta on #FFFDF9
|         tha. Aage raasta kaisa?"  |
| [ State slot: voice ribbon /      |  empty in Walk; fits 2x2 taps
|   notebook card / 2x2 tap grid ]  |  above the fold at 360x740
| [   Pause (56px+)  ] [  End   ]   |  thumb zone, 80ms tap feedback
| Traffic pehle, Tara baad mein.    |
+-----------------------------------+
```

### Laptop (960 px to 1280 px+)

```text
[K3 mock] [Playing][Stopped][Listening]...[Loading] [Pace] [Dark lamp] [Motion]
+------------------------------------------+------------------------+
| [Bell] Gayab Ghanti         [o Walking]  | [====------] Beat 3/10 |
|                                          | [Tara] Inspector Tara  |
|   Tall arched first-person street stage  |  caption / clue text   |
|   (2.5D vanishing-point perspective)     |                        |
|                                          | [ State slot ]         |
|   Shops, palms, lamps, elders, families  | [ Pause ] [  End  ]    |
+------------------------------------------+------------------------+
```

The preview toolbar sits outside the Walk screen chrome and hides automatically with `?chrome=off`. Supported URL query parameters: `state`, `lamp=dark`, `motion=reduced`, `cadence=<0-140>`, `chrome=off`.

## 4. State specifications (11 previewed states)

| Preview key | App state | Street motion | Tara mood | Status pill | Primary UI cue |
| --- | --- | --- | --- | --- | --- |
| `playing` | `PLAYING` | 2.5D scroll at cadence | `curious` | Walking (sage) | Caption + progress + Pause/End |
| `stopped` | `STOPPED` | Stopped dead | `curious` | Stopped (orange) | "Ruk kyun gaye?" + single-prompt notice |
| `listening` | `LISTENING` | Stopped dead | `listening` | Listening (lavender) | Flowing lavender→orange voice ribbon (`अ`, `అ`, `A`) + 56px Tap when done |
| `thinking` | `THINKING` | Stopped dead | `thinking` | Checking (muted) | Animated dots + auto-tap notice + Tap a choice instead |
| `clue` | `PLAYING` | 2.5D scroll at cadence | `pleased` | Clue found (sage) | Paper Case Notebook card + clue icon + tick |
| `tap` | `TAP_ANSWER` | Stopped dead | `curious` | Tap answer (orange) | 2×2 grid of 56px+ pastel choice tiles |
| `paused` | `PAUSED` | Dim / still | `thinking` | Paused (muted) | Primary Resume walk + End |
| `offline` | Offline fallback | Stopped dead | `curious` | Offline (orange) | Downloaded story notice + Continue with taps |
| `denied` | Permission denied | Dim / still | `listening` | Mic off (coral) | Plain fallback + Use taps + Try mic |
| `error` | Error / timeout | Stopped dead | `thinking` | Voice timeout (coral) | 5s timeout note + Tap answer + Retry voice |
| `loading` | Loading | Dim / still | `thinking` | Loading (muted) | Pastel skeleton shimmer (static under reduced motion) |

## 5. Watercolour SVG art inventory (`app/src/ui/art/`)

All 19 standalone SVG files use unique internal gradient IDs (prefix-scoped per file), avoid per-frame `feGaussianBlur` filters, and are exported from pure TypeScript [`app/src/ui/art/index.ts`](../../app/src/ui/art/index.ts) via `artAssets`, `streetProps`, `taraMoods`, `clueIcons`, and `lampStates`:

- **Frame & horizon:** `arch-frame.svg`, `horizon-backdrop.svg`
- **2.5D street props:** `prop-shop-left.svg`, `prop-shop-right.svg`, `prop-lamp-glow.svg`, `prop-lamp-dark.svg`, `prop-palm.svg`
- **People:** `person-elder.svg`, `person-family.svg`
- **Inspector Tara moods:** `tara-curious.svg`, `tara-listening.svg`, `tara-thinking.svg`, `tara-pleased.svg`
- **Clue badges:** `clue-pothole.svg`, `clue-garbage.svg`, `clue-streetlight.svg`, `clue-clear.svg`
- **Emblem & voice:** `brass-bell.svg`, `voice-ribbon.svg`

Legacy dusk `lane-*.svg` files are superseded by the new suite and should be removed from `app/src/ui/art/`.

## 6. 2.5D perspective & reduced motion

- Single `requestAnimationFrame` loop updates `z` depth (`0` = horizon vanishing point → `1.14` = past viewer) using exponential perspective mapping `p = z^2.25`.
- Every prop renders with GPU-composited `translate3d(...) scale(...)` and soft atmospheric fade-in/out near the horizon and viewer edge.
- Speed scales linearly with the cadence slider (`0–140` steps/min). Stopped and non-walking states halt movement immediately.
- When `prefers-reduced-motion: reduce` or `data-reduced-motion="true"` is active, street scrolling, walking bob, ribbon oscillation, pulses, and shimmer freeze cleanly; state transitions use a gentle `240ms` cross-fade.

## 7. Contrast audit (WCAG 2.1 relative luminance)

Every readable text, button, status pill, and focus-ring pairing is documented in [`app/src/ui/tokens/README.md`](../../app/src/ui/tokens/README.md) with all 40 pairings calculated at **>= 4.5:1** (`plum on cream`: **11.48:1**, `plum on paper`: **12.23:1**, `white on lavender-btn`: **7.13:1**, `plum on orange`: **5.58:1**, `orange-ink on cream`: **5.26:1**, `sage-ink on cream`: **6.99:1**, `coral-ink on cream`: **5.70:1**).

Accents deliberately excluded from small text pairs: white on `#7C6BC4` (4.41:1), plum on `#7FA36B` (4.35:1), plum on `#FF6B4A` (4.41:1).

## 8. Notes for E1 (Walk screen implementation)

- Import tokens from `app/src/ui/tokens/tokens.css` and typed helpers from `app/src/ui/tokens/index.ts`.
- Import art groups (`streetProps`, `taraMoods`, `clueIcons`, `lampStates`, `artAssets.brassBell`, `artAssets.voiceRibbon`) from `app/src/ui/art/index.ts`.
- Drive the 2.5D street velocity directly from real step cadence (steps/min); freeze `z` updates immediately when walk state leaves `PLAYING`.
- When a `STREETLIGHT` problem is reported, switch the next approaching lamp prop (`slotIdx % 2 === 0`) to `lampStates.dark` and display the quiet coral clue pill until passed.
- In `LISTENING`, drive the SVG cubic Bézier amplitude and script-glyph scales from real microphone RMS volume (`0..1`) instead of the mock sine wave.
- Do not add a debug time chip to the default Walk chrome; keep only the brass bell, case name, and calm status pill.
