import { describe, expect, it } from 'vitest';
import { ambienceMix, stepInterval } from './mix.ts';

describe('ambienceMix', () => {
  it('is silent while the microphone listens, so the street never enters the answer', () => {
    expect(ambienceMix({ phase: 'active', status: 'LISTENING', walking: true })).toEqual({
      bed: 0,
      footsteps: false,
      events: false,
      oddOnStop: false,
    });
  });

  it('plays the full street with footsteps and events while walking', () => {
    const mix = ambienceMix({ phase: 'active', status: 'PLAYING', walking: true });
    expect(mix.footsteps).toBe(true);
    expect(mix.events).toBe(true);
    expect(mix.bed).toBeGreaterThan(0.3);
  });

  it('goes quiet with one odd sound when the walker stops', () => {
    for (const mix of [
      ambienceMix({ phase: 'active', status: 'STOPPED', walking: false }),
      ambienceMix({ phase: 'active', status: 'PLAYING', walking: false }),
    ]) {
      expect(mix.bed).toBeLessThan(0.2);
      expect(mix.footsteps).toBe(false);
      expect(mix.events).toBe(false);
      expect(mix.oddOnStop).toBe(true);
    }
  });

  it('keeps the street low under a question and silent when paused, ending or not started', () => {
    expect(ambienceMix({ phase: 'active', status: 'ASKING', walking: true }).bed).toBeLessThan(0.3);
    for (const status of ['PAUSED', 'ENDING', 'READY'] as const) {
      expect(ambienceMix({ phase: 'active', status, walking: true }).bed).toBe(0);
    }
    expect(ambienceMix({ phase: 'ended', status: 'PLAYING', walking: true }).bed).toBe(0);
    expect(ambienceMix({ phase: 'loading', status: 'PLAYING', walking: true }).bed).toBe(0);
  });
});

describe('stepInterval', () => {
  it('matches the cadence and stays within a human range', () => {
    expect(stepInterval(120)).toBeCloseTo(0.5);
    expect(stepInterval(0)).toBeCloseTo(60 / 105);
    expect(stepInterval(400)).toBeCloseTo(60 / 140);
    expect(stepInterval(20)).toBeCloseTo(60 / 70);
  });
});
