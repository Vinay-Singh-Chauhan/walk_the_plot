import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccusationRun, PICK_LIMIT_MS, REPLY_LIMIT_MS } from './accusationRun.ts';
import { accusationFor } from './plan.ts';

const plan = accusationFor('gayab-ghanti-hi');

function setup() {
  if (!plan) throw new Error('plan');
  const played: { url: string; done: () => void }[] = [];
  const onChange = vi.fn();
  const run = new AccusationRun({
    plan,
    beforeUrl: 'B5.mp3',
    play: (url, done) => played.push({ url, done }),
    onChange,
  });
  return { run, played, onChange };
}

describe('accusationFor', () => {
  it('asks only in the full Gayab Ghanti case, in its own language', () => {
    expect(accusationFor('gayab-ghanti-hi')).toEqual({
      beforeBeat: 'B5',
      suspects: ['RAJU', 'BHATIA', 'RAMU'],
      voice: 'hi',
    });
    expect(accusationFor('gayab-ghanti-ta')?.voice).toBe('ta');
    expect(accusationFor('gayab-ghanti-demo-hi')).toBeNull();
    expect(accusationFor('another-case-hi')).toBeNull();
  });
});

describe('AccusationRun', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('holds the receipt beat, asks once, and plays it after Tara answers the pick', () => {
    const { run, played } = setup();
    const release = vi.fn();
    expect(run.hold('B4.mp3', release)).toBe(false);
    expect(run.hold('B5.mp3', release)).toBe(true);
    expect(played.map((p) => p.url)).toEqual(['/drown/hi/accuse-ask.mp3']);
    expect(run.view()).toEqual({ suspects: ['RAJU', 'BHATIA', 'RAMU'], choice: null });

    run.accuse('RAMU');
    expect(run.view()?.choice).toBe('RAMU');
    expect(played.at(-1)?.url).toBe('/drown/hi/accuse-ramu.mp3');
    expect(release).not.toHaveBeenCalled();

    played.at(-1)?.done();
    expect(release).toHaveBeenCalledTimes(1);
    expect(run.view()).toBeNull();
    expect(run.pick).toBe('RAMU');
    expect(run.hold('B5.mp3', vi.fn())).toBe(false);
  });

  it('keeps its place across a pause: no second question, and the new hold is the one released', () => {
    const { run, played } = setup();
    const first = vi.fn();
    const second = vi.fn();
    run.hold('B5.mp3', first);
    run.hold('B5.mp3', second);
    expect(played).toHaveLength(1);
    run.accuse('RAJU');
    played.at(-1)?.done();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('goes on without a pick when nobody taps, as with the phone in a pocket', () => {
    const { run, played } = setup();
    const release = vi.fn();
    run.hold('B5.mp3', release);
    vi.advanceTimersByTime(PICK_LIMIT_MS - 1);
    expect(release).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(release).toHaveBeenCalledTimes(1);
    expect(run.view()).toBeNull();
    expect(run.pick).toBeNull();
    run.accuse('RAJU');
    expect(played).toHaveLength(1);
  });

  it('never holds the story longer than the reply limit, and ignores a second pick', () => {
    const { run, played } = setup();
    const release = vi.fn();
    run.hold('B5.mp3', release);
    run.accuse('BHATIA');
    run.accuse('RAJU');
    expect(played).toHaveLength(2);
    vi.advanceTimersByTime(REPLY_LIMIT_MS);
    expect(release).toHaveBeenCalledTimes(1);
    played.at(-1)?.done();
    expect(release).toHaveBeenCalledTimes(1);
    expect(run.pick).toBe('BHATIA');
  });
});
