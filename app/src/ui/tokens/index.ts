/**
 * Walk the Plot design tokens — TypeScript mirror of tokens.css.
 * Pure TypeScript with zero framework or runtime dependencies.
 */

export const colors = {
  // Core BRD palette
  night: '#14182B',
  lamp: '#FFB547',
  paper: '#FFF4DE',
  teal: '#2FB8A6',
  coral: '#FF6B4A',

  // Night surfaces
  nightDeep: '#0E1120',
  nightSoft: '#1D223A',
  nightRaised: '#262C4A',
  nightLine: '#32395E',
  nightLineStrong: '#464F7C',

  // Horizon & dusk illustration stops (no purple)
  skyZenith: '#14182B',
  skyMid: '#1D2948',
  skyLow: '#2D3857',
  skyHaze: '#5C4940',
  skyHorizon: '#9C6239',

  // Paper inks & surfaces
  paperWarm: '#F5E5C6',
  paperLine: '#D9C7A3',
  paperMuted: '#D8CEBA',
  paperDim: '#B8AE9B',
  inkOnPaper: '#14182B',
  inkSoft: '#3B3647',

  // Lamp tints & ink-safe shades
  lampBright: '#FFC973',
  lampDeep: '#D98E20',
  lampInk: '#854F00',
  lampSurface: '#2E261B',

  // Teal tints & ink-safe shades
  tealBright: '#5AD4C3',
  tealDeep: '#16665C',
  tealInk: '#116157',
  tealSurface: '#142B2F',

  // Coral tints & ink-safe shades
  coralBright: '#FF8E73',
  coralDeep: '#B03A20',
  coralInk: '#A6331B',
  coralSurface: '#331E22',
} as const;

