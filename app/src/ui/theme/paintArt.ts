import type { ArtAssetKey } from '../artUris.ts';
import { SKIES } from './skies.ts';
import type { ThemeId } from './themes.ts';

type Rgb = readonly [number, number, number];

const INK = '#17130f';

const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb;
const toHex = (rgb: readonly number[]): string =>
  `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`; // prettier-ignore
const mix = (a: Rgb, b: Rgb, share: number): Rgb => a.map((v, i) => v + (b[i] - v) * share) as unknown as Rgb;
const lightness = ([r, g, b]: Rgb): number => (0.299 * r + 0.587 * g + 0.114 * b) / 255;

function ramp(colours: readonly string[]): (level: number) => Rgb {
  const points = colours.map(toRgb);
  return (level) => {
    const at = Math.min(0.9999, Math.max(0, level)) * (points.length - 1);
    return mix(points[Math.floor(at)], points[Math.floor(at) + 1], at % 1);
  };
}

type Paint = (hex: string) => string;

/** Pulls a daylight colour towards the evening ramp, so shapes keep their shading but lose the sun. */
const nightPaint = (colours: readonly string[], share: number): Paint => {
  const shade = ramp(colours);
  return (hex) => toHex(mix(toRgb(hex), shade(lightness(toRgb(hex))), share));
};

/** Lamp glass and lit windows keep their light. */
const LIT = new Set(['#ffb066', '#ffe6ae', '#fff4da', '#fff6de', '#f7c27d', '#f2994a']);
const keepLit =
  (paint: Paint, lit: Paint = (hex) => hex): Paint =>
  (hex) =>
    LIT.has(hex) ? lit(hex) : paint(hex);

function comicPaint(hex: string): string {
  const [r, g, b] = toRgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const light = lightness([r, g, b]);
  const colourful = max === 0 ? 0 : (max - min) / max;
  if (light > 0.93) return '#fff6dc';
  if (light < 0.34) return INK;
  if (b >= r && b >= g) return light > 0.84 ? '#f7e7bd' : light > 0.7 ? '#58a9a2' : '#1f7f7c';
  if (g >= r) return light > 0.84 ? '#f7e7bd' : '#2f8f6b';
  if (colourful > 0.72 || (colourful > 0.6 && light < 0.62)) return light > 0.6 ? '#f0a02c' : '#d23b2c';
  if (colourful > 0.55) return light > 0.7 ? '#f6c445' : '#d23b2c';
  if (light > 0.8) return '#f0e0b8';
  return light > 0.7 ? '#e6b878' : light > 0.55 ? '#c98552' : '#8a4f2c';
}

const NIGHT = {
  dusk: {
    scene: keepLit(nightPaint(['#1d1433', '#4a3060', '#80496c', '#b46a70'], 0.78)),
    people: keepLit(nightPaint(['#1d1433', '#5a3560', '#a05f68', '#e0a27c'], 0.45)),
    ground: nightPaint(['#241a3a', '#46305a', '#60405f', '#7c5168'], 0.93),
    frame: nightPaint(['#130c24', '#1d1433', '#2a1c42', '#5a3a58'], 0.96),
    skyline: nightPaint(['#5a3560', '#7d4a6a', '#94566a', '#a8606a'], 0.92),
    aura: '#8a5a80',
  },
  predawn: {
    scene: keepLit(nightPaint(['#04070f', '#0f1a2d', '#1a2942', '#263a56'], 0.88), () => '#a97440'),
    people: keepLit(nightPaint(['#04070f', '#1b2a42', '#3a4a62', '#64748a'], 0.68), () => '#a97440'),
    ground: nightPaint(['#070d18', '#0e1727', '#152134', '#1b2a42'], 0.95),
    frame: nightPaint(['#03050b', '#05080f', '#0a1120', '#1a2a40'], 0.97),
    skyline: nightPaint(['#0f1c30', '#14253c', '#1a2f48', '#1f3850'], 0.95),
    aura: '#24405a',
  },
} as const;

const HEX = /#[0-9a-f]{6}\b/gi;
const recolour = (svg: string, paint: Paint): string => svg.replace(HEX, (hex) => paint(hex.toLowerCase()));

