import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createTranslator } from '../i18n/index.ts';
import { TaraAvatar, restoreTheme } from '../ui/index.ts';
import { ThemePicker } from './ThemePicker.tsx';

beforeEach(() => {
  localStorage.clear();
  restoreTheme();
});

describe('ThemePicker', () => {
  it('changes the page and the pictures at once, and marks the choice', () => {
    render(
      <>
        <ThemePicker t={createTranslator('en')} />
        <TaraAvatar alt="Tara" />
      </>,
    );
    const before = screen.getByRole('img', { name: 'Tara' }).getAttribute('src');
    fireEvent.click(screen.getByRole('button', { name: 'Change the look. Now: Morning' }));
    fireEvent.click(screen.getByRole('button', { name: /^Indian comic/ }));

    expect(document.documentElement.dataset.theme).toBe('comic');
    expect(screen.getByRole('button', { name: /^Indian comic/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /^Morning/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('img', { name: 'Tara' }).getAttribute('src')).not.toBe(before);
  });

  it('speaks the chosen language', () => {
    render(<ThemePicker t={createTranslator('hi')} />);
    fireEvent.click(screen.getByRole('button', { name: 'Look badlo. Abhi: Subah' }));
    expect(screen.getByRole('dialog', { name: 'Look chuno' })).toBeInTheDocument();
  });
});
