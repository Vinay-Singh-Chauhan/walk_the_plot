/**
 * Walk the Plot design tokens — TypeScript mirror of tokens.css.
 * First-person watercolour pastel street palette.
 * Pure TypeScript with zero framework or runtime dependencies.
 */

export const colors = {
  // Core BRD watercolour pastel palette
  cream: '#FBF5EE',
  lavender: '#B8A4E3',
  lavenderDeep: '#7C6BC4',
  peach: '#F7CDB0',
  orange: '#F2994A',
  sandstone: '#E8D2B5',
  sage: '#7FA36B',
  hazeBlue: '#DCE4F2',
  plum: '#3B2F4A',
  coral: '#FF6B4A',

  // Warm paper surfaces & sandstone lines
  paper: '#FFFDF9',
  creamWarm: '#F3E7D8',
  creamDeep: '#EAD9C5',
  creamLine: '#DEC8AE',
  sandstoneDeep: '#C9AD88',
  sandstoneShadow: '#AD8F6B',

  // Plum ink ramp
  plumDeep: '#2B2138',
  plumSoft: '#594B6A',
  plumMuted: '#685B77',

  // Accessible button & ink tints (>= 4.5:1 verified)
  lavenderBtn: '#5B4B9E',
  lavenderInk: '#4E3E8C',
  lavenderWash: '#EBE4F7',

  peachWash: '#FCE8DA',

  orangeBright: '#FFB066',
  orangeInk: '#A64D0A',
  orangeWash: '#FDE7CF',

  sageInk: '#3E5C2E',
  sageWash: '#E6EFE0',

  coralInk: '#B53017',
  coralWash: '#FFE4DD',

  hazeWash: '#EDF1F8',
  white: '#FFFFFF',
} as const;

export const atmosphere = {
  skyGradient: 'linear-gradient(180deg, #DCE4F2 0%, #EFE9E8 42%, #FBF5EE 68%, #F7CDB0 100%)',
  voiceRibbonGradient: 'linear-gradient(90deg, #7C6BC4 0%, #B8A4E3 34%, #F7CDB0 68%, #F2994A 100%)',
  vignetteCream:
    'radial-gradient(ellipse 86% 82% at 50% 46%, rgba(251, 245, 238, 0) 62%, rgba(251, 245, 238, 0.42) 88%, rgba(251, 245, 238, 0.8) 100%)',
  vignetteBottom:
    'linear-gradient(180deg, rgba(251, 245, 238, 0) 0%, rgba(251, 245, 238, 0.65) 68%, #FBF5EE 100%)',
  grainOpacity: 0.55,
} as const;

export const typography = {
  fontFamily: {
    display:
      "'Baloo 2', 'Noto Sans Devanagari', 'Kohinoor Devanagari', ui-rounded, system-ui, sans-serif",
    body: "'Mukta', 'Noto Sans Devanagari', 'Kohinoor Devanagari', system-ui, -apple-system, sans-serif",
  },
  fontPackages: {
    display: { pkg: '@fontsource/baloo-2', weights: [600, 700, 800], subsets: ['devanagari', 'latin'] },
    body: { pkg: '@fontsource/mukta', weights: [400, 500, 600, 700], subsets: ['devanagari', 'latin'] },
  },
  size: {
    xs: '0.8125rem',
    sm: '0.9375rem',
    base: '1.0625rem',
    lg: '1.1875rem',
    xl: '1.375rem',
    '2xl': '1.75rem',
    '3xl': '2.25rem',
  },
  lineHeight: {
    tight: 1.2,
    snug: 1.34,
    body: 1.52,
    caption: 1.5,
  },
  weight: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
    extrabold: 800,
  },
} as const;

export const spacing = {
  1: '4px',
  2: '8px',
  3: '12px',
  4: '16px',
  5: '20px',
  6: '24px',
  8: '32px',
  10: '40px',
  12: '48px',
} as const;

export const radii = {
  xs: '8px',
  sm: '12px',
  md: '16px',
  lg: '22px',
  xl: '28px',
  pill: '9999px',
} as const;

export const shadows = {
  panel: '0 10px 28px rgba(59, 47, 74, 0.1)',
  notebook: '0 12px 28px rgba(59, 47, 74, 0.12), 0 3px 0 rgba(201, 173, 136, 0.65)',
  button: '0 3px 0 rgba(59, 47, 74, 0.16)',
  lamp: '0 0 28px rgba(242, 153, 74, 0.42)',
  coral: '0 0 24px rgba(255, 107, 74, 0.32)',
} as const;

export const zIndex = {
  horizon: 10,
  road: 15,
  props: 20,
  vignette: 28,
  arch: 32,
  grain: 36,
  hud: 50,
  sheet: 60,
  overlay: 70,
  toast: 80,
} as const;

export const motion = {
  durationMs: {
    instant: 80,
    fast: 180,
    base: 280,
    slow: 520,
    crossfade: 320,
    pulse: 1800,
    ribbon: 2400,
    streetCycle: 6800,
    streetStepBob: 640,
  },
  cadence: {
    defaultSpm: 104,
    minSpm: 0,
    maxSpm: 140,
  },
  easing: {
    out: 'cubic-bezier(0.22, 1, 0.36, 1)',
    inOut: 'cubic-bezier(0.45, 0, 0.55, 1)',
    spring: 'cubic-bezier(0.34, 1.32, 0.64, 1)',
  },
} as const;

export const touch = {
  minPx: 56,
  largePx: 64,
  minCss: '56px',
  largeCss: '64px',
  focusWidthPx: 3,
  focusOffsetPx: 2,
} as const;

