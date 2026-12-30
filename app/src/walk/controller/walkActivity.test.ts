import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActivityLog, InMemoryActivityStore, localDate, type DayRecord } from '../../activity/index.ts';
import { DEMO_PACK, DENIED, GRANTED, createHarness, finishClip, settle, startWalk } from './testHarness.ts';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-26T10:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

function withLog(h: ReturnType<typeof createHarness>, log: ActivityLog) {
  return { ...h, ports: { ...h.ports, activity: log } };
}

/** Two steps a second from the phone's sensor; the Walk switch alone counts minutes but no steps. */
async function walkFor(h: ReturnType<typeof createHarness>, seconds: number): Promise<void> {
  const base = performance.now();
  for (let i = 0; i < seconds * 50; i += 1) {
    const t = i * 20;
    h.sensor.emit(base + t, 0, 9.81 + 3 * Math.sin((2 * Math.PI * 2 * t) / 1000), 0);
  }
  await settle(seconds * 1000);
}

async function today(log: ActivityLog): Promise<DayRecord | undefined> {
  return (await log.read())[localDate(Date.now())];
}

describe('walks in the daily record', () => {
  it('adds a story walk to today, once', async () => {
    const log = new ActivityLog(new InMemoryActivityStore());
    const h = withLog(createHarness(), log);
    const { walk, onEnded } = await startWalk(h, { access: GRANTED });
    await walkFor(h, 6);
    await finishClip(h);
    walk.end();
    await settle(3000);
    const info = onEnded.mock.calls[0]?.[0];
    expect(info?.steps).toBeGreaterThan(3);
    expect(await today(log)).toMatchObject({
      steps: info?.steps,
      activeSeconds: info?.activeSeconds,
      walks: 1,
      longestWalkSeconds: info?.activeSeconds,
    });
    walk.dispose();
  });

  it('counts minutes but no steps when only the Walk switch is used', async () => {
    const log = new ActivityLog(new InMemoryActivityStore());
    const h = withLog(createHarness(), log);
    const { walk } = await startWalk(h, { access: DENIED });
    walk.setWalking(true);
    await settle(6000);
    await finishClip(h);
    walk.end();
    await settle(3000);
    expect(await today(log)).toMatchObject({ steps: 0, walks: 1 });
    expect((await today(log))?.activeSeconds).toBeGreaterThanOrEqual(5);
    walk.dispose();
  });

  it('leaves the desk demo out', async () => {
    const log = new ActivityLog(new InMemoryActivityStore());
    const h = withLog(createHarness(), log);
    const { walk } = await startWalk(h, { access: DENIED, session: { isDemo: true } });
    await settle(6000);
    await finishClip(h);
    walk.end();
    await settle(3000);
    expect(await log.read()).toEqual({});
    walk.dispose();
  });

  it('does not count a resumed walk twice', async () => {
    const log = new ActivityLog(new InMemoryActivityStore());
    const first = withLog(createHarness(), log);
    const before = await startWalk(first, { access: GRANTED });
    await walkFor(first, 6);
    await finishClip(first);
    before.walk.pause();
    await settle();
    before.walk.dispose();

    const again = withLog(createHarness(DEMO_PACK, first.store), log);
    const { walk, onEnded } = await startWalk(again, { access: GRANTED, resumeFromSaved: true });
    await walkFor(again, 4);
    walk.end();
    await settle(3000);
    const info = onEnded.mock.calls[0]?.[0];
    const day = await today(log);
    expect(info?.steps).toBeGreaterThan(3);
    expect(day?.steps).toBe(info?.steps);
    expect(day?.activeSeconds).toBeLessThanOrEqual(info?.activeSeconds ?? 0);
    expect(day?.walks).toBe(1);
    walk.dispose();
  });
});
