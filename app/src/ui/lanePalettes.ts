import type { ThemeId } from './theme/index.ts';

/** Colours of the painted lane. A canvas cannot read tokens cheaply, so each look keeps its own set here. */
export interface LanePalette {
  readonly sky: readonly (readonly [stop: number, colour: string])[];
  readonly sun: string;
  /** Everything fades into this with distance. */
  readonly haze: string;
  readonly skyline: string;
  readonly road: readonly [far: string, middle: string, near: string];
  readonly walls: readonly string[];
  readonly shade: string;
  readonly trim: string;
  /** Share of upstairs windows with a light on, 0 to 1. */
  readonly litWindows: number;
  readonly window: string;
  readonly glass: string;
  readonly shop: string;
  readonly boards: readonly string[];
  readonly awnings: readonly string[];
  readonly pavement: string;
  readonly post: string;
  readonly lamp: string;
  readonly bulb: string;
  readonly glow: number;
  /** How strongly the lamps shine back from the road. */
  readonly wetRoad: number;
  readonly hole: string;
  readonly puddle: string;
}

const dusk: LanePalette = {
  sky: [
    [0, '#0d1c33'],
    [0.4, '#1d3a56'],
    [0.68, '#5a6a78'],
    [0.89, '#d08a5e'],
    [1, '#ffc887'],
  ],
  sun: '#ffd8a0',
  haze: '#d8966a',
  skyline: '#a96f5c',
  road: ['#e9a874', '#263442', '#0f1b2a'],
  walls: ['#33465a', '#3d4756', '#2c4152', '#4a4650'],
  shade: '#0c1726',
  trim: '#7f7470',
  litWindows: 0.42,
  window: '#ffc673',
  glass: '#1a2a3c',
  shop: '#ffb45c',
  boards: ['#1f5a5c', '#7d2f3a', '#c08a35', '#27466b'],
  awnings: ['#8d4035', '#2d5b5e', '#a8703a'],
  pavement: '#3b4754',
  post: '#0b1523',
  lamp: '#ffc371',
  bulb: '#fff3d6',
  glow: 0.75,
  wetRoad: 0.2,
  hole: '#070d16',
  puddle: '#3d5468',
};

const morning: LanePalette = {
  sky: [
    [0, '#a9c6d3'],
    [0.4, '#cbdcdc'],
    [0.72, '#eee3cd'],
    [1, '#ffe3b5'],
  ],
  sun: '#fff3d4',
  haze: '#f2dcbc',
  skyline: '#d8c4ab',
  road: ['#f3dfc0', '#a59a8d', '#847b72'],
  walls: ['#c98f6f', '#d9b48a', '#a9b5a8', '#c7a08d'],
  shade: '#5a4a45',
  trim: '#f3e2c8',
  litWindows: 0.1,
  window: '#ffe1a6',
  glass: '#5f7480',
  shop: '#6d5a4e',
  boards: ['#2f6d6b', '#9b3c40', '#d79a3b', '#3f648c'],
  awnings: ['#a8483a', '#3a6d6c', '#c98a35'],
  pavement: '#c9bba8',
  post: '#38464c',
  lamp: '#ffe2a8',
  bulb: '#fff8e6',
  glow: 0.22,
  wetRoad: 0,
  hole: '#3a322e',
  puddle: '#8fa6ad',
};

const predawn: LanePalette = {
  ...dusk,
  sky: [
    [0, '#04070f'],
    [0.5, '#0a1628'],
    [0.85, '#1b3348'],
    [1, '#3d5566'],
  ],
  sun: '#7f9aa8',
  haze: '#2c4456',
  skyline: '#22384a',
  road: ['#3a5262', '#131f2e', '#070d17'],
  walls: ['#16263a', '#1b2a3b', '#132436', '#212b3a'],
  shade: '#050a13',
  trim: '#34495c',
  litWindows: 0.08,
  window: '#d99f62',
  glass: '#0b1626',
  shop: '#3a2f2a',
  boards: ['#173d40', '#4a2029', '#5f471f', '#1a2f48'],
  awnings: ['#4a2824', '#1b3a3d', '#54391f'],
  pavement: '#1d2b3a',
  post: '#050a12',
  lamp: '#e0a868',
  bulb: '#ffe2b8',
  glow: 0.5,
  wetRoad: 0.14,
  hole: '#02050a',
  puddle: '#24394b',
};

const comic: LanePalette = {
  ...morning,
  sky: [
    [0, '#f6c445'],
    [1, '#fbe19a'],
  ],
  sun: '#fff0bf',
  haze: '#f7d98a',
  skyline: '#c9801c',
  road: ['#f3d995', '#c9a566', '#a8834a'],
  walls: ['#d23b2c', '#1f7f7c', '#e0912a', '#b5532f'],
  shade: '#17130f',
  trim: '#fff0cd',
  litWindows: 0.3,
  window: '#ffe27a',
  glass: '#2b2a28',
  shop: '#3a2417',
  boards: ['#f6c445', '#fff0cd', '#1f7f7c', '#d23b2c'],
  awnings: ['#1f7f7c', '#c5321f', '#f0a02c'],
  pavement: '#dcc088',
  post: '#17130f',
  glow: 0.18,
  hole: '#17130f',
  puddle: '#58a9a2',
};

export const LANE_PALETTES: Readonly<Record<ThemeId, LanePalette>> = { morning, dusk, predawn, comic };