const recolourGradient = (svg: string, name: RegExp, paint: Paint): string =>
  svg.replace(/<(linear|radial)Gradient id="([^"]+)"[\s\S]*?<\/\1Gradient>/g, (block, _kind, id: string) =>
    name.test(id) ? recolour(block, paint) : block,
  );

/** The far temples and rooftops of the morning picture, without its sky and sun. */
function withSky(svg: string, sky: string, paint: Paint, keepHaze: boolean): string {
  const open = svg.slice(0, svg.indexOf('>') + 1);
  const skyline = svg.slice(svg.indexOf('<path d="M0 282'));
  const haze = /<rect x="0" y="256"[^>]*\/>/;
  const drawn = recolour(keepHaze ? skyline : skyline.replace(haze, ''), paint);
  return `${open}${sky}${drawn.replace(/(<g[^>]*?|<path d="M0 282[^>]*?) opacity="[^"]*"/g, '$1 opacity="0.94"')}`;
}

/** Draws an ink line round every solid shape, the way a printed comic would. */
function inked(svg: string, width: number): string {
  return svg.replace(/<(path|rect|circle|ellipse|polygon)\b[^>]*?\/>/g, (shape) => {
    const fill = /\bfill="([^"]+)"/.exec(shape)?.[1];
    const opacity = Number(/\bopacity="([\d.]+)"/.exec(shape)?.[1] ?? 1);
    const isLight = fill !== undefined && /halo|glow|pool|aura|highlight/.test(fill);
    if (!fill || fill === 'none' || isLight || opacity < 0.75) return shape;
    const bare = shape.replace(/ stroke(-width|-linejoin)?="[^"]*"/g, '');
    return bare.replace(/\s*\/>$/, ` stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>`);
  });
}

const COMIC_WALLS: Partial<Record<ArtAssetKey, string>> = {
  facadeChai: '#d23b2c',
  facadeHaveli: '#1f7f7c',
  facadeHome: '#eba52f',
};

const isTara = (key: ArtAssetKey): boolean => key.startsWith('tara');
const isPerson = (key: ArtAssetKey): boolean => key.startsWith('person');
/** Signs with a fixed meaning look the same in every theme. */
const isSign = (key: ArtAssetKey): boolean => key.startsWith('clue') || key === 'brassBell' || key === 'voiceRibbon';

function paintComic(key: ArtAssetKey, svg: string): string {
  if (key === 'horizonBackdrop') return withSky(svg, SKIES.comic, () => INK, false);
  if (key === 'groundPaving') {
    const stones = recolour(svg, (hex) =>
      hex === '#ffb066' ? '#f0a02c' : lightness(toRgb(hex)) < 0.78 ? '#d9bf88' : '#f3e6c8',
    );
    return stones.replace(/stroke="#[0-9a-f]{6}"/g, `stroke="${INK}"`);
  }
  const wall = COMIC_WALLS[key];
  const flat = wall ? recolourGradient(svg, /wall/, () => wall) : svg;
  const painted = recolour(flat, (hex) => (hex === wall ? hex : comicPaint(hex)));
  return inked(painted, isTara(key) || isPerson(key) ? 2.2 : 2.6);
}

/** Upstairs windows are dark glass by day. In the evening somebody is home. */
const lightWindows = (svg: string): string =>
  svg.replace(/fill="#594B6A" opacity="0\.(72|48)"/g, 'fill="#ffb066" opacity="0.92"');

export function paintArt(key: ArtAssetKey, svg: string, theme: ThemeId): string {
  if (theme === 'morning' || isSign(key)) return svg;
  if (theme === 'comic') return paintComic(key, svg);
  const night = NIGHT[theme];
  if (key === 'horizonBackdrop') return withSky(svg, SKIES[theme], night.skyline, true);
  if (key === 'groundPaving') return recolour(svg, night.ground);
  if (key === 'archFrame') return recolour(svg, night.frame);
  if (isTara(key)) return recolourGradient(svg, /aura/, () => night.aura);
  const scenery = theme === 'dusk' && key.startsWith('facade') ? lightWindows(svg) : svg;
  return recolour(scenery, isPerson(key) ? night.people : night.scene);
}
