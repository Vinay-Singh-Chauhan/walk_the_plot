import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActivityLog, InMemoryActivityStore, localDate } from '../../activity/index.ts';
import { DemoMotionSource } from '../../demo/index.ts';
import { ManualMotionSource } from '../../platform/motion/index.ts';
import { WakeLockManager } from '../../story/index.ts';
import { FREE_WALK_SAVE_MS, FreeWalkController, type FreeWalkPorts } from './freeWalk.ts';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 30, 7, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

function setup(over: Partial<FreeWalkPorts> = {}) {
  const sensor = new ManualMotionSource();
  const log = new ActivityLog(new InMemoryActivityStore());
  let call: (() => void) | null = null;
  const walk = new FreeWalkController({
    createSensorMotion: () => sensor,
    createSwitchMotion: () => new DemoMotionSource(),
    createWakeLock: () => new WakeLockManager({ navigator: {} }),
    onPhoneCall: (listener) => {
      call = listener;
      return () => {
        call = null;
      };
    },
    activity: log,
    now: () => Date.now(),
    ...over,
  });
  return { walk, sensor, log, ringPhone: () => call?.() };
}

/** Two steps a second for `seconds`, keeping the clock in step. */
async function stride(sensor: ManualMotionSource, seconds: number): Promise<void> {
  for (let s = 0; s < seconds; s += 1) {
    const base = performance.now();
    for (let i = 0; i < 50; i += 1) {
      const t = i * 20;
      sensor.emit(base + t, 0, 9.81 + 3 * Math.sin((2 * Math.PI * 2 * t) / 1000), 0);
    }
    await vi.advanceTimersByTimeAsync(1000);
  }
}

async function stand(sensor: ManualMotionSource, seconds: number): Promise<void> {
  for (let s = 0; s < seconds; s += 1) {
    const base = performance.now();
    for (let i = 0; i < 50; i += 1) sensor.emit(base + i * 20, 0, 9.81, 0);
    await vi.advanceTimersByTimeAsync(1000);
  }
}

const today = () => localDate(Date.now());

describe('free walk', () => {
  it('counts steps and walking time, and adds them to today once', async () => {
    const { walk, sensor, log } = setup();
    expect(walk.getView().phase).toBe('ready');
    walk.start('granted');
    await stride(sensor, 20);
    expect(walk.getView()).toMatchObject({ phase: 'active', walking: true, manualSwitch: false });
    expect(walk.getView().steps).toBeGreaterThan(30);
    const summary = walk.end();
    walk.end();
    await vi.advanceTimersByTimeAsync(10);
    expect((await log.read())[today()]).toMatchObject({
      steps: summary.steps,
      activeSeconds: summary.activeSeconds,
      walks: 1,
    });
    expect(summary.activeSeconds).toBeGreaterThanOrEqual(18);
  });

  it('does not count time standing still', async () => {
    const { walk, sensor } = setup();
    walk.start('granted');
    await stride(sensor, 10);
    const walked = walk.getView().activeSeconds;
    await stand(sensor, 30);
    expect(walk.getView().walking).toBe(false);
    expect(walk.getView().activeSeconds).toBeLessThanOrEqual(walked + 5);
  });

  it('saves along the way, so a closed app keeps most of the walk', async () => {
    const { walk, sensor, log } = setup();
    walk.start('granted');
    await stride(sensor, FREE_WALK_SAVE_MS / 1000 + 2);
    expect((await log.read())[today()]?.activeSeconds).toBeGreaterThanOrEqual(25);
    expect((await log.read())[today()]?.walks).toBe(0);
    walk.dispose();
  });

  it('stops counting while paused, and a phone call pauses it', async () => {
    const { walk, sensor, ringPhone } = setup();
    walk.start('granted');
    await stride(sensor, 5);
    ringPhone();
    expect(walk.getView().phase).toBe('paused');
    const paused = walk.getView().activeSeconds;
    await stride(sensor, 20);
    expect(walk.getView().activeSeconds).toBe(paused);
    walk.resume();
    await stride(sensor, 5);
    expect(walk.getView().activeSeconds).toBeGreaterThan(paused);
    walk.dispose();
  });

  it('with only the Walk/Stop switch, counts minutes but no steps', async () => {
    const { walk, log } = setup();
    walk.start('denied');
    expect(walk.getView().manualSwitch).toBe(true);
    await vi.advanceTimersByTimeAsync(20_000);
    walk.setWalking(false);
    await vi.advanceTimersByTimeAsync(20_000);
    const summary = walk.end();
    await vi.advanceTimersByTimeAsync(10);
    expect(summary.steps).toBe(0);
    expect(summary.activeSeconds).toBeGreaterThanOrEqual(19);
    expect(summary.activeSeconds).toBeLessThanOrEqual(22);
    expect((await log.read())[today()]).toMatchObject({ steps: 0, walks: 1 });
  });

  it('ignores actions in the wrong phase and works without a log', async () => {
    const { walk } = setup({ activity: undefined });
    walk.pause();
    walk.resume();
    expect(walk.getView().phase).toBe('ready');
    walk.start('granted');
    walk.start('granted');
    expect(walk.end()).toEqual({ steps: 0, activeSeconds: 0 });
    expect(walk.getView().phase).toBe('ended');
  });
});
