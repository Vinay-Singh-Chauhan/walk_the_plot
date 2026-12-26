import { useSyncExternalStore } from 'react';
import { DEFAULT_THEME, THEMES, isThemeId, type ThemeId } from './themes.ts';

export const THEME_STORAGE_KEY = 'wtp.theme';

const listeners = new Set<() => void>();
let current: ThemeId = DEFAULT_THEME;

function paintPage(theme: ThemeId): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === DEFAULT_THEME) delete root.dataset.theme;
  else root.dataset.theme = theme;
  const chrome = THEMES.find((info) => info.id === theme)?.chrome;
  if (chrome) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', chrome);
}

function readSaved(): ThemeId {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeId(saved) ? saved : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

function show(theme: ThemeId): void {
  current = theme;
  paintPage(theme);
  listeners.forEach((listener) => listener());
}

export const getTheme = (): ThemeId => current;

export function setTheme(theme: ThemeId): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The look still holds until the page closes.
  }
  show(theme);
}

/** Reads the saved look. Runs before the first render, so the page never flashes the wrong colours. */
export function restoreTheme(): void {
  show(readSaved());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useTheme = (): ThemeId => useSyncExternalStore(subscribe, getTheme, () => DEFAULT_THEME);
