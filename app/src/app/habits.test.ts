import { afterEach, describe, expect, it } from 'vitest';
import { ActivityLog, InMemoryActivityStore, writeSettings, DEFAULT_SETTINGS } from '../activity/index.ts';
import { createTranslator } from '../i18n/index.ts';
import { FakeNotifier } from '../platform/notify/index.ts';
import { Habits } from './habits.ts';

const t = createTranslator('en-IN');
const NOW = new Date(2026, 11, 30, 9).getTime();
const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();

function setUp(notifier = new FakeNotifier(true, 'granted')) {
  const log = new ActivityLog(
    new InMemoryActivityStore(),
    () => null,
    () => NOW,
  );
  const habits = new Habits({ notifier, log, storage: localStorage, now: () => NOW });
  return { notifier, log, habits };
}

async function walkDay(log: ActivityLog, day: number) {
  await log.addActivity({ from: at(day, 7), to: at(day, 7) + 900_000, steps: 1500, activeSeconds: 900 });
  await log.endWalk(900);
}

afterEach(() => localStorage.clear());

describe('habits', () => {
  it('turns reminders into weekly notifications with a Start walk action', async () => {
    writeSettings(localStorage, {
      ...DEFAULT_SETTINGS,
      reminders: [{ id: 'r1', weekdays: [1, 3], hour: 7, minute: 15, enabled: true }],
    });
    const { notifier, habits } = setUp();
    await habits.reschedule(t);
    expect(notifier.pending.get('reminders')).toEqual([
      expect.objectContaining({
        id: 1000,
        title: 'Time for your walk',
        target: 'freeWalk',
        startAction: true,
        weekly: { weekday: 1, hour: 7, minute: 15 },
      }),
      expect.objectContaining({ id: 1001, weekly: { weekday: 3, hour: 7, minute: 15 } }),
    ]);
  });

  it('plans the streak warning in the walker’s language and replaces the last plan', async () => {
    const { notifier, log, habits } = setUp();
    await log.addActivity({ from: at(28, 7), to: at(28, 7) + 900_000, steps: 1500, activeSeconds: 900 });
    await log.addActivity({ from: at(29, 7), to: at(29, 7) + 900_000, steps: 1500, activeSeconds: 900 });
    await habits.reschedule(t);
    await habits.reschedule(t);
    const nudges = notifier.pending.get('nudges') ?? [];
    expect(nudges[0]).toMatchObject({
      id: 2000,
      title: 'Your 2-day streak ends at midnight',
      at: at(30, 19),
      target: 'freeWalk',
    });
    expect(nudges.filter((n) => n.title.includes('streak'))).toHaveLength(1);
  });

  it('schedules nothing where notifications are not allowed', async () => {
    const { notifier, log, habits } = setUp(new FakeNotifier(true, 'denied'));
    await walkDay(log, 29);
    await habits.reschedule(t);
    expect(notifier.pending.size).toBe(0);
  });

  it('plans again when a walk ends, not on every saved step', async () => {
    const { notifier, log, habits } = setUp();
    let runs = 0;
    const replace = notifier.replace.bind(notifier);
    notifier.replace = async (...args) => {
      if (args[0] === 'reminders') runs += 1;
      return replace(...args);
    };
    const stop = habits.follow(() => t);
    await log.read();
    await log.addActivity({ from: NOW - 60_000, to: NOW - 30_000, steps: 40, activeSeconds: 30 });
    await log.addActivity({ from: NOW - 30_000, to: NOW, steps: 40, activeSeconds: 30 });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(runs).toBe(0);
    await log.endWalk(60);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(runs).toBe(1);
    stop();
  });
});
