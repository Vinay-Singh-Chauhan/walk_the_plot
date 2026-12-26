/** The looks a player can choose. Morning is the original one and needs no override. */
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
  { id: 'morning', dark: false, chrome: '#5b4b9e', swatch: ['#f7cdb0', '#b8a4e3', '#fffdf9'] },
  { id: 'dusk', dark: true, chrome: '#1d1433', swatch: ['#d9705c', '#3a2560', '#ffcf7d'] },
  { id: 'predawn', dark: true, chrome: '#05080f', swatch: ['#0c1930', '#1d3a52', '#e0a868'] },
  { id: 'comic', dark: false, chrome: '#17130f', swatch: ['#f6c445', '#d23b2c', '#17130f'] },
];

export const DEFAULT_THEME: ThemeId = 'morning';

export function isThemeId(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}