export const tokens = {
  colors,
  atmosphere,
  typography,
  spacing,
  radii,
  shadows,
  zIndex,
  motion,
  touch,
} as const;

export type WalkThePlotTokens = typeof tokens;
export type ColorName = keyof typeof colors;
export type ContrastPair = {
  label: string;
  fg: string;
  bg: string;
  ratio: number;
};

/**
 * Verified foreground/background pairings (>= 4.5:1 WCAG 2.1 AA).
 * Note: deep lavender (#7C6BC4), sage (#7FA36B), and coral (#FF6B4A) are
 * accent/fill/ribbon tokens; use lavenderBtn (#5B4B9E), sageInk (#3E5C2E),
 * orangeInk (#A64D0A), and coralInk (#B53017) wherever text contrast >= 4.5:1
 * is required.
 */
export const verifiedContrastPairs: readonly ContrastPair[] = [
  { label: 'plum on cream', fg: colors.plum, bg: colors.cream, ratio: 11.48 },
  { label: 'plum on paper', fg: colors.plum, bg: colors.paper, ratio: 12.23 },
  { label: 'plum on cream-warm', fg: colors.plum, bg: colors.creamWarm, ratio: 10.22 },
  { label: 'plum on sandstone', fg: colors.plum, bg: colors.sandstone, ratio: 8.47 },
  { label: 'plum on haze-blue', fg: colors.plum, bg: colors.hazeBlue, ratio: 9.72 },
  { label: 'plum on peach', fg: colors.plum, bg: colors.peach, ratio: 8.47 },
  { label: 'plum on peach-wash', fg: colors.plum, bg: colors.peachWash, ratio: 10.42 },
  { label: 'plum on lavender', fg: colors.plum, bg: colors.lavender, ratio: 5.6 },
  { label: 'plum on lavender-wash', fg: colors.plum, bg: colors.lavenderWash, ratio: 9.81 },
  { label: 'plum on orange', fg: colors.plum, bg: colors.orange, ratio: 5.58 },
  { label: 'plum on orange-wash', fg: colors.plum, bg: colors.orangeWash, ratio: 10.33 },
  { label: 'plum on sage-wash', fg: colors.plum, bg: colors.sageWash, ratio: 10.49 },
  { label: 'plum on coral-wash', fg: colors.plum, bg: colors.coralWash, ratio: 10.02 },
  { label: 'plum-soft on cream', fg: colors.plumSoft, bg: colors.cream, ratio: 7.21 },
  { label: 'plum-soft on paper', fg: colors.plumSoft, bg: colors.paper, ratio: 7.68 },
  { label: 'plum-soft on cream-warm', fg: colors.plumSoft, bg: colors.creamWarm, ratio: 6.42 },
  { label: 'plum-muted on cream', fg: colors.plumMuted, bg: colors.cream, ratio: 5.65 },
  { label: 'plum-muted on paper', fg: colors.plumMuted, bg: colors.paper, ratio: 6.02 },
  { label: 'plum-muted on cream-warm', fg: colors.plumMuted, bg: colors.creamWarm, ratio: 5.03 },
  { label: 'white on lavender-btn', fg: colors.white, bg: colors.lavenderBtn, ratio: 7.13 },
  { label: 'cream on lavender-btn', fg: colors.cream, bg: colors.lavenderBtn, ratio: 6.58 },
  { label: 'white on plum', fg: colors.white, bg: colors.plum, ratio: 12.43 },
  { label: 'cream on plum', fg: colors.cream, bg: colors.plum, ratio: 11.48 },
  { label: 'white on orange-ink', fg: colors.white, bg: colors.orangeInk, ratio: 5.69 },
  { label: 'white on sage-ink', fg: colors.white, bg: colors.sageInk, ratio: 7.57 },
  { label: 'white on coral-ink', fg: colors.white, bg: colors.coralInk, ratio: 6.18 },
  { label: 'cream on coral-ink', fg: colors.cream, bg: colors.coralInk, ratio: 5.7 },
  { label: 'lavender-ink on cream', fg: colors.lavenderInk, bg: colors.cream, ratio: 7.9 },
  { label: 'lavender-ink on paper', fg: colors.lavenderInk, bg: colors.paper, ratio: 8.42 },
  { label: 'lavender-ink on lavender-wash', fg: colors.lavenderInk, bg: colors.lavenderWash, ratio: 6.75 },
  { label: 'orange-ink on cream', fg: colors.orangeInk, bg: colors.cream, ratio: 5.26 },
  { label: 'orange-ink on paper', fg: colors.orangeInk, bg: colors.paper, ratio: 5.6 },
  { label: 'orange-ink on orange-wash', fg: colors.orangeInk, bg: colors.orangeWash, ratio: 4.73 },
  { label: 'sage-ink on cream', fg: colors.sageInk, bg: colors.cream, ratio: 6.99 },
  { label: 'sage-ink on paper', fg: colors.sageInk, bg: colors.paper, ratio: 7.45 },
  { label: 'sage-ink on sage-wash', fg: colors.sageInk, bg: colors.sageWash, ratio: 6.39 },
  { label: 'coral-ink on cream', fg: colors.coralInk, bg: colors.cream, ratio: 5.7 },
  { label: 'coral-ink on paper', fg: colors.coralInk, bg: colors.paper, ratio: 6.08 },
  { label: 'coral-ink on coral-wash', fg: colors.coralInk, bg: colors.coralWash, ratio: 4.98 },
  { label: 'lavender-btn on cream (focus ring)', fg: colors.lavenderBtn, bg: colors.cream, ratio: 6.58 },
] as const;

export default tokens;
