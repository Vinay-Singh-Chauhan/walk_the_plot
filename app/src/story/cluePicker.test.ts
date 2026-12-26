import { describe, expect, it } from 'vitest';
import type { PackAudio, PackLines } from '../api/contentPack.ts';
import { CluePicker } from './cluePicker.ts';

function clip(id: string): PackAudio {
  return {
    file: `audio/${id}.mp3`,
    caption: `Caption ${id}`,
    durationMs: 1000,
    sha256: '0'.repeat(64),
  };
}

function sequenceRng(values: readonly number[]): () => number {
  let index = 0;
  return () => {
    const value = values[index % values.length];
    index += 1;
    return value;
  };
}

describe('CluePicker', () => {
  it('never repeats immediately across 20 picks when array length >= 2', () => {
    const picker = new CluePicker(sequenceRng([0, 0, 0.99, 0.5, 0, 0.25, 0.75, 0.99]));
    const variants = [clip('v1'), clip('v2')];

    let previous: PackAudio | null = null;
    for (let i = 0; i < 20; i += 1) {
      const picked = picker.pickVariant('clue:Q1:POTHOLE', variants);
      if (previous !== null) {
        expect(picked.file).not.toBe(previous.file);
      }
      previous = picked;
    }
  });

  it('never repeats immediately across 20 picks with 3 variants even when RNG always returns 0', () => {
    const picker = new CluePicker(() => 0);
    const variants = [clip('a'), clip('b'), clip('c')];

    let previous: PackAudio | null = null;
    for (let i = 0; i < 20; i += 1) {
      const picked = picker.pickVariant('clue:Q1:GARBAGE', variants);
      if (previous !== null) {
        expect(picked.file).not.toBe(previous.file);
      }
      previous = picked;
    }
  });

  it('returns the sole clip when array length is 1', () => {
    const picker = new CluePicker(() => 0.5);
    const single = [clip('only')];
    expect(picker.pickVariant('clue:Q1:CLEAR', single).file).toBe('audio/only.mp3');
    expect(picker.pickVariant('clue:Q1:CLEAR', single).file).toBe('audio/only.mp3');
  });

  it('rotates stop, thinking, safety, retry, and tapPrompt lines independently', () => {
    const picker = new CluePicker(() => 0);
    const lines: PackLines = {
      stop: [clip('stop_1'), clip('stop_2')],
      thinking: [clip('think_1'), clip('think_2')],
      safety: [clip('safe_1'), clip('safe_2')],
      retry: [clip('retry_1'), clip('retry_2')],
      tapPrompt: [clip('tap_1'), clip('tap_2')],
    };

    const kinds = ['stop', 'thinking', 'safety', 'retry', 'tapPrompt'] as const;
    for (const kind of kinds) {
      const first = picker.pickLine(lines, kind);
      const second = picker.pickLine(lines, kind);
      const third = picker.pickLine(lines, kind);
      expect(first).not.toBeNull();
      expect(second).not.toBeNull();
      expect(third).not.toBeNull();
      expect(second?.file).not.toBe(first?.file);
      expect(third?.file).not.toBe(second?.file);
    }
  });

  it('returns null for missing optional lines', () => {
    const picker = new CluePicker();
    expect(picker.pickLine(undefined, 'stop')).toBeNull();
    expect(picker.pickLine({}, 'safety')).toBeNull();
  });

  it('picks clues per beatId and clueKey independently and supports reset', () => {
    const picker = new CluePicker(() => 0);
    const clues = {
      POTHOLE: [clip('p1'), clip('p2')],
      CLEAR: [clip('c1'), clip('c2')],
    };

    expect(picker.pickClue('Q1', clues, 'POTHOLE')?.file).toBe('audio/p1.mp3');
    expect(picker.pickClue('Q1', clues, 'POTHOLE')?.file).toBe('audio/p2.mp3');
    expect(picker.pickClue('Q2', clues, 'POTHOLE')?.file).toBe('audio/p1.mp3');
    expect(picker.pickClue('Q1', clues, 'CLEAR')?.file).toBe('audio/c1.mp3');

    picker.reset();
    expect(picker.pickClue('Q1', clues, 'POTHOLE')?.file).toBe('audio/p1.mp3');
  });
});
