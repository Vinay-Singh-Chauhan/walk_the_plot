import { render, screen, within } from '@testing-library/react';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ClueFoundScreen } from '../screens/clue/index.ts';
import { createTranslator } from '../i18n/index.ts';
import { ALL_OBJECTS, NOTEBOOK_LOCALES, Notebook, caseOfPack, notebookFor, notebookStrings } from './index.ts';

describe('notebook objects', () => {
  it('knows the case of every pack, demos included', () => {
    expect(caseOfPack('gayab-ghanti-ta')).toBe('gayab-ghanti');
    expect(caseOfPack('gayab-ghanti-demo-en')).toBe('gayab-ghanti');
    expect(caseOfPack('aakhri-chiraag-hi')).toBe('aakhri-chiraag');
    expect(notebookFor('gayab-ghanti-demo-hi')).toEqual(['wheel-mark', 'brass-flake', 'repair-receipt']);
    expect(notebookFor('no-such-case-en')).toBeNull();
  });

  it('has three objects for every case that ships a pack', () => {
    const packs = readdirSync(resolve(__dirname, '../../public/packs'));
    const cases = new Set(packs.map(caseOfPack));
    for (const id of cases) expect(notebookFor(`${id}-en`), id).toHaveLength(3);
    expect(new Set(ALL_OBJECTS).size).toBe(ALL_OBJECTS.length);
  });

  it('names every object in all 11 languages', () => {
    expect(NOTEBOOK_LOCALES).toEqual(['bn', 'en', 'gu', 'hi', 'kn', 'ml', 'mr', 'od', 'pa', 'ta', 'te']);
    for (const code of NOTEBOOK_LOCALES) {
      const words = notebookStrings(code);
      for (const id of ALL_OBJECTS) expect(words.objects[id]?.trim(), `${code} ${id}`).toBeTruthy();
      expect(words.title.trim()).toBeTruthy();
    }
  });
});

describe('Notebook', () => {
  it('shows what Tara has, and outlines what is still hidden', () => {
    render(<Notebook packId="gayab-ghanti-en" found={2} locale="en" dropNewest />);
    const page = screen.getByRole('region', { name: "Tara's notebook" });
    const slots = within(page).getAllByRole('listitem');
    expect(slots.map((slot) => slot.querySelector('.wtp-nb-label')?.textContent)).toEqual([
      'Wheel mark',
      'Brass flake',
      'Still to find',
    ]);
    expect(within(page).getByText('Just found')).toBeInTheDocument();
    expect(slots[1]?.className).toContain('wtp-nb-slot--new');
    expect(slots[0]?.className).not.toContain('wtp-nb-slot--new');
  });

  it('never shows more than three, and nothing for a case without objects', () => {
    const { container, rerender } = render(<Notebook packId="ulti-ghadi-hi" found={7} locale="hi" />);
    expect(container.querySelectorAll('.wtp-nb-slot--found')).toHaveLength(3);
    expect(screen.getByText('Chamakti chaabi')).toBeInTheDocument();
    rerender(<Notebook packId="unknown-case-en" found={1} locale="en" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('falls back to English for a language without text', () => {
    render(<Notebook packId="gayab-ghanti-en" found={1} locale="fr" />);
    expect(screen.getByText('Wheel mark')).toBeInTheDocument();
  });
});

describe('ClueFoundScreen with the notebook', () => {
  const t = createTranslator('en');

  it('drops the object this answer found into the notebook', () => {
    render(
      <ClueFoundScreen
        t={t}
        clueKey="POTHOLE"
        onContinue={() => undefined}
        reducedMotion
        notebook={{ packId: 'gayab-ghanti-demo-en', found: 1, locale: 'en' }}
      />,
    );
    const page = screen.getByRole('region', { name: "Tara's notebook" });
    expect(within(page).getByText('Wheel mark')).toBeInTheDocument();
    expect(page.dataset.reducedMotion).toBe('true');
  });

  it('keeps the screen as it was when no notebook is passed', () => {
    render(<ClueFoundScreen t={t} clueKey="POTHOLE" onContinue={() => undefined} />);
    expect(screen.queryByRole('region', { name: "Tara's notebook" })).toBeNull();
  });
});
