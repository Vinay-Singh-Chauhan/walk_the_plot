import type { LocalDate } from './dates.ts';
import type { DayBook } from './ledger.ts';
import { totals } from './records.ts';
import { currentStreak } from './streak.ts';

export const DISTANCE_MILESTONES_KM = [1, 5, 10, 25, 50, 100, 250, 500, 1000] as const;
export const STREAK_MILESTONES_DAYS = [3, 7, 14, 30, 60, 100, 365] as const;

export type Milestone =
  { readonly kind: 'distance'; readonly km: number } | { readonly kind: 'streak'; readonly days: number };

export function milestoneId(milestone: Milestone): string {
  return milestone.kind === 'distance' ? `km-${milestone.km}` : `streak-${milestone.days}`;
}

/**
 * Milestones crossed between two versions of the book, smallest first.
 * Comparing before and after means each one is announced once, on the walk that reaches it.
 */
export function crossedMilestones(before: DayBook, after: DayBook, today: LocalDate, stride: number): Milestone[] {
  const kmBefore = totals(before, stride).distanceM / 1000;
  const kmAfter = totals(after, stride).distanceM / 1000;
  const streakBefore = currentStreak(before, today);
  const streakAfter = currentStreak(after, today);
  return [
    ...DISTANCE_MILESTONES_KM.filter((km) => kmBefore < km && kmAfter >= km).map((km): Milestone => ({
      kind: 'distance',
      km,
    })),
    ...STREAK_MILESTONES_DAYS.filter((days) => streakBefore < days && streakAfter >= days).map((days): Milestone => ({
      kind: 'streak',
      days,
    })),
  ];
}
