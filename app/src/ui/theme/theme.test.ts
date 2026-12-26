import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { artAssets } from '../art/index.ts';
import { getArtDataUri, type ArtAssetKey } from '../artUris.ts';
import { paintArt } from './paintArt.ts';
import { THEMES, THEME_STORAGE_KEY, getTheme, restoreTheme, setTheme, type ThemeId } from './index.ts';

const EXTRA: readonly ThemeId[] = ['dusk', 'predawn', 'comic'];
const root = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  restoreTheme();
});
afterEach(() => vi.restoreAllMocks());

describe('the chosen look', () => {
  it('starts as Morning, with no theme mark on the page', () => {
    expect(getTheme()).toBe('morning');
    expect(root.dataset.theme).toBeUndefined();
  });

  it('is kept for the next visit', () => {
    setTheme('dusk');
    expect(root.dataset.theme).toBe('dusk');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dusk');
    restoreTheme();
    expect(getTheme()).toBe('dusk');
  });

  it('falls back to Morning when the saved value is unknown', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'neon');
    restoreTheme();
    expect(getTheme()).toBe('morning');
  });

  it('still changes when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    setTheme('comic');
    expect(root.dataset.theme).toBe('comic');
  });
});

describe('painted art', () => {
  const keys = Object.keys(artAssets) as ArtAssetKey[];

  it.each(EXTRA)('keeps every picture valid in %s', (theme) => {
    for (const key of keys) {
      const svg = paintArt(key, artAssets[key].svg, theme);
      const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml');
      expect(parsed.querySelector('parsererror'), key).toBeNull();
      expect(svg, key).not.toMatch(/NaN|undefined/);
    }
  });

  it('leaves Morning and the clue signs as they were drawn', () => {
    for (const key of keys) expect(paintArt(key, artAssets[key].svg, 'morning')).toBe(artAssets[key].svg);
    for (const theme of EXTRA) expect(getArtDataUri('cluePothole', theme)).toBe(getArtDataUri('cluePothole'));
  });

  it.each(EXTRA)('repaints the street in %s', (theme) => {
    for (const key of ['horizonBackdrop', 'groundPaving', 'facadeChai', 'propLampGlow'] as const)
      expect(getArtDataUri(key, theme), key).not.toBe(getArtDataUri(key));
  });
});

describe('contrast', () => {
  const read = (name: string) => readFileSync(resolve(import.meta.dirname, '../tokens', name), 'utf8');
  const tokensIn = (css: string) =>
    Object.fromEntries([...css.matchAll(/--wtp-([a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
  const base = tokensIn(read('tokens.css').split('@media')[0]);
  const themed = (theme: ThemeId): Record<string, string> => {
    const block = read('themes.css').split(`:root[data-theme='${theme}'] {`)[1]?.split('\n}')[0] ?? '';
    return { ...base, ...tokensIn(block) };
  };
  const hexOf = (tokens: Record<string, string>, name: string): string => {
    const value = tokens[name];
    const alias = /^var\(--wtp-([a-z-]+)\)$/.exec(value)?.[1];
    return alias ? hexOf(tokens, alias) : value;
  };
  const luminance = (hex: string): number => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const pairs: readonly (readonly [string, readonly string[]])[] = [
    [
      'plum',
      [
        'cream',
        'paper',
        'cream-warm',
        'sandstone',
        'lavender-wash',
        'orange-wash',
        'sage-wash',
        'coral-wash',
        'peach-wash',
      ],
    ],
    ['plum-soft', ['cream', 'paper', 'cream-warm']],
    ['plum-muted', ['cream', 'paper', 'cream-warm']],
    ['lavender-ink', ['cream', 'paper', 'lavender-wash']],
    ['orange-ink', ['cream', 'paper', 'orange-wash']],
    ['sage-ink', ['cream', 'paper', 'sage-wash']],
    ['coral-ink', ['cream', 'paper', 'coral-wash']],
    ['on-accent', ['lavender-btn', 'lavender-ink']],
    ['on-danger', ['danger-btn', 'danger-btn-hover']],
  ];

  it.each(THEMES.map(({ id }) => id))('keeps text at 4.5:1 or better in %s', (theme) => {
    const tokens = themed(theme);
    for (const [ink, grounds] of pairs)
      for (const ground of grounds) {
        const [hi, lo] = [luminance(hexOf(tokens, ink)), luminance(hexOf(tokens, ground))].sort((a, b) => b - a);
        expect((hi + 0.05) / (lo + 0.05), `${ink} on ${ground}`).toBeGreaterThanOrEqual(4.5);
      }
  });
});
