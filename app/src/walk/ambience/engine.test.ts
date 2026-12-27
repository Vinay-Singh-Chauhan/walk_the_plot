import { describe, expect, it } from 'vitest';
import { AmbienceEngine, type AmbienceTimers, type AmbienceVoices, type StreetEvent } from './engine.ts';

class FakeVoices implements AmbienceVoices {
  t = 0;
  bed: number[] = [];
  steps: number[] = [];
  events: { kind: StreetEvent; at: number }[] = [];
  odds: number[] = [];
  resumed = 0;
  closed = false;
  now(): number {
    return this.t;
  }
  resume(): void {
    this.resumed += 1;
  }
  setBed(level: number): void {
    this.bed.push(level);
  }
  step(at: number): void {
    this.steps.push(at);
  }
  event(kind: StreetEvent, at: number): void {
    this.events.push({ kind, at });
  }
  odd(at: number): void {
    this.odds.push(at);
  }
  close(): void {
    this.closed = true;
  }
}

const manualTimers: AmbienceTimers = {
  setInterval: () => 0 as unknown as ReturnType<typeof setInterval>,
  clearInterval: () => undefined,
};

function setup(random = () => 0.5) {
  const voices = new FakeVoices();
  const engine = new AmbienceEngine(voices, random, manualTimers);
  const run = (seconds: number) => {
    const end = voices.t + seconds;
    while (voices.t < end) {
      voices.t = Math.round((voices.t + 0.05) * 1000) / 1000;
      engine.tick();
    }
  };
  return { voices, engine, run };
}

const walking = { phase: 'active', status: 'PLAYING', walking: true, cadenceSpm: 120 } as const;

describe('AmbienceEngine', () => {
  it('plays footsteps on the walker’s cadence', () => {
    const { voices, engine, run } = setup();
    engine.update(walking);
    run(5);
    expect(voices.steps.length).toBeGreaterThanOrEqual(9);
    expect(voices.steps.length).toBeLessThanOrEqual(11);
    expect((voices.steps[1] ?? NaN) - (voices.steps[0] ?? NaN)).toBeCloseTo(0.5);
  });

  it('adds a street event every 8 to 17 seconds, never the same one twice in a row', () => {
    let i = 0;
    const { voices, engine, run } = setup(() => [0.1, 0.0, 0.9, 0.0, 0.5, 0.0][i++ % 6] ?? 0);
    engine.update(walking);
    run(60);
    expect(voices.events.length).toBeGreaterThanOrEqual(3);
    const kinds = voices.events.map((e) => e.kind);
    kinds.slice(1).forEach((kind, k) => expect(kind).not.toBe(kinds[k]));
  });

  it('stops footsteps and events on a stop, and plays one odd sound a moment later', () => {
    const { voices, engine, run } = setup();
    engine.update(walking);
    run(3);
    const stepsBefore = voices.steps.length;
    engine.update({ ...walking, status: 'STOPPED', walking: false });
    run(10);
    expect(voices.steps.length).toBe(stepsBefore);
    expect(voices.odds).toHaveLength(1);
    expect(voices.odds[0]).toBeGreaterThan(3 + 2);
  });

  it('mutes the street while listening', () => {
    const { voices, engine, run } = setup();
    engine.update(walking);
    engine.update({ ...walking, status: 'LISTENING' });
    const steps = voices.steps.length;
    run(5);
    expect(voices.bed.at(-1)).toBe(0);
    expect(voices.steps.length).toBe(steps);
    expect(voices.events).toHaveLength(0);
  });

  it('unlocks on a gesture and closes once', () => {
    const { voices, engine } = setup();
    engine.unlock();
    engine.dispose();
    engine.dispose();
    engine.unlock();
    expect(voices.resumed).toBe(1);
    expect(voices.closed).toBe(true);
  });
});
