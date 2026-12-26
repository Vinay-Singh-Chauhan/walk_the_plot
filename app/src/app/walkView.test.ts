import { describe, expect, it } from 'vitest';
import type { WalkView } from '../walk/controller/index.ts';
import { INITIAL_BBOX, parseBbox } from './bbox.ts';
import { chooseWalkScreen, formatClock } from './walkView.ts';

type Input = Parameters<typeof chooseWalkScreen>[0];
const clue: WalkView['clue'] = { key: 'POTHOLE', line: '', findings: ['POTHOLE'], transcript: null };
const view = (over: Partial<Input>): Input => ({
  phase: 'active',
  status: 'PLAYING',
  clue: null,
  error: null,
  ...over,
});

describe('chooseWalkScreen', () => {
  it.each([
    [{ phase: 'loading', status: 'READY' }, 'loading'],
    [{ phase: 'ready', status: 'READY' }, 'walk'],
    [{ phase: 'error', error: 'PACK' }, 'pack-error'],
    [{ status: 'LISTENING', error: 'PLAYBACK' }, 'walk'],
    [{ status: 'PLAYING' }, 'walk'],
    [{ status: 'ASKING' }, 'walk'],
    [{ status: 'LISTENING' }, 'listening'],
    [{ status: 'THINKING' }, 'thinking'],
    [{ status: 'TAP_ANSWER' }, 'tap-answer'],
    [{ status: 'PLAYING', clue }, 'clue'],
    [{ status: 'PAUSED', clue }, 'walk'],
    [{ status: 'STOPPED', clue }, 'walk'],
    [{ status: 'ENDING', clue }, 'walk'],
  ] satisfies [Partial<Input>, string][])('%j shows %s', (over, screen) => {
    expect(chooseWalkScreen(view(over))).toBe(screen);
  });

  it('formats the clock', () => {
    expect([0, 65, 612.9, -3].map(formatClock)).toEqual(['0:00', '1:05', '10:12', '0:00']);
  });
});

describe('parseBbox', () => {
  it('parses, clamps and refuses', () => {
    expect(parseBbox('77.1,28.5,77.3,28.7')).toEqual([77.1, 28.5, 77.3, 28.7]);
    expect(parseBbox('-250,-95,250,95')).toEqual([-180, -90, 180, 90]);
    expect(parseBbox('1,2,3')).toBeNull();
    expect(parseBbox('a,b,c,d')).toBeNull();
    expect(parseBbox('5,0,1,1')).toBeNull();
    expect(INITIAL_BBOX[0]).toBeLessThan(INITIAL_BBOX[2]);
  });
});
