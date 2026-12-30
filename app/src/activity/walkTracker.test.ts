import { describe, expect, it } from 'vitest';
import { ActivityLog, InMemoryActivityStore, WalkTracker } from './index.ts';

const at = (h: number, min = 0): number => new Date(2026, 11, 30, h, min).getTime();

function tracked(counted = { steps: 0, activeSeconds: 0, at: at(7) }) {
  const store = new InMemoryActivityStore();
  const log = new ActivityLog(
    store,
    () => null,
    () => at(8),
  );
  return { store, log, tracker: new WalkTracker(log, counted) };
}

describe('walk tracker', () => {
  it('adds only what is new since the last save', async () => {
    const { log, tracker } = tracked();
    await tracker.record({ steps: 300, activeSeconds: 200, at: at(7, 4) });
    await tracker.record({ steps: 300, activeSeconds: 200, at: at(7, 4) });
    await tracker.record({ steps: 700, activeSeconds: 500, at: at(7, 9) });
    expect((await log.read())['2026-12-30']).toMatchObject({ steps: 700, activeSeconds: 500, walks: 0 });
  });

  it('never goes backwards when a save arrives late', async () => {
    const { log, tracker } = tracked();
    await tracker.record({ steps: 700, activeSeconds: 500, at: at(7, 9) });
    await tracker.record({ steps: 300, activeSeconds: 200, at: at(7, 4) });
    expect((await log.read())['2026-12-30']).toMatchObject({ steps: 700, activeSeconds: 500 });
  });

  it('starts a resumed walk from what it already counted', async () => {
    const { log, tracker } = tracked({ steps: 1000, activeSeconds: 600, at: at(7) });
    await tracker.finish({ steps: 1200, activeSeconds: 720, at: at(7, 3) });
    expect((await log.read())['2026-12-30']).toMatchObject({
      steps: 200,
      activeSeconds: 120,
      walks: 1,
      longestWalkSeconds: 720,
    });
  });

  it('counts a walk once, however often it is finished', async () => {
    const { log, tracker } = tracked();
    await tracker.finish({ steps: 100, activeSeconds: 60, at: at(7, 1) });
    await tracker.finish({ steps: 500, activeSeconds: 300, at: at(7, 5) });
    await tracker.record({ steps: 900, activeSeconds: 600, at: at(7, 10) });
    expect((await log.read())['2026-12-30']).toMatchObject({ steps: 100, walks: 1 });
  });

  it('keeps the walk going when the log fails', async () => {
    const tracker = new WalkTracker(
      {
        addActivity: () => Promise.reject(new Error('broken')),
        endWalk: () => Promise.reject(new Error('broken')),
      },
      { steps: 0, activeSeconds: 0, at: at(7) },
    );
    await expect(tracker.record({ steps: 10, activeSeconds: 10, at: at(7, 1) })).resolves.toBeUndefined();
    await expect(tracker.finish({ steps: 20, activeSeconds: 20, at: at(7, 2) })).resolves.toBeUndefined();
  });
});
