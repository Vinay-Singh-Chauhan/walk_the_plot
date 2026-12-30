import { addDays, weekStart, type LocalDate } from './dates.ts';
import { distanceM } from './distance.ts';
import { sortedDays, type DayBook, type DayRecord } from './ledger.ts';
import { bestStreak, currentStreak, isWalkDay } from './streak.ts';

export interface Totals {
  readonly steps: number;
  readonly distanceM: number;
  readonly activeSeconds: number;
  readonly walks: number;
  readonly casesSolved: number;
  readonly walkDays: number;
}

export interface PersonalBests {
  /** The day with the most steps, or null before the first walk. */
  readonly bestDay: { readonly date: LocalDate; readonly steps: number; readonly distanceM: number } | null;
  /** Active seconds of the longest single walk. */
  readonly longestWalkSeconds: number;
  readonly bestStreak: number;
}

export interface ActivitySummary {
  readonly today: DayRecord | null;
  readonly todayDistanceM: number;
  readonly currentStreak: number;
  readonly totals: Totals;
  readonly week: Totals;
  readonly bests: PersonalBests;
}

function sum(days: readonly DayRecord[], stride: number): Totals {
  let steps = 0;
  let activeSeconds = 0;
  let walks = 0;
  let casesSolved = 0;
  let walkDays = 0;
  for (const day of days) {
    steps += day.steps;
    activeSeconds += day.activeSeconds;
    walks += day.walks;
    casesSolved += day.casesSolved;
    if (isWalkDay(day)) walkDays += 1;
  }
  return { steps, distanceM: distanceM(steps, stride), activeSeconds, walks, casesSolved, walkDays };
}

export function totals(book: DayBook, stride: number): Totals {
  return sum(Object.values(book), stride);
}

/** Monday to Sunday of the week holding `today`. */
export function weekTotals(book: DayBook, today: LocalDate, stride: number): Totals {
  const start = weekStart(today);
  const days: DayRecord[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const day = book[addDays(start, offset)];
    if (day) days.push(day);
  }
  return sum(days, stride);
}

export function personalBests(book: DayBook, stride: number): PersonalBests {
  let bestDay: PersonalBests['bestDay'] = null;
  let longestWalkSeconds = 0;
  for (const day of sortedDays(book)) {
    if (day.steps > 0 && (bestDay === null || day.steps > bestDay.steps)) {
      bestDay = { date: day.date, steps: day.steps, distanceM: distanceM(day.steps, stride) };
    }
    longestWalkSeconds = Math.max(longestWalkSeconds, day.longestWalkSeconds);
  }
  return { bestDay, longestWalkSeconds, bestStreak: bestStreak(book) };
}

/** Everything the profile shows, from one pass over the book. */
export function summarize(book: DayBook, today: LocalDate, stride: number): ActivitySummary {
  const day = book[today] ?? null;
  return {
    today: day,
    todayDistanceM: distanceM(day?.steps ?? 0, stride),
    currentStreak: currentStreak(book, today),
    totals: totals(book, stride),
    week: weekTotals(book, today, stride),
    bests: personalBests(book, stride),
  };
}
