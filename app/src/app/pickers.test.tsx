import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CASE_IDS } from '../cases/index.ts';
import { createTranslator } from '../i18n/index.ts';
import { CasePicker } from './CasePicker.tsx';
import { LanguagePicker } from './LanguagePicker.tsx';

const en = createTranslator('en');
const button = (name: string | RegExp) => screen.getByRole('button', { name });

describe('LanguagePicker', () => {
  it('lists all 11 languages in their own script and hands back the full locale', () => {
    const onSelect = vi.fn();
    render(<LanguagePicker t={en} onSelect={onSelect} />);
    fireEvent.click(button(en('languages.open', { name: 'English' })));
    const list = screen.getByRole('group', { name: en('languages.title') });
    expect(within(list).getAllByRole('button')).toHaveLength(11);
    expect(within(list).getByRole('button', { name: /English/ })).toHaveAttribute('aria-pressed', 'true');
    expect(within(list).getByRole('button', { name: /தமிழ்/ })).toHaveTextContent(en('languages.beta'));
    expect(within(list).getByRole('button', { name: /हिन्दी/ })).not.toHaveTextContent(en('languages.beta'));
    fireEvent.click(within(list).getByRole('button', { name: /தமிழ்/ }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ code: 'ta', bcp47: 'ta-IN' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('CasePicker', () => {
  it('opens solved cases and the next one, and says how to open the rest', () => {
    const onSelect = vi.fn();
    render(<CasePicker t={en} selected="ulti-ghadi" solved={['gayab-ghanti']} onSelect={onSelect} />);
    fireEvent.click(button(/Case 2 of 5/));
    const rows = within(screen.getByRole('dialog')).getAllByRole('listitem');
    expect(rows).toHaveLength(CASE_IDS.length);
    const states = rows.map((row) => within(row).getByRole('button').getAttribute('data-state'));
    expect(states).toEqual(['solved', 'open', 'locked', 'locked', 'locked']);
    const third = within(rows[2] as HTMLElement).getByRole('button');
    expect(third).toBeDisabled();
    expect(third).toHaveTextContent(en('caseList.locked', { count: 2 }));
    fireEvent.click(within(rows[0] as HTMLElement).getByRole('button'));
    expect(onSelect).toHaveBeenCalledWith('gayab-ghanti');
  });
});
