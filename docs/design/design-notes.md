# Walk the Plot: visual system and Walk screen design notes (K3)

Deliverables for requirement **U1** and **U2**. Open [`walk-screen.html`](walk-screen.html) directly in a browser (works offline via `file://` with zero external CDN requests) to switch through every state, toggle broken street lamps, and test reduced motion.

## 1. Visual idea: the lane comes alive

An original Indian *mohalla* lane at dusk built from four parallax SVG layers: indigo-to-ochre sky, houses with arched balconies and painted teal doors, switchable glowing/broken street lamps, and a foreground cobbled lane with a marigold festoon wire and neem branches.

- **Walk:** the lane scrolls horizontally and Inspector Tara strides gently.
- **Stop:** the lane freezes immediately; one calm prompt appears after 6 seconds.
- **Broken light reported:** the lamp post directly above the lane goes dark with a dashed coral alert ring and cracked glass, while the matching clue drops into Tara's warm paper case notebook.
- **No purple gradients, no stock art, no SaaS-card wrapper around the scene.** Paper (`#FFF4DE`) is reserved strictly for Tara's case notebook metaphor.

## 2. Core palette and type

| Role | Token | Hex | Notes |
| --- | --- | --- | --- |
| Night canvas | `--wtp-night` | `#14182B` | Deep dusk indigo base |
| Lamp accent | `--wtp-lamp` | `#FFB547` | Warm sodium amber glow and primary CTAs |
| Notebook paper | `--wtp-paper` | `#FFF4DE` | Primary text on night and case notebook surface |
| Painted-door teal | `--wtp-teal` | `#2FB8A6` | Clear/safe cues, offline fallback, scarf & doors |
| Alert coral | `--wtp-coral` | `#FF6B4A` | Listening/error/end accents and broken lamp ring |

- **Display type:** `Baloo 2` (weights 600, 700, 800; Devanagari + Latin) — friendly warmth for titles and buttons.
- **Body & captions:** `Mukta` (weights 400, 500, 600, 700; Devanagari + Latin) — clear humanist legibility while walking.
- **Fallbacks:** `Noto Sans Devanagari`, `Kohinoor Devanagari`, system sans. Install `@fontsource/baloo-2` and `@fontsource/mukta` after K1 lands `app/package.json` (see [`app/src/ui/tokens/README.md`](../../app/src/ui/tokens/README.md)).
- **Touch targets:** every action button uses `min-height: var(--wtp-touch-min)` (`56px`).

## 3. Layout wireframes

### Phone (360 px to 430 px)

```text
+-----------------------------------+
| [Bell] Gayab Ghanti   [o Walking] |  quiet top HUD on sky
|                                   |
|  Dusk houses, teal doors, lamps   |  edge-to-edge parallax lane
|  (Tara silhouette walks/reacts)   |  ~35dvh (238-360px)
|                       [Q1 (2:00)] |
+-----------------------------------+
| [======-------------] Beat 3 / 10 |  quiet progress line
| +-------------------------------+ |
| | Inspector Tara                | |  17-19px Mukta captions
| | "Chor thela lekar bhaaga tha. | |  on night-soft backing
| |  Aage raasta kaisa hai?"      | |
| +-------------------------------+ |
| [ State slot: meter / notebook /  |  empty in Walk; fits 2x2 taps
|   2x2 tap grid / notice banner ]  |  above the fold at 360x740
|                                   |
| [   Pause (56px+)  ] [  End   ]   |  thumb zone, <80ms feedback
|   Traffic pehle, Tara baad mein.  |
+-----------------------------------+
```

### Laptop (960 px to 1280 px+)

```text
[K3 mock] [Walk][Stopped][Listening]...[Loading]     [Lamp] [Motion]
+------------------------------------------+------------------------+
| [Bell] Gayab Ghanti         [o Walking]  | [====------] Beat 3/10 |
|                                          | +--------------------+ |
|   Full-height dusk mohalla stage         | | Inspector Tara     | |
|   (2 lamps visible: glow vs broken)      | | Caption / clue     | |
|                                          | +--------------------+ |
|   Tara (176px)                           | [ State slot ]         |
|                            [Q1 (2:00)]   | [ Pause ] [  End  ]    |
+------------------------------------------+------------------------+
```

The reviewer preview toolbar sits outside the Walk screen chrome and hides automatically with `?chrome=off`. Query parameters supported by `walk-screen.html`: `state`, `lamp=dark`, `motion=reduced`, `chrome=off`.

## 4. State specifications (11 previewed states)

