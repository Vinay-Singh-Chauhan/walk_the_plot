import { describe, expect, it } from 'vitest';
import demoPack from '../../public/packs/gayab-ghanti-demo-hi/v1/pack.json';
import { captionLineAt, splitCaption } from './captionLines.ts';

describe('splitCaption', () => {
  it('gives one line per sentence and keeps every word', () => {
    const text = 'Namaste, assistant. Main Inspector Tara hoon. Aur aaj subah? Sirf khali hook.';
    const lines = splitCaption(text);
    expect(lines).toEqual(['Namaste, assistant.', 'Main Inspector Tara hoon.', 'Aur aaj subah?', 'Sirf khali hook.']);
    expect(lines.join(' ')).toBe(text);
  });

  it('joins a very short sentence to the next one', () => {
    expect(splitCaption('Ready? Chalo shuru karte hain.')).toEqual(['Ready? Chalo shuru karte hain.']);
    expect(splitCaption('Gate par koi nahi tha. Kyun?')).toEqual(['Gate par koi nahi tha. Kyun?']);
  });

  it('splits Devanagari sentences too, and handles no text', () => {
    expect(splitCaption('नमस्ते दोस्तों। आज मौसम अच्छा है।')).toEqual(['नमस्ते दोस्तों।', 'आज मौसम अच्छा है।']);
    expect(splitCaption('  ')).toEqual([]);
  });

  it('loses nothing in the real story', () => {
    for (const beat of demoPack.beats) expect(splitCaption(beat.audio.caption).join(' ')).toBe(beat.audio.caption);
  });
});

describe('captionLineAt', () => {
  const lines = ['aaaaaaaaaaaaaaaaaaaa', 'bbbbbbbbbbbbbbbbbbbb', 'cccccccccccccccccccc'];

  it('moves through the lines with the audio', () => {
    expect([0, 3, 5, 8, 9].map((s) => captionLineAt(lines, s, 9))).toEqual([0, 1, 1, 2, 2]);
  });

  it('gives a longer sentence more time', () => {
    expect(captionLineAt(['a'.repeat(80), 'b'.repeat(10)], 6, 9)).toBe(0);
  });

  it('stays on a real line for odd times', () => {
    expect(captionLineAt(lines, 99, 9)).toBe(2);
    expect(captionLineAt(lines, -1, 9)).toBe(0);
    expect(captionLineAt(lines, Number.NaN, 9)).toBe(0);
    expect(captionLineAt(lines, 4, 0)).toBe(0);
    expect(captionLineAt([], 4, 9)).toBe(0);
  });
});
