# Walk the Plot design tokens

Shared visual system for web and Android screens (U1, U2). Screens should consume `--wtp-*` variables from [`tokens.css`](tokens.css) or typed values from [`index.ts`](index.ts) rather than one-off hex codes, shadows, or durations.

## Installing fonts (after K1 lands `app/package.json`)

```bash
cd app
pnpm add @fontsource/baloo-2 @fontsource/mukta
```

Import both Devanagari and Latin subsets at the app entry point (`app/src/main.tsx`):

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

## Reduced motion

Both CSS media preference and an explicit app toggle are supported:

- `@media (prefers-reduced-motion: reduce)` collapses durations and parallax speeds to `0`.
- Setting `document.documentElement.dataset.reducedMotion = 'true'` applies the same collapse for manual testing or an in-app switch.

## Touch target rule

Every interactive button, choice tile, and retry control must have `min-height: var(--wtp-touch-min)` (`56px`).

## Colour contrast verification (WCAG 2.1 relative luminance)

Every foreground/background pair below was computed programmatically and passes the **4.5:1** minimum (39/39 passed; 0 failed).

| Foreground | Background | Role | Ratio | Status |
| --- | --- | --- | ---: | --- |
| `#FFF4DE` (`paper`) | `#14182B` (`night`) | Primary text on canvas | 16.10:1 | PASS |
| `#FFF4DE` (`paper`) | `#1D223A` (`night-soft`) | Primary text on panels | 14.34:1 | PASS |
| `#FFF4DE` (`paper`) | `#262C4A` (`night-raised`) | Primary text on raised controls | 12.49:1 | PASS |
| `#D8CEBA` (`paper-muted`) | `#14182B` (`night`) | Secondary text on canvas | 11.26:1 | PASS |
| `#D8CEBA` (`paper-muted`) | `#1D223A` (`night-soft`) | Secondary text on panels | 10.03:1 | PASS |
| `#D8CEBA` (`paper-muted`) | `#262C4A` (`night-raised`) | Secondary text on raised controls | 8.73:1 | PASS |
| `#B8AE9B` (`paper-dim`) | `#14182B` (`night`) | Subtle metadata on canvas | 8.00:1 | PASS |
| `#B8AE9B` (`paper-dim`) | `#1D223A` (`night-soft`) | Subtle metadata on panels | 7.13:1 | PASS |
| `#B8AE9B` (`paper-dim`) | `#262C4A` (`night-raised`) | Subtle metadata on raised controls | 6.21:1 | PASS |
| `#FFB547` (`lamp`) | `#14182B` (`night`) | Accent text / focus ring on canvas | 10.00:1 | PASS |
| `#FFB547` (`lamp`) | `#1D223A` (`night-soft`) | Accent text on panels | 8.91:1 | PASS |
| `#FFB547` (`lamp`) | `#262C4A` (`night-raised`) | Accent text on raised controls | 7.75:1 | PASS |
| `#FFC973` (`lamp-bright`) | `#1D223A` (`night-soft`) | Bright amber cue on panels | 10.32:1 | PASS |
| `#2FB8A6` (`teal`) | `#14182B` (`night`) | Safe / all-clear cue on canvas | 7.13:1 | PASS |
| `#2FB8A6` (`teal`) | `#1D223A` (`night-soft`) | Safe / all-clear cue on panels | 6.35:1 | PASS |
| `#2FB8A6` (`teal`) | `#262C4A` (`night-raised`) | Safe / all-clear cue on raised controls | 5.53:1 | PASS |
| `#5AD4C3` (`teal-bright`) | `#262C4A` (`night-raised`) | Active teal label on raised controls | 7.55:1 | PASS |
| `#FF6B4A` (`coral`) | `#14182B` (`night`) | Alert accent on canvas | 6.24:1 | PASS |
| `#FF6B4A` (`coral`) | `#1D223A` (`night-soft`) | Alert accent on panels | 5.55:1 | PASS |
| `#FF8E73` (`coral-bright`) | `#14182B` (`night`) | Alert text on canvas | 7.84:1 | PASS |
| `#FF8E73` (`coral-bright`) | `#1D223A` (`night-soft`) | Alert text on panels | 6.98:1 | PASS |
| `#FF8E73` (`coral-bright`) | `#262C4A` (`night-raised`) | Alert text on raised controls | 6.08:1 | PASS |
| `#14182B` (`night`) | `#FFB547` (`lamp`) | Primary button text | 10.00:1 | PASS |
| `#14182B` (`night`) | `#FFC973` (`lamp-bright`) | Primary button hover text | 11.59:1 | PASS |
| `#14182B` (`night`) | `#2FB8A6` (`teal`) | Teal button text | 7.13:1 | PASS |
| `#FFF4DE` (`paper`) | `#16665C` (`teal-deep`) | Deep teal chip / button text | 6.23:1 | PASS |
| `#14182B` (`night`) | `#FF6B4A` (`coral`) | Coral button text | 6.24:1 | PASS |
| `#FFF4DE` (`paper`) | `#B03A20` (`coral-deep`) | Deep coral destructive button text | 5.54:1 | PASS |
| `#14182B` (`night`) | `#FFF4DE` (`paper`) | Primary ink on notebook card | 16.10:1 | PASS |
| `#3B3647` (`ink-soft`) | `#FFF4DE` (`paper`) | Secondary ink on notebook card | 10.67:1 | PASS |
| `#116157` (`teal-ink`) | `#FFF4DE` (`paper`) | Clear/verified ink on notebook card | 6.70:1 | PASS |
| `#A6331B` (`coral-ink`) | `#FFF4DE` (`paper`) | Alert ink on notebook card | 6.19:1 | PASS |
| `#854F00` (`lamp-ink`) | `#FFF4DE` (`paper`) | Amber ink on notebook card | 6.18:1 | PASS |
| `#3B3647` (`ink-soft`) | `#F5E5C6` (`paper-warm`) | Secondary ink on warm paper strip | 9.37:1 | PASS |
| `#14182B` (`night`) | `#F5E5C6` (`paper-warm`) | Primary ink on warm paper strip | 14.14:1 | PASS |
| `#FFC973` (`lamp-bright`) | `#2E261B` (`lamp-surface`) | Stopped / warning status pill | 9.83:1 | PASS |
| `#5AD4C3` (`teal-bright`) | `#142B2F` (`teal-surface`) | Clear / offline-safe status pill | 8.22:1 | PASS |
| `#FF8E73` (`coral-bright`) | `#331E22` (`coral-surface`) | Listening / error status pill | 6.94:1 | PASS |
| `#FFB547` (`lamp`) | `#14182B` (`night`) | Keyboard focus outline | 10.00:1 | PASS |

## Usage rules for E1–E4

- Do not introduce purple gradients or unapproved accent hues.
- Keep captions on `--wtp-night-soft` (or translucent dark indigo backing) at 17–19px Mukta.
- Reserve `--wtp-paper` cards for Inspector Tara's case notebook (clues, summary, review cards) so the dusk canvas stays spacious.
- Never convey state by colour alone; pair every colour shift with an icon and short text label.
