# Walk the Plot design tokens

Screens use the `--wtp-*` variables only: no one-off colours, shadows or durations.

- [`tokens.css`](tokens.css) holds every token, with the values of **Morning** (the lane in early light).
- [`themes.css`](themes.css) gives the other looks their own values: **Dusk** (the default), Pre-dawn and Indian comic.
- [`index.ts`](index.ts) repeats two colours for the QR code, which cannot read CSS variables.
- The street is painted on a canvas. Its colours are in [`../lanePalettes.ts`](../lanePalettes.ts), one set for each look.

## Names

The names keep the words of the first palette: `plum` is the ink, `lavender` the accent, `cream` the page, `paper` a panel on it.

| Role | Token | Dusk | Morning |
| --- | --- | --- | --- |
| Page | `--wtp-cream` | `#0b1626` | `#fbf7f0` |
| Panel | `--wtp-paper` | `#13233a` | `#ffffff` |
| Ink | `--wtp-plum` | `#f6efe4` | `#22303a` |
| Softer ink | `--wtp-plum-soft` | `#b9c2cb` | `#4d5a61` |
| Main button | `--wtp-lavender-btn` | `#ffc371` | `#1f4e5a` |

`theme.test.ts` checks that text keeps at least 4.5:1 on its ground in every look.

## Rules

- One main button on a screen. The other actions are quieter, or words only.
- Over the street, words sit straight on the fade. A box is for a thing you can act on or a list item.
- Type is Anek, which has one matching design for all the scripts of the app. Give Indian scripts room above and below.
- Buttons are at least 56 px tall.
- No cartoon people, bunting, dashed frames or glow around panels.
