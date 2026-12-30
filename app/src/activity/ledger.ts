import { isLocalDate, localDate, nextLocalMidnight, type LocalDate } from './dates.ts';

/** What one calendar day holds. No locations, routes or recordings, ever. */
export interface DayRecord {
  readonly date: LocalDate;
  readonly steps: number;
  readonly activeSeconds: number;
  /** Walks that ended on this day. */
  readonly walks: number;
  readonly casesSolved: number;
  /** Active seconds of the longest walk that ended on this day. */
  readonly longestWalkSeconds: number;
  /** Epoch milliseconds of the last change. */
  readonly updatedAt: number;
}

/** Every recorded day, keyed by date. */
export type DayBook = Readonly<Record<LocalDate, DayRecord>>;

/** Walking time and steps since the last save, between two moments. */
export interface ActivityDelta {
  readonly from: number;
  readonly to: number;
  readonly steps: number;
  readonly activeSeconds: number;
}

/** Upper bounds that keep a broken sensor or clock from inventing a marathon. */
export const MAX_STEPS_PER_SECOND = 4;
export const MAX_DAY_SECONDS = 24 * 60 * 60;

export function emptyDay(date: LocalDate, at = 0): DayRecord {
  return { date, steps: 0, activeSeconds: 0, walks: 0, casesSolved: 0, longestWalkSeconds: 0, updatedAt: at };
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/** A stored row cleaned up, or null when it isn't a day at all. */
export function readDay(value: unknown): DayRecord | null {
  if (typeof value !== 'object' || value === null) return null;
  const row = value as Record<string, unknown>;
  if (!isLocalDate(row.date)) return null;
  return {
    date: row.date,
    steps: count(row.steps),
    activeSeconds: Math.min(count(row.activeSeconds), MAX_DAY_SECONDS),
    walks: count(row.walks),
    casesSolved: count(row.casesSolved),
    longestWalkSeconds: Math.min(count(row.longestWalkSeconds), MAX_DAY_SECONDS),
    updatedAt: count(row.updatedAt),
  };
}

function withDay(book: DayBook, date: LocalDate, at: number, change: (day: DayRecord) => DayRecord): DayBook {
  const next = change(book[date] ?? emptyDay(date));
  return { ...book, [date]: { ...next, updatedAt: at } };
}

/** The pieces of a delta that fall on each calendar day, split in proportion to time. */
export function splitByDay(delta: ActivityDelta): { date: LocalDate; steps: number; activeSeconds: number }[] {
  const steps = count(delta.steps);
  const seconds = count(delta.activeSeconds);
  if (steps === 0 && seconds === 0) return [];
  const to = Number.isFinite(delta.to) ? delta.to : Date.now();
  const from = Number.isFinite(delta.from) && delta.from < to ? delta.from : to;
  if (localDate(from) === localDate(to)) return [{ date: localDate(to), steps, activeSeconds: seconds }];

  const span = to - from;
  const parts: { date: LocalDate; steps: number; activeSeconds: number }[] = [];
  let cursor = from;
  let stepsLeft = steps;
  let secondsLeft = seconds;
  while (cursor < to) {
    const end = Math.min(nextLocalMidnight(cursor), to);
    const last = end === to;
    const share = (end - cursor) / span;
    const partSteps = last ? stepsLeft : Math.min(stepsLeft, Math.round(steps * share));
    const partSeconds = last ? secondsLeft : Math.min(secondsLeft, Math.round(seconds * share));
    stepsLeft -= partSteps;
    secondsLeft -= partSeconds;
    if (partSteps > 0 || partSeconds > 0) {
      parts.push({ date: localDate(cursor), steps: partSteps, activeSeconds: partSeconds });
    }
    cursor = end;
  }
  return parts;
}

/** Adds walking to the days it happened on. Impossible amounts are capped, not trusted. */
export function addActivity(book: DayBook, delta: ActivityDelta): DayBook {
  let next = book;
  for (const part of splitByDay(delta)) {
    next = withDay(next, part.date, delta.to, (day) => {
      const activeSeconds = Math.min(day.activeSeconds + part.activeSeconds, MAX_DAY_SECONDS);
      const stepCap = Math.max(part.activeSeconds, 1) * MAX_STEPS_PER_SECOND;
      return { ...day, activeSeconds, steps: day.steps + Math.min(part.steps, stepCap) };
    });
  }
  return next;
}

/** Counts a finished walk on the day it ended, and keeps the longest one. */
export function endWalk(book: DayBook, at: number, walkActiveSeconds: number): DayBook {
  const seconds = Math.min(count(walkActiveSeconds), MAX_DAY_SECONDS);
  return withDay(book, localDate(at), at, (day) => ({
    ...day,
    walks: day.walks + 1,
    longestWalkSeconds: Math.max(day.longestWalkSeconds, seconds),
  }));
}

/** Counts a case solved on the day it was solved. */
export function solveCase(book: DayBook, at: number): DayBook {
  return withDay(book, localDate(at), at, (day) => ({ ...day, casesSolved: day.casesSolved + 1 }));
}

/** Days in date order, oldest first. */
export function sortedDays(book: DayBook): DayRecord[] {
  return Object.values(book).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
