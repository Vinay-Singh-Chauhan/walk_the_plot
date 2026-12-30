import { addDays, daysBetween, type LocalDate } from './dates.ts';
import { sortedDays, type DayBook, type DayRecord } from './ledger.ts';

/** A day counts once the walker has walked 10 active minutes on it. */
export const WALK_DAY_SECONDS = 10 * 60;

export function isWalkDay(day: DayRecord | undefined): boolean {
  return day !== undefined && day.activeSeconds >= WALK_DAY_SECONDS;
}

/**
 * Walk days in a row, ending today or yesterday. Until midnight, a day not yet
 * walked doesn't break the run: the walker still has time.
 */
export function currentStreak(book: DayBook, today: LocalDate): number {
  let cursor = isWalkDay(book[today]) ? today : addDays(today, -1);
  let streak = 0;
  while (isWalkDay(book[cursor])) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** The longest run of walk days ever recorded. */
export function bestStreak(book: DayBook): number {
  let best = 0;
  let run = 0;
  let previous: LocalDate | null = null;
  for (const day of sortedDays(book)) {
    if (!isWalkDay(day)) continue;
    run = previous !== null && daysBetween(previous, day.date) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day.date;
  }
  return best;
}

/** True when there is a streak worth saving and today hasn't counted yet. */
export function streakAtRisk(book: DayBook, today: LocalDate, minimum = 2): boolean {
  return !isWalkDay(book[today]) && currentStreak(book, today) >= minimum;
}

export interface DayDot {
  readonly date: LocalDate;
  readonly walked: boolean;
  readonly activeSeconds: number;
}

/** The last `count` days up to today, oldest first, for the week strip and history. */
export function recentDays(book: DayBook, today: LocalDate, count: number): DayDot[] {
  const dots: DayDot[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = addDays(today, -offset);
    const day = book[date];
    dots.push({ date, walked: isWalkDay(day), activeSeconds: day?.activeSeconds ?? 0 });
  }
  return dots;
}
