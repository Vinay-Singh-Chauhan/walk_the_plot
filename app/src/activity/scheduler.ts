import { addDays, isoWeekday, localDate, type LocalDate } from './dates.ts';
import type { DayBook } from './ledger.ts';
import { weekTotals } from './records.ts';
import { isQuietHour, type ActivitySettings } from './settings.ts';
import { currentStreak, isWalkDay } from './streak.ts';

export const STREAK_NUDGE_HOUR = 19;
export const WEEKLY_NUDGE_HOUR = 18;
export const NEW_CASE_NUDGE_HOUR = 8;
const SUNDAY = 7;

export type NudgeKind = 'streak' | 'newCase' | 'weekly';

/** The most urgent nudge wins when two fall on the same day. */
const PRIORITY: Readonly<Record<NudgeKind, number>> = { streak: 0, newCase: 1, weekly: 2 };

export interface PlannedNudge {
  readonly kind: NudgeKind;
  /** Epoch milliseconds. */
  readonly at: number;
  readonly date: LocalDate;
  readonly params: Readonly<Record<string, number>>;
}

export interface WeeklyReminder {
  readonly reminderId: string;
  /** 1 (Monday) to 7 (Sunday). */
  readonly weekday: number;
  readonly hour: number;
  readonly minute: number;
}

export interface NudgeInput {
  readonly book: DayBook;
  readonly settings: ActivitySettings;
  readonly now: number;
  readonly stride: number;
  /** True when a case is open and has not been started. */
  readonly newCaseWaiting: boolean;
}

/** A local wall-clock moment, so a clock change never moves the nudge. */
function at(date: LocalDate, hour: number): number {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, hour, 0, 0, 0).getTime();
}

function lastSolveDay(book: DayBook): LocalDate | null {
  const days = Object.values(book).filter((day) => day.casesSolved > 0);
  return days.reduce<LocalDate | null>((last, day) => (last === null || day.date > last ? day.date : last), null);
}

/**
 * The nudges for the coming week: a streak at risk, a new case waiting, the
 * Sunday summary. Pure, so planning again gives the same answer, and at most
 * one a day, never in quiet hours.
 */
export function planNudges({ book, settings, now, stride, newCaseWaiting }: NudgeInput): PlannedNudge[] {
  const today = localDate(now);
  const { nudges, quietHours } = settings;
  const wanted: PlannedNudge[] = [];

  if (nudges.streak) {
    const walkedToday = isWalkDay(book[today]);
    const streak = currentStreak(book, today);
    const date = walkedToday ? addDays(today, 1) : today;
    if (streak >= 2) wanted.push({ kind: 'streak', at: at(date, STREAK_NUDGE_HOUR), date, params: { count: streak } });
  }

  if (nudges.newCase && newCaseWaiting) {
    const solved = lastSolveDay(book);
    if (solved !== null) {
      const date = addDays(solved, 1);
      wanted.push({ kind: 'newCase', at: at(date, NEW_CASE_NUDGE_HOUR), date, params: {} });
    }
  }

  if (nudges.weekly) {
    const date = addDays(today, (SUNDAY - isoWeekday(today) + 7) % 7);
    const week = weekTotals(book, today, stride);
    // The Sunday that closes this week, while its numbers are still the ones shown.
    if (week.walkDays > 0) {
      wanted.push({
        kind: 'weekly',
        at: at(date, WEEKLY_NUDGE_HOUR),
        date,
        params: { km: week.distanceM / 1000, minutes: Math.round(week.activeSeconds / 60), days: week.walkDays },
      });
    }
  }

  const byDay = new Map<LocalDate, PlannedNudge>();
  for (const nudge of wanted) {
    if (nudge.at <= now) continue;
    if (isQuietHour(new Date(nudge.at).getHours(), quietHours)) continue;
    const kept = byDay.get(nudge.date);
    if (!kept || PRIORITY[nudge.kind] < PRIORITY[kept.kind]) byDay.set(nudge.date, nudge);
  }
  return [...byDay.values()].sort((a, b) => a.at - b.at);
}

/** One weekly repeat per enabled reminder and weekday. Quiet hours never silence a reminder the walker set. */
export function planReminders(settings: ActivitySettings): WeeklyReminder[] {
  return settings.reminders
    .filter((reminder) => reminder.enabled)
    .flatMap((reminder) =>
      [...new Set(reminder.weekdays)]
        .sort((a, b) => a - b)
        .map((weekday) => ({ reminderId: reminder.id, weekday, hour: reminder.hour, minute: reminder.minute })),
    );
}
