import { fireEvent, render, screen } from '@testing-library/react';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createTranslator } from '../i18n/index.ts';
import { AccusationScreen } from './AccusationScreen.tsx';
import { SUSPECTS } from './plan.ts';
import { ACCUSATION_LOCALES, accusationStrings } from './strings.ts';

describe('AccusationScreen', () => {
  const en = createTranslator('en');
  const words = accusationStrings('en');

  it('names the three suspects and sends the one the walker taps', () => {
    const onAccuse = vi.fn();
    render(<AccusationScreen t={en} accusation={{ suspects: SUSPECTS, choice: null }} onAccuse={onAccuse} />);
    expect(screen.getByRole('heading', { name: words.title })).toBeInTheDocument();
    const cards = screen.getAllByRole('button', { pressed: false });
    expect(cards).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: /Bhatia ji/ }));
    expect(onAccuse).toHaveBeenCalledWith('BHATIA');
  });

  it('stamps the pick, locks the others and shows Tara’s answer', () => {
    render(<AccusationScreen t={en} accusation={{ suspects: SUSPECTS, choice: 'RAMU' }} onAccuse={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Ramu Kaka/ })).toHaveAttribute('aria-pressed', 'true');
    for (const button of screen.getAllByRole('button', { name: /bhaiya|ji|Kaka/ })) expect(button).toBeDisabled();
    expect(screen.getByText(words.replies.RAMU)).toBeInTheDocument();
  });

  it('speaks Hinglish to a Hindi interface and falls back to English elsewhere', () => {
    expect(accusationStrings('hi').title).toBe('Kisne kiya?');
    expect(accusationStrings('ta-IN').title).toBe('யார் செய்தது?');
    expect(accusationStrings('fr')).toBe(words);
  });
});

/** Where each language's letters live in Unicode; a letter from another Indian block is a translation slip. */
const BLOCK_START: Readonly<Record<string, number>> = {
  bn: 0x0980,
  gu: 0x0a80,
  kn: 0x0c80,
  ml: 0x0d00,
  mr: 0x0900,
  od: 0x0b00,
  pa: 0x0a00,
  ta: 0x0b80,
  te: 0x0c00,
};

/** The letters in text that belong to another Indian script than the language's own. */
function otherScript(text: string, code: string): string {
  const start = BLOCK_START[code];
  if (start === undefined) return '';
  return [...text]
    .filter((ch) => {
      const at = ch.codePointAt(0) ?? 0;
      const danda = at === 0x0964 || at === 0x0965;
      return at >= 0x0900 && at < 0x0d80 && !danda && (at < start || at >= start + 0x80);
    })
    .join('');
}

describe('spoken lines', () => {
  const root = resolve(__dirname, '../../..');
  const spoken = JSON.parse(readFileSync(resolve(root, 'story/drown/accusation.lines.json'), 'utf8')) as {
    voices: Record<string, { lines: Record<string, string> }>;
  };

  it('has text and Tara’s voice in all 11 languages', () => {
    expect(ACCUSATION_LOCALES).toEqual(['bn', 'en', 'gu', 'hi', 'kn', 'ml', 'mr', 'od', 'pa', 'ta', 'te']);
    expect(Object.keys(spoken.voices).sort()).toEqual([...ACCUSATION_LOCALES]);
  });

  it.each(Object.keys(spoken.voices))('%s: captions exactly what Tara says, and every line has its audio', (code) => {
    const lines = spoken.voices[code]?.lines ?? {};
    const words = accusationStrings(code);
    expect(lines.ask).toBe(words.ask);
    for (const suspect of SUSPECTS) {
      expect(lines[suspect.toLowerCase()]).toBe(words.replies[suspect]);
      expect(words.replies[suspect]).toContain(words.suspects[suspect].name.split(' ')[0]);
    }
    expect(otherScript(JSON.stringify(words), code), 'letters from another Indian script').toBe('');
    for (const line of Object.keys(lines)) {
      expect(existsSync(resolve(root, `app/public/drown/${code}/accuse-${line}.mp3`)), line).toBe(true);
    }
  });
});
