/** The looks a player can choose. Morning is what tokens.css holds, so it needs no override. */
export type ThemeId = 'morning' | 'dusk' | 'predawn' | 'comic';

export interface ThemeInfo {
  readonly id: ThemeId;
  /** Needs light text in the phone's status bar. */
  readonly dark: boolean;
  /** Browser toolbar colour. */
  readonly chrome: string;
  /** Sky, wall and window colours for the preview in the picker. */
  readonly swatch: readonly [sky: string, wall: string, light: string];
}

export const THEMES: readonly ThemeInfo[] = [
  { id: 'dusk', dark: true, chrome: '#0b1626', swatch: ['#d08a5e', '#33465a', '#ffc371'] },
  { id: 'morning', dark: false, chrome: '#fbf7f0', swatch: ['#cbdcdc', '#d9b48a', '#fbf7f0'] },
  { id: 'predawn', dark: true, chrome: '#05080f', swatch: ['#0c1930', '#1d3a52', '#e0a868'] },
  { id: 'comic', dark: false, chrome: '#17130f', swatch: ['#f6c445', '#d23b2c', '#17130f'] },
];

export const DEFAULT_THEME: ThemeId = 'dusk';

export function isThemeId(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}
