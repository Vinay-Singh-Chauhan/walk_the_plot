import { describe, expect, it } from 'vitest';
import {
  ActivityLog,
  DEFAULT_SETTINGS,
  InMemoryActivityStore,
  addActivity,
  addDays,
  bestStreak,
  crossedMilestones,
  currentStreak,
  daysBetween,
  distanceM,
  emptyDay,
  endWalk,
  isLocalDate,
  isQuietHour,
  localDate,
  parseSettings,
  personalBests,
  readDay,
  readSettings,
  recentDays,
  solveCase,
  splitByDay,
  streakAtRisk,
  strideM,
  summarize,
  weekStart,
  weekTotals,
  writeSettings,
  type DayBook,
  type DayRecord,
} from './index.ts';

/** Local time, so every test reads the same in any time zone. */
const at = (y: number, m: number, d: number, h = 12, min = 0): number => new Date(y, m - 1, d, h, min).getTime();

function walked(date: string, minutes: number, steps = minutes * 100): DayRecord {
  return { ...emptyDay(date), activeSeconds: minutes * 60, steps };
}

function book(...days: DayRecord[]): DayBook {
  return Object.fromEntries(days.map((day) => [day.date, day]));
}

describe('calendar days', () => {
  it('uses the device calendar and moves by whole days', () => {
    expect(localDate(at(2026, 12, 31, 23, 59))).toBe('2026-12-31');
    expect(localDate(at(2027, 1, 1, 0, 1))).toBe('2027-01-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
    expect(daysBetween('2026-12-25', '2027-01-01')).toBe(7);
  });

  it('starts weeks on Monday', () => {
    expect(weekStart('2026-12-30')).toBe('2026-12-28');
    expect(weekStart('2027-01-03')).toBe('2026-12-28');
    expect(weekStart('2026-12-28')).toBe('2026-12-28');
  });

  it('rejects dates that do not exist', () => {
    expect(isLocalDate('2026-02-29')).toBe(false);
    expect(isLocalDate('2028-02-29')).toBe(true);
    expect(isLocalDate('29-12-2026')).toBe(false);
    expect(isLocalDate(20261229)).toBe(false);
  });
});

describe('distance', () => {
  it('uses height when given, and 0.70 m otherwise', () => {
    expect(strideM()).toBe(0.7);
    expect(strideM(null)).toBe(0.7);
    expect(strideM(170)).toBe(0.71);
    expect(strideM(40)).toBe(0.7);
    expect(strideM(Number.NaN)).toBe(0.7);
  });

  it('turns steps into metres and never goes negative', () => {
    expect(distanceM(10_000)).toBe(7000);
    expect(distanceM(10_000, 0.71)).toBe(7100);
    expect(distanceM(-5)).toBe(0);
    expect(distanceM(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe('daily ledger', () => {
  it('adds walking to the day it happened on', () => {
    const one = addActivity(
      {},
      { from: at(2026, 12, 30, 7), to: at(2026, 12, 30, 7, 5), steps: 500, activeSeconds: 300 },
    );
    const two = addActivity(one, {
      from: at(2026, 12, 30, 7, 5),
      to: at(2026, 12, 30, 7, 10),
      steps: 520,
      activeSeconds: 300,
    });
    expect(two['2026-12-30']).toMatchObject({ steps: 1020, activeSeconds: 600 });
  });

  it('splits a walk across midnight in proportion to time', () => {
    const parts = splitByDay({
      from: at(2026, 12, 31, 23, 50),
      to: at(2027, 1, 1, 0, 10),
      steps: 2000,
      activeSeconds: 1200,
    });
    expect(parts).toEqual([
      { date: '2026-12-31', steps: 1000, activeSeconds: 600 },
      { date: '2027-01-01', steps: 1000, activeSeconds: 600 },
    ]);
  });

  it('never loses or invents a step when splitting', () => {
    const parts = splitByDay({
      from: at(2026, 12, 31, 23, 57),
      to: at(2027, 1, 1, 0, 4),
      steps: 701,
      activeSeconds: 419,
    });
    expect(parts.reduce((sum, part) => sum + part.steps, 0)).toBe(701);
    expect(parts.reduce((sum, part) => sum + part.activeSeconds, 0)).toBe(419);
  });

  it('ignores empty, negative or broken deltas', () => {
    expect(addActivity({}, { from: 0, to: at(2026, 12, 30), steps: 0, activeSeconds: 0 })).toEqual({});
    expect(addActivity({}, { from: 0, to: at(2026, 12, 30), steps: -10, activeSeconds: -5 })).toEqual({});
    const backwards = addActivity({}, { from: at(2026, 12, 31), to: at(2026, 12, 30), steps: 10, activeSeconds: 10 });
    expect(backwards['2026-12-30']).toMatchObject({ steps: 10, activeSeconds: 10 });
  });

  it('caps impossible step counts from a broken sensor', () => {
    const day = addActivity(
      {},
      { from: at(2026, 12, 30, 7), to: at(2026, 12, 30, 7, 1), steps: 99_999, activeSeconds: 60 },
    );
    expect(day['2026-12-30']?.steps).toBe(240);
  });

  it('counts walks, keeps the longest and counts solved cases', () => {
    let days = endWalk({}, at(2026, 12, 30, 8), 900);
    days = endWalk(days, at(2026, 12, 30, 19), 1500);
    days = solveCase(days, at(2026, 12, 30, 19));
    expect(days['2026-12-30']).toMatchObject({ walks: 2, longestWalkSeconds: 1500, casesSolved: 1 });
  });

  it('cleans stored rows and drops ones that are not days', () => {
    expect(readDay({ date: '2026-12-30', steps: 12.7, activeSeconds: -3 })).toMatchObject({
      steps: 12,
      activeSeconds: 0,
      walks: 0,
    });
    expect(readDay({ date: 'yesterday', steps: 1 })).toBeNull();
    expect(readDay(null)).toBeNull();
  });
});

describe('streaks', () => {
  const today = '2026-12-30';

  it('counts 10 active minutes as a walk day', () => {
    expect(currentStreak(book(walked(today, 9)), today)).toBe(0);
    expect(currentStreak(book(walked(today, 10)), today)).toBe(1);
  });

  it('keeps a streak alive until midnight', () => {
    const days = book(walked('2026-12-28', 12), walked('2026-12-29', 15));
    expect(currentStreak(days, today)).toBe(2);
    expect(streakAtRisk(days, today)).toBe(true);
    expect(currentStreak(days, '2026-12-31')).toBe(0);
  });

  it('breaks on a missed day and remembers the best run', () => {
    const days = book(
      walked('2026-12-20', 10),
      walked('2026-12-21', 10),
      walked('2026-12-22', 10),
      walked('2026-12-24', 10),
      walked('2026-12-29', 10),
      walked(today, 10),
    );
    expect(currentStreak(days, today)).toBe(2);
    expect(bestStreak(days)).toBe(3);
  });

  it('runs across a month and year end', () => {
    const days = book(walked('2026-12-31', 10), walked('2027-01-01', 10));
    expect(currentStreak(days, '2027-01-01')).toBe(2);
    expect(bestStreak(days)).toBe(2);
  });

  it('does not nag about a one-day streak or a day already walked', () => {
    expect(streakAtRisk(book(walked('2026-12-29', 10)), today)).toBe(false);
    expect(streakAtRisk(book(walked('2026-12-29', 10), walked('2026-12-28', 10), walked(today, 10)), today)).toBe(
      false,
    );
  });

  it('lists recent days oldest first', () => {
    const dots = recentDays(book(walked(today, 11), walked('2026-12-28', 3)), today, 3);
    expect(dots.map((dot) => [dot.date, dot.walked])).toEqual([
      ['2026-12-28', false],
      ['2026-12-29', false],
      [today, true],
    ]);
  });
});

describe('records', () => {
  it('sums totals, this week and personal bests', () => {
    const days = book(
      { ...walked('2026-12-26', 30, 4000), walks: 1, longestWalkSeconds: 1800 },
      { ...walked('2026-12-28', 20, 2500), walks: 2, casesSolved: 1, longestWalkSeconds: 900 },
      { ...walked('2026-12-30', 5, 600), walks: 1, longestWalkSeconds: 300 },
    );
    const summary = summarize(days, '2026-12-30', 0.7);
    expect(summary.totals).toMatchObject({ steps: 7100, distanceM: 4970, walks: 4, casesSolved: 1, walkDays: 2 });
    expect(summary.week).toMatchObject({ steps: 3100, walks: 3 });
    expect(summary.todayDistanceM).toBe(420);
    expect(summary.bests).toEqual({
      bestDay: { date: '2026-12-26', steps: 4000, distanceM: 2800 },
      longestWalkSeconds: 1800,
      bestStreak: 1,
    });
    expect(weekTotals(days, '2027-01-04', 0.7).steps).toBe(0);
  });

  it('has nothing to show before the first walk', () => {
    expect(personalBests({}, 0.7)).toEqual({ bestDay: null, longestWalkSeconds: 0, bestStreak: 0 });
    expect(summarize({}, '2026-12-30', 0.7).today).toBeNull();
  });
});

describe('milestones', () => {
  it('announces each distance and streak milestone once, on the walk that reaches it', () => {
    const before = book(walked('2026-12-29', 10, 1400));
    const after = book(walked('2026-12-29', 10, 1400), walked('2026-12-30', 12, 200));
    expect(crossedMilestones(before, after, '2026-12-30', 0.7)).toEqual([{ kind: 'distance', km: 1 }]);
    expect(crossedMilestones(after, after, '2026-12-30', 0.7)).toEqual([]);
  });

  it('announces a streak milestone', () => {
    const before = book(walked('2026-12-28', 10), walked('2026-12-29', 10));
    const after = book(walked('2026-12-28', 10), walked('2026-12-29', 10), walked('2026-12-30', 10));
    expect(crossedMilestones(before, after, '2026-12-30', 0.7)).toContainEqual({ kind: 'streak', days: 3 });
  });
});

describe('settings', () => {
  it('starts with nudges on, no reminders and quiet nights', () => {
    localStorage.clear();
    expect(readSettings(localStorage)).toEqual(DEFAULT_SETTINGS);
  });

  it('round-trips and cleans what it stores', () => {
    const saved = writeSettings(localStorage, {
      ...DEFAULT_SETTINGS,
      heightCm: 172.4,
      reminders: [
        { id: 'a', weekdays: [5, 1, 1, 9], hour: 6, minute: 30, enabled: true },
        { id: 'a', weekdays: [2], hour: 7, minute: 0, enabled: true },
        { id: 'b', weekdays: [], hour: 7, minute: 0, enabled: true },
        { id: 'c', weekdays: [6], hour: 25, minute: 0, enabled: true },
      ],
    });
    expect(saved.heightCm).toBe(172);
    expect(saved.reminders).toEqual([{ id: 'a', weekdays: [1, 5], hour: 6, minute: 30, enabled: true }]);
    expect(readSettings(localStorage)).toEqual(saved);
  });

  it('survives storage that is broken or edited by hand', () => {
    expect(readSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(readSettings({ getItem: () => '{oops' })).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ nudges: { weekly: false }, quietHours: { start: 'late' } })).toMatchObject({
      nudges: { streak: true, weekly: false },
      quietHours: { start: 21, end: 7 },
    });
    const full = {
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(writeSettings(full, DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
  });

  it('knows quiet hours across midnight', () => {
    const quiet = { start: 21, end: 7 };
    expect([20, 21, 23, 0, 6, 7].map((hour) => isQuietHour(hour, quiet))).toEqual([
      false,
      true,
      true,
      true,
      true,
      false,
    ]);
    expect(isQuietHour(14, { start: 13, end: 15 })).toBe(true);
    expect(isQuietHour(3, { start: 0, end: 0 })).toBe(false);
  });
});

describe('activity log', () => {
  it('applies racing changes one after another and saves them', async () => {
    const store = new InMemoryActivityStore();
    const log = new ActivityLog(
      store,
      () => null,
      () => at(2026, 12, 30, 9),
    );
    const delta = { from: at(2026, 12, 30, 8, 50), to: at(2026, 12, 30, 9), steps: 300, activeSeconds: 200 };
    await Promise.all([log.addActivity(delta), log.addActivity(delta), log.endWalk(400)]);
    const saved = await store.readAll();
    expect(saved['2026-12-30']).toMatchObject({ steps: 600, activeSeconds: 400, walks: 1, longestWalkSeconds: 400 });
    expect(await new ActivityLog(store).read()).toEqual(saved);
  });

  it('reports milestones and tells listeners', async () => {
    const log = new ActivityLog(
      new InMemoryActivityStore(),
      () => null,
      () => at(2026, 12, 30, 9),
    );
    const seen: number[] = [];
    log.subscribe((change) => seen.push(change.milestones.length));
    const change = await log.addActivity({
      from: at(2026, 12, 30, 8),
      to: at(2026, 12, 30, 9),
      steps: 1500,
      activeSeconds: 900,
    });
    expect(change.milestones).toEqual([{ kind: 'distance', km: 1 }]);
    expect(seen).toEqual([1]);
  });

  it('keeps counting in memory when storage fails', async () => {
    const broken = new InMemoryActivityStore();
    broken.putDays = () => Promise.reject(new Error('quota'));
    const log = new ActivityLog(
      broken,
      () => null,
      () => at(2026, 12, 30, 9),
    );
    await log.addActivity({ from: at(2026, 12, 30, 8), to: at(2026, 12, 30, 9), steps: 100, activeSeconds: 100 });
    const change = await log.addActivity({
      from: at(2026, 12, 30, 8),
      to: at(2026, 12, 30, 9),
      steps: 100,
      activeSeconds: 100,
    });
    expect(change.book['2026-12-30']?.steps).toBe(200);
  });

  it('clears everything on this phone', async () => {
    const store = new InMemoryActivityStore();
    const log = new ActivityLog(
      store,
      () => null,
      () => at(2026, 12, 30, 9),
    );
    await log.endWalk(60);
    await log.clear();
    expect(await store.readAll()).toEqual({});
    expect(await log.read()).toEqual({});
  });
});