| Preview key | App state | Lane | Tara mood | Status pill | Primary UI cue |
| --- | --- | --- | --- | --- | --- |
| `playing` | `PLAYING` | Scrolling | `curious` | Walking (lamp) | Caption + progress + Pause/End |
| `stopped` | `STOPPED` | Paused | `curious` | Stopped (6s) (lamp) | "Ruk kyun gaye?" + single-prompt notice |
| `listening` | `LISTENING` | Paused | `listening` | Listening (0:04) (coral) | Glowing lamp meter + "Bolo, sun rahi hoon" + 56px Tap to finish |
| `thinking` | `THINKING` | Paused | `thinking` | Checking (muted) | Animated dots + auto-tap notice + "Tap a choice instead" |
| `clue` | `PLAYING` | Scrolling | `pleased` | Clue found (teal) | Paper Case Notebook card + clue icon + tick |
| `tap` | `TAP_ANSWER` | Paused | `curious` | Tap answer (teal) | 2x2 grid of 56px+ choices (Pothole, Garbage, Streetlight, All clear) |
| `paused` | `PAUSED` | Dim/still | `thinking` | Paused (muted) | Calm Resume walk (primary) + End walk |
| `offline` | Offline fallback | Paused | `curious` | Offline (lamp) | Downloaded story notice + Continue with tap answers |
| `denied` | Permission denied | Dim/still | `listening` | Mic off (coral) | Plain fallback + Use tap answers + Try mic |
| `error` | Error / timeout | Dim/still | `thinking` | Voice timeout (coral) | 5s timeout fact + Choose with taps + Retry voice |
| `loading` | Loading | Dim/still | `thinking` | Loading (muted) | Skeleton shimmer bars (static under reduced motion) |

## 5. Original SVG art inventory (`app/src/ui/art/`)

All 14 standalone SVG files share unique internal gradient IDs (17 checked, 0 collisions) and are mirrored cleanly in [`app/src/ui/art/index.ts`](../../app/src/ui/art/index.ts) with zero framework dependencies:

- **Lane parallax (800×420 tileable):** `lane-layer-1-sky.svg`, `lane-layer-2-houses.svg`, `lane-layer-3-foreground.svg`
- **Street lamps (180×340):** `lane-lamp-glow.svg`, `lane-lamp-dark.svg`
- **Inspector Tara (160×220):** `tara-curious.svg`, `tara-listening.svg`, `tara-thinking.svg`, `tara-pleased.svg`
- **Clue icons (64×64):** `clue-pothole.svg`, `clue-garbage.svg`, `clue-streetlight.svg`, `clue-clear.svg`
- **Case emblem (64×64):** `brass-bell.svg`

## 6. Motion and reduced motion

- Lane scroll uses GPU-composited `translate3d(-50%, 0, 0)` across doubled tiles.
- Cycle speeds: sky `48s`, houses `20s`, lamps & foreground `10s`, Tara stride bob `640ms`.
- Active button feedback: `80ms` (`--wtp-duration-instant`), well under the 100 ms target.
- Both `@media (prefers-reduced-motion: reduce)` and `:root[data-reduced-motion='true']` disable parallax, stride bob, pulses, eq bounce, and skeleton shimmer.

## 7. Contrast audit (WCAG 2.1)

Computed programmatically in Node.js across all 39 foreground/background token pairs defined in `app/src/ui/tokens/tokens.css` and `index.ts`. Result: **39 passed (>= 4.5:1), 0 failed**.

Key pairs:
- `#FFF4DE` on `#14182B` (`paper on night`): **16.10:1**
- `#FFF4DE` on `#1D223A` (`paper on night-soft`): **14.34:1**
- `#D8CEBA` on `#1D223A` (`paper-muted on night-soft`): **10.03:1**
- `#14182B` on `#FFB547` (`night on lamp` primary button): **10.00:1**
- `#14182B` on `#2FB8A6` (`night on teal`): **7.13:1**
- `#FF8E73` on `#331E22` (`coral-bright on coral-surface`): **6.94:1**
- `#116157` on `#FFF4DE` (`teal-ink on paper` notebook): **6.70:1**
- `#A6331B` on `#FFF4DE` (`coral-ink on paper` notebook): **6.19:1**
- `#854F00` on `#FFF4DE` (`lamp-ink on paper` notebook): **6.18:1**

Full 39-row table lives in [`app/src/ui/tokens/README.md`](../../app/src/ui/tokens/README.md).

## 8. Screenshots (`quality/screenshots/K3/`)

Captured with headless Chromium (`/snap/bin/chromium --headless=new`) directly from `docs/design/walk-screen.html`:

- `walk-360.png` (360×740)
- `walk-412.png` (412×915)
- `walk-1280.png` (1280×720, with preview toolbar visible)
- `stopped-360.png` (360×740)
- `listening-360.png` (360×740)
- `clue-darklamp-412.png` (412×915, broken street lamp directly over the lane)
- `tap-360.png` (360×740, 2×2 tap fallback grid + Pause/End all above the fold)
- `clue-1280.png` (1280×720, broken lamp + Case Notebook card)

Visual polish pass resolved: (1) removed `"Case 1 · Gayab Ghanti"` truncation at 360 px by displaying `Gayab Ghanti`, (2) tightened mobile stage height to `clamp(238px, 35dvh, 360px)` and kept the tap grid 2×2 at 360 px so all choices and Pause/End stay above the fold, (3) aligned broken street lamps onto even slots (`i % 2 === 0`) so the dark lamp appears immediately above Tara on narrow phones as well as laptops, and (4) softened the bottom vignette so Tara's silhouette stays grounded on the cobbles.
