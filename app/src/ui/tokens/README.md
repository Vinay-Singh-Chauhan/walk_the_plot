# Walk the Plot design tokens

Shared visual system for web and Android screens (U1, U2) reflecting the first-person watercolour pastel street direction. Screens should consume `--wtp-*` variables from [`tokens.css`](tokens.css) or typed values from [`index.ts`](index.ts) rather than one-off hex codes, shadows, or durations.

## Installing fonts

```bash
cd app
pnpm add @fontsource/baloo-2 @fontsource/mukta
```

Import both Devanagari and Latin subsets at `app/src/main.tsx`:

```ts
import '@fontsource/baloo-2/devanagari-600.css';
import '@fontsource/baloo-2/devanagari-700.css';
import '@fontsource/baloo-2/devanagari-800.css';
import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/mukta/devanagari-400.css';
import '@fontsource/mukta/devanagari-500.css';
import '@fontsource/mukta/devanagari-600.css';
import '@fontsource/mukta/devanagari-700.css';
import '@fontsource/mukta/latin-400.css';
import '@fontsource/mukta/latin-500.css';
import '@fontsource/mukta/latin-600.css';
import '@fontsource/mukta/latin-700.css';
```

Until those packages are installed, `--wtp-font-display` and `--wtp-font-body` fall back cleanly to `Noto Sans Devanagari` / `Kohinoor Devanagari` / system sans so Hindi and English stay legible offline.

## Core watercolour pastel palette

| Role | Token | Hex | Contrast note |
| --- | --- | --- | --- |
| Cream ground | `--wtp-cream` | `#FBF5EE` | Primary background; plum ink is 11.48:1 |
| Lavender | `--wtp-lavender` | `#B8A4E3` | Pastel ribbon, soft fills; use plum ink (5.60:1) |
| Deep lavender | `--wtp-lavender-deep` | `#7C6BC4` | Accents, voice ribbon start; use `--wtp-lavender-btn` (`#5B4B9E`) for white text buttons (7.13:1) |
| Peach | `--wtp-peach` | `#F7CDB0` | Horizon sky, building wash; use plum ink (8.47:1) |
| Warm orange | `--wtp-orange` | `#F2994A` | Street-lamp glow, voice ribbon end; use plum ink (5.58:1) or `--wtp-orange-ink` (`#A64D0A`) for text |
| Sandstone | `--wtp-sandstone` | `#E8D2B5` | Scalloped arch pillars & warm borders; use plum ink (8.47:1) |
| Sage leaf | `--wtp-sage` | `#7FA36B` | Vines, palms, clear accents; use `--wtp-sage-ink` (`#3E5C2E`) for text (6.99:1 on cream) |
| Haze blue | `--wtp-haze-blue` | `#DCE4F2` | Upper golden-hour sky wash; use plum ink (9.72:1) |
| Plum ink | `--wtp-plum` | `#3B2F4A` | Primary ink across all cream and pastel surfaces |
| Alert coral | `--wtp-coral` | `#FF6B4A` | Problems ONLY (broken lamps, potholes, mic off, errors); use `--wtp-coral-ink` (`#B53017`) for text (5.70:1 on cream) |

## Themes

Morning is the default and lives in `tokens.css`. Dusk, Pre-dawn and Indian comic give the same tokens new values in [`themes.css`](themes.css), chosen by `data-theme` on `<html>`. Names keep the Morning words: `plum` is always the ink, `cream` and `paper` the panels. The street art is recoloured from the same SVG files in `ui/theme/paintArt.ts`.

- For text on a filled button use `--wtp-on-accent` or `--wtp-on-danger`, never `--wtp-white`.
- `ui/theme/theme.test.ts` checks 4.5:1 contrast in every theme.

## Reduced motion, grain & vignette

- `@media (prefers-reduced-motion: reduce)` and `:root[data-reduced-motion='true']` collapse durations and freeze the 2.5D street perspective loop, substituting calm cross-fades (`240ms`).
- `--wtp-grain-texture` supplies a static, ultra-lightweight inline SVG paper grain overlay (never animated per frame).
- `--wtp-vignette-cream` and `--wtp-vignette-bottom` soften only the outer edge, so the street stays the brightest part of the picture.

## Touch target rule

Every interactive button, choice tile, and retry control must have `min-height: var(--wtp-touch-min)` (`56px`).

## Colour contrast verification (WCAG 2.1 relative luminance)

Every pairing listed below is used for readable text, buttons, pills, or focus rings and targets the **4.5:1** minimum. Ratios should be re-checked with the exact Node WCAG 2.1 script whenever a token value changes.

