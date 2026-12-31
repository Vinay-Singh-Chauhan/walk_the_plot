import type { WalkDay } from '../api/client.ts';
import { addDays, emptyDay, localDate, type DayBook, type DayRecord, type LocalDate } from '../activity/index.ts';

/** What this device has told the account, or what its other devices walked. */
export type AccountDays = Readonly<Record<LocalDate, WalkDay>>;

const MAX_STEPS = 345_600;
const MAX_SECONDS = 86_400;
const MAX_COUNT = 1000;

const FIELDS = ['steps', 'activeSeconds', 'walks', 'casesSolved', 'longestWalkSeconds'] as const;

export function toWalkDay(day: DayRecord): WalkDay {
  return {
    date: day.date,
    steps: Math.min(day.steps, MAX_STEPS),
    activeSeconds: Math.min(day.activeSeconds, MAX_SECONDS),
    walks: Math.min(day.walks, MAX_COUNT),
    casesSolved: Math.min(day.casesSolved, MAX_COUNT),
    longestWalkSeconds: Math.min(day.longestWalkSeconds, MAX_SECONDS),
  };
}

/** The server never lets a count shrink, so neither does our idea of what it holds. */
export function grow(before: WalkDay | undefined, day: WalkDay): WalkDay {
  if (!before) return day;
  const grown = { ...day };
  for (const field of FIELDS) grown[field] = Math.max(before[field], day[field]);
  return grown;
}

/** Days with something the account doesn't have yet, oldest first. A date that hasn't come anywhere is left out. */
export function unsentDays(book: DayBook, sent: AccountDays, now: number): WalkDay[] {
  const tomorrowUtc = addDays(new Date(now).toISOString().slice(0, 10), 1);
  return Object.values(book)
    .map(toWalkDay)
    .filter((day) => day.date <= tomorrowUtc && FIELDS.some((field) => day[field] > (sent[day.date]?.[field] ?? 0)))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** The account's totals without this device's own part, so its own steps are never counted twice. */
export function otherDevices(merged: readonly WalkDay[], sent: AccountDays): AccountDays {
  const others: Record<LocalDate, WalkDay> = {};
  for (const day of merged) {
    const mine = sent[day.date];
    const rest: WalkDay = { ...day };
    if (mine) {
      for (const field of ['steps', 'activeSeconds', 'walks', 'casesSolved'] as const) {
        rest[field] = Math.max(0, day[field] - mine[field]);
      }
    }
    if (rest.steps + rest.activeSeconds + rest.walks + rest.casesSolved > 0) others[day.date] = rest;
  }
  return others;
}

/** This device's days with the other devices' added, for showing only. Never save or upload the result. */
export function withOthers(book: DayBook, others: AccountDays): DayBook {
  const all: Record<LocalDate, DayRecord> = { ...book };
  for (const [date, other] of Object.entries(others)) {
    const mine = book[date] ?? emptyDay(date);
    all[date] = {
      ...mine,
      steps: mine.steps + other.steps,
      activeSeconds: Math.min(mine.activeSeconds + other.activeSeconds, MAX_SECONDS),
      walks: mine.walks + other.walks,
      casesSolved: mine.casesSolved + other.casesSolved,
      longestWalkSeconds: Math.max(mine.longestWalkSeconds, other.longestWalkSeconds),
    };
  }
  return all;
}

/** Nobody walked with the app before this, so history is asked for from here. */
const FIRST_DAY: LocalDate = '2026-12-01';
const RANGE_DAYS = 366;

/** Date ranges that cover all history up to tomorrow, each short enough for one request. */
export function historyRanges(now: number): { from: LocalDate; to: LocalDate }[] {
  const end = addDays(localDate(now), 1);
  const ranges: { from: LocalDate; to: LocalDate }[] = [];
  for (let from = FIRST_DAY; from <= end; from = addDays(from, RANGE_DAYS + 1)) {
    const to = addDays(from, RANGE_DAYS);
    ranges.push({ from, to: to < end ? to : end });
  }
  return ranges;
}
