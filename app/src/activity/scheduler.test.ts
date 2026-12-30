import { describe, expect, it } from 'vitest';
import type { LocalDate } from './dates.ts';
import { emptyDay, type DayBook, type DayRecord } from './ledger.ts';
import { planNudges, planReminders } from './scheduler.ts';
import { DEFAULT_SETTINGS, type ActivitySettings } from './settings.ts';

// Wednesday 2026-12-30 in the device's own zone.
const local = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const walked = (date: LocalDate, extra: Partial<DayRecord> = {}): DayRecord => ({
  ...emptyDay(date),
  steps: 1200,
  activeSeconds: 900,
  walks: 1,
  ...extra,
});
const book = (...days: DayRecord[]): DayBook => Object.fromEntries(days.map((day) => [day.date, day]));
const plan = (days: DayBook, now: number, settings: ActivitySettings = DEFAULT_SETTINGS, newCaseWaiting = false) =>
  planNudges({ book: days, settings, now, stride: 0.7, newCaseWaiting });

describe('nudge planner', () => {
  it('warns at 19:00 when a streak of two or more has not been walked today', () => {
    const days = book(walked('2026-12-28'), walked('2026-12-29'));
    const [nudge] = plan(days, local(30, 9));
    expect(nudge).toMatchObject({ kind: 'streak', date: '2026-12-30', params: { count: 2 } });
    expect(nudge?.at).toBe(local(30, 19));
  });

  it('moves the streak warning to tomorrow once today is walked, and skips a one-day streak', () => {
    const days = book(walked('2026-12-29'), walked('2026-12-30'));
    expect(plan(days, local(30, 9))[0]).toMatchObject({ kind: 'streak', date: '2026-12-31', params: { count: 2 } });
    expect(plan(book(walked('2026-12-30')), local(30, 9)).filter((n) => n.kind === 'streak')).toEqual([]);
  });

  it('never plans a moment that has passed', () => {
    const days = book(walked('2026-12-28'), walked('2026-12-29'));
    expect(plan(days, local(30, 20)).filter((n) => n.kind === 'streak')).toEqual([]);
  });

  it('sends the Sunday summary for the week so far, and none for an empty week', () => {
    const days = book(walked('2026-12-28', { activeSeconds: 1800, steps: 2000 }));
    const weekly = plan(days, local(30, 9)).find((n) => n.kind === 'weekly');
    expect(weekly).toMatchObject({ date: '2027-01-03', params: { km: 1.4, minutes: 30, days: 1 } });
    expect(weekly?.at).toBe(new Date(2027, 0, 3, 18).getTime());
    expect(plan({}, local(30, 9))).toEqual([]);
  });

  it('nudges the morning after a solve only while the next case waits', () => {
    const days = book(walked('2026-12-30', { casesSolved: 1 }));
    const off = { ...DEFAULT_SETTINGS, nudges: { ...DEFAULT_SETTINGS.nudges, weekly: false } };
    expect(plan(days, local(30, 21), off, true)).toEqual([
      { kind: 'newCase', at: local(31, 8), date: '2026-12-31', params: {} },
    ]);
    expect(plan(days, local(30, 21), off, false)).toEqual([]);
  });

  it('keeps one nudge a day, the most urgent', () => {
    // Sunday 3 Jan: the streak warning and the weekly summary both want the evening.
    const days = book(walked('2027-01-01'), walked('2027-01-02'));
    const sunday = new Date(2027, 0, 3, 9).getTime();
    const nudges = plan(days, sunday);
    expect(nudges.map((n) => n.kind)).toEqual(['streak']);
  });

  it('respects each toggle and quiet hours', () => {
    const days = book(walked('2026-12-28'), walked('2026-12-29'));
    const none = { ...DEFAULT_SETTINGS, nudges: { streak: false, weekly: false, newCase: false, milestones: false } };
    expect(plan(days, local(30, 9), none, true)).toEqual([]);
    const earlyNights = { ...DEFAULT_SETTINGS, quietHours: { start: 18, end: 7 } };
    expect(plan(days, local(30, 9), earlyNights)).toEqual([]);
  });

  it('gives the same plan when asked again', () => {
    const days = book(walked('2026-12-28'), walked('2026-12-29', { casesSolved: 1 }));
    expect(plan(days, local(30, 6), DEFAULT_SETTINGS, true)).toEqual(plan(days, local(30, 6), DEFAULT_SETTINGS, true));
  });
});

describe('reminder planner', () => {
  it('repeats each enabled reminder on its days, once per day', () => {
    const settings: ActivitySettings = {
      ...DEFAULT_SETTINGS,
      reminders: [
        { id: 'a', weekdays: [5, 1, 1], hour: 7, minute: 30, enabled: true },
        { id: 'b', weekdays: [6], hour: 22, minute: 0, enabled: false },
      ],
    };
    expect(planReminders(settings)).toEqual([
      { reminderId: 'a', weekday: 1, hour: 7, minute: 30 },
      { reminderId: 'a', weekday: 5, hour: 7, minute: 30 },
    ]);
  });
});