| Foreground | Background | Role | Ratio | Status |
| --- | --- | --- | ---: | --- |
| `#3B2F4A` (`plum`) | `#FBF5EE` (`cream`) | Primary text on ground | 11.48:1 | PASS |
| `#3B2F4A` (`plum`) | `#FFFDF9` (`paper`) | Primary text on notebook / dock | 12.23:1 | PASS |
| `#3B2F4A` (`plum`) | `#F3E7D8` (`cream-warm`) | Primary text on warm strip | 10.22:1 | PASS |
| `#3B2F4A` (`plum`) | `#E8D2B5` (`sandstone`) | Text on sandstone trim | 8.47:1 | PASS |
| `#3B2F4A` (`plum`) | `#DCE4F2` (`haze-blue`) | Text on haze-blue badge | 9.72:1 | PASS |
| `#3B2F4A` (`plum`) | `#F7CDB0` (`peach`) | Text on peach highlight | 8.47:1 | PASS |
| `#3B2F4A` (`plum`) | `#FCE8DA` (`peach-wash`) | Text on peach wash pill | 10.42:1 | PASS |
| `#3B2F4A` (`plum`) | `#B8A4E3` (`lavender`) | Text on lavender chip | 5.60:1 | PASS |
| `#3B2F4A` (`plum`) | `#EBE4F7` (`lavender-wash`) | Text on lavender wash pill | 9.81:1 | PASS |
| `#3B2F4A` (`plum`) | `#F2994A` (`orange`) | Text on warm orange button | 5.58:1 | PASS |
| `#3B2F4A` (`plum`) | `#FDE7CF` (`orange-wash`) | Text on orange wash card | 10.33:1 | PASS |
| `#3B2F4A` (`plum`) | `#E6EFE0` (`sage-wash`) | Text on sage wash pill | 10.49:1 | PASS |
| `#3B2F4A` (`plum`) | `#FFE4DD` (`coral-wash`) | Text on coral alert banner | 10.02:1 | PASS |
| `#594B6A` (`plum-soft`) | `#FBF5EE` (`cream`) | Secondary text on ground | 7.21:1 | PASS |
| `#594B6A` (`plum-soft`) | `#FFFDF9` (`paper`) | Secondary text on paper | 7.68:1 | PASS |
| `#594B6A` (`plum-soft`) | `#F3E7D8` (`cream-warm`) | Secondary text on warm strip | 6.42:1 | PASS |
| `#685B77` (`plum-muted`) | `#FBF5EE` (`cream`) | Metadata on ground | 5.65:1 | PASS |
| `#685B77` (`plum-muted`) | `#FFFDF9` (`paper`) | Metadata on paper | 6.02:1 | PASS |
| `#685B77` (`plum-muted`) | `#F3E7D8` (`cream-warm`) | Metadata on warm strip | 5.03:1 | PASS |
| `#FFFFFF` (`white`) | `#5B4B9E` (`lavender-btn`) | Primary action button text | 7.13:1 | PASS |
| `#FBF5EE` (`cream`) | `#5B4B9E` (`lavender-btn`) | Soft button label on lavender | 6.58:1 | PASS |
| `#FFFFFF` (`white`) | `#3B2F4A` (`plum`) | High-contrast chip text | 12.43:1 | PASS |
| `#FBF5EE` (`cream`) | `#3B2F4A` (`plum`) | Preview bar / dark badge text | 11.48:1 | PASS |
| `#FFFFFF` (`white`) | `#A64D0A` (`orange-ink`) | Warm amber action label | 5.69:1 | PASS |
| `#FFFFFF` (`white`) | `#3E5C2E` (`sage-ink`) | All-clear badge label | 7.57:1 | PASS |
| `#FFFFFF` (`white`) | `#B53017` (`coral-ink`) | Destructive / End button text | 6.18:1 | PASS |
| `#FBF5EE` (`cream`) | `#B53017` (`coral-ink`) | Cream label on coral-ink | 5.70:1 | PASS |
| `#4E3E8C` (`lavender-ink`) | `#FBF5EE` (`cream`) | Lavender text label on ground | 7.90:1 | PASS |
| `#4E3E8C` (`lavender-ink`) | `#FFFDF9` (`paper`) | Lavender text label on paper | 8.42:1 | PASS |
| `#4E3E8C` (`lavender-ink`) | `#EBE4F7` (`lavender-wash`) | Lavender status pill text | 6.75:1 | PASS |
| `#A64D0A` (`orange-ink`) | `#FBF5EE` (`cream`) | Amber text label on ground | 5.26:1 | PASS |
| `#A64D0A` (`orange-ink`) | `#FFFDF9` (`paper`) | Amber text label on paper | 5.60:1 | PASS |
| `#A64D0A` (`orange-ink`) | `#FDE7CF` (`orange-wash`) | Stopped / warning pill text | 4.73:1 | PASS |
| `#3E5C2E` (`sage-ink`) | `#FBF5EE` (`cream`) | Clear / clue text on ground | 6.99:1 | PASS |
| `#3E5C2E` (`sage-ink`) | `#FFFDF9` (`paper`) | Clear / clue text on paper | 7.45:1 | PASS |
| `#3E5C2E` (`sage-ink`) | `#E6EFE0` (`sage-wash`) | Clear / offline-safe pill text | 6.39:1 | PASS |
| `#B53017` (`coral-ink`) | `#FBF5EE` (`cream`) | Problem / error text on ground | 5.70:1 | PASS |
| `#B53017` (`coral-ink`) | `#FFFDF9` (`paper`) | Problem / error text on paper | 6.08:1 | PASS |
| `#B53017` (`coral-ink`) | `#FFE4DD` (`coral-wash`) | Listening / alert pill text | 4.98:1 | PASS |
| `#5B4B9E` (`lavender-btn`) | `#FBF5EE` (`cream`) | Keyboard focus outline | 6.58:1 | PASS |

**Deliberately avoided pairings:** white text on `#7C6BC4` (4.41:1, accent/ribbon only), plum text on `#7FA36B` (4.35:1, foliage fill only), and plum text on `#FF6B4A` (4.41:1, alert icon/border only).

## Usage rules for E1–E4

- Reserve alert coral (`#FF6B4A` / `#B53017`) strictly for street problems, mic-off, timeout, errors, and End actions.
- Keep captions on `--wtp-paper` or translucent cream backing at 17–19px Mukta with `--wtp-plum` ink.
- Never convey state by colour alone; pair every colour shift with an icon and short text label.
- Keep all buttons and tap choices at least `56px` tall (`--wtp-touch-min`).