export const typography = {
  fontFamily: {
    display: "'Baloo 2', 'Noto Sans Devanagari', 'Kohinoor Devanagari', ui-rounded, system-ui, sans-serif",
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
    tight: 1.18,
    snug: 1.32,
    body: 1.5,
    caption: 1.48,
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
  xs: '6px',
  sm: '10px',
  md: '14px',
  lg: '20px',
  xl: '26px',
  pill: '9999px',
} as const;

export const shadows = {
  panel: '0 10px 28px rgba(7, 9, 18, 0.45)',
  notebook: '0 14px 32px rgba(7, 9, 18, 0.5), 0 2px 0 rgba(217, 199, 163, 0.55)',
  button: '0 4px 0 rgba(7, 9, 18, 0.35)',
  lamp: '0 0 28px rgba(255, 181, 71, 0.38)',
  coral: '0 0 24px rgba(255, 107, 74, 0.35)',
} as const;

export const zIndex = {
  laneSky: 10,
  laneHouses: 20,
  laneLamps: 25,
  laneFg: 30,
  tara: 35,
  vignette: 40,
  hud: 50,
  sheet: 60,
  overlay: 70,
  toast: 80,
} as const;

export const motion = {
  durationMs: {
    instant: 80,
    fast: 160,
    base: 260,
    slow: 460,
    pulse: 1600,
    laneSky: 48000,
    laneHouses: 20000,
    laneFg: 10000,
    laneBob: 640,
  },
  easing: {
    out: 'cubic-bezier(0.22, 1, 0.36, 1)',
    inOut: 'cubic-bezier(0.45, 0, 0.55, 1)',
    spring: 'cubic-bezier(0.34, 1.38, 0.64, 1)',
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

export const verifiedContrastPairs: readonly ContrastPair[] = [
  { label: 'paper on night', fg: colors.paper, bg: colors.night, ratio: 16.1 },
  { label: 'paper on night-soft', fg: colors.paper, bg: colors.nightSoft, ratio: 14.34 },
  { label: 'paper on night-raised', fg: colors.paper, bg: colors.nightRaised, ratio: 12.49 },
  { label: 'paper-muted on night', fg: colors.paperMuted, bg: colors.night, ratio: 11.26 },
  { label: 'paper-muted on night-soft', fg: colors.paperMuted, bg: colors.nightSoft, ratio: 10.03 },
  { label: 'paper-muted on night-raised', fg: colors.paperMuted, bg: colors.nightRaised, ratio: 8.73 },
  { label: 'paper-dim on night', fg: colors.paperDim, bg: colors.night, ratio: 8.0 },
  { label: 'paper-dim on night-soft', fg: colors.paperDim, bg: colors.nightSoft, ratio: 7.13 },
  { label: 'paper-dim on night-raised', fg: colors.paperDim, bg: colors.nightRaised, ratio: 6.21 },
  { label: 'lamp on night', fg: colors.lamp, bg: colors.night, ratio: 10.0 },
  { label: 'lamp on night-soft', fg: colors.lamp, bg: colors.nightSoft, ratio: 8.91 },
  { label: 'lamp on night-raised', fg: colors.lamp, bg: colors.nightRaised, ratio: 7.75 },
  { label: 'lamp-bright on night-soft', fg: colors.lampBright, bg: colors.nightSoft, ratio: 10.32 },
  { label: 'teal on night', fg: colors.teal, bg: colors.night, ratio: 7.13 },
  { label: 'teal on night-soft', fg: colors.teal, bg: colors.nightSoft, ratio: 6.35 },
  { label: 'teal on night-raised', fg: colors.teal, bg: colors.nightRaised, ratio: 5.53 },
  { label: 'teal-bright on night-raised', fg: colors.tealBright, bg: colors.nightRaised, ratio: 7.55 },
  { label: 'coral on night', fg: colors.coral, bg: colors.night, ratio: 6.24 },
  { label: 'coral on night-soft', fg: colors.coral, bg: colors.nightSoft, ratio: 5.55 },
  { label: 'coral-bright on night', fg: colors.coralBright, bg: colors.night, ratio: 7.84 },
  { label: 'coral-bright on night-soft', fg: colors.coralBright, bg: colors.nightSoft, ratio: 6.98 },
  { label: 'coral-bright on night-raised', fg: colors.coralBright, bg: colors.nightRaised, ratio: 6.08 },
  { label: 'night on lamp', fg: colors.night, bg: colors.lamp, ratio: 10.0 },
  { label: 'night on lamp-bright', fg: colors.night, bg: colors.lampBright, ratio: 11.59 },
  { label: 'night on teal', fg: colors.night, bg: colors.teal, ratio: 7.13 },
  { label: 'paper on teal-deep', fg: colors.paper, bg: colors.tealDeep, ratio: 6.23 },
  { label: 'night on coral', fg: colors.night, bg: colors.coral, ratio: 6.24 },
  { label: 'paper on coral-deep', fg: colors.paper, bg: colors.coralDeep, ratio: 5.54 },
  { label: 'night on paper', fg: colors.night, bg: colors.paper, ratio: 16.1 },
  { label: 'ink-soft on paper', fg: colors.inkSoft, bg: colors.paper, ratio: 10.67 },
  { label: 'teal-ink on paper', fg: colors.tealInk, bg: colors.paper, ratio: 6.7 },
  { label: 'coral-ink on paper', fg: colors.coralInk, bg: colors.paper, ratio: 6.19 },
  { label: 'lamp-ink on paper', fg: colors.lampInk, bg: colors.paper, ratio: 6.18 },
  { label: 'ink-soft on paper-warm', fg: colors.inkSoft, bg: colors.paperWarm, ratio: 9.37 },
  { label: 'night on paper-warm', fg: colors.night, bg: colors.paperWarm, ratio: 14.14 },
  { label: 'lamp-bright on lamp-surface', fg: colors.lampBright, bg: colors.lampSurface, ratio: 9.83 },
  { label: 'teal-bright on teal-surface', fg: colors.tealBright, bg: colors.tealSurface, ratio: 8.22 },
  { label: 'coral-bright on coral-surface', fg: colors.coralBright, bg: colors.coralSurface, ratio: 6.94 },
] as const;

export default tokens;
