/** Kilometres with one decimal, in the walker's language. */
export function formatKm(metres: number, bcp47: string): string {
  const km = Math.max(0, metres) / 1000;
  return new Intl.NumberFormat(bcp47, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(km);
}

/** Whole minutes, rounded down, so a walk never claims time it didn't have. */
export function wholeMinutes(seconds: number): number {
  return Math.max(0, Math.floor(seconds / 60));
}

export function formatCount(value: number, bcp47: string): string {
  return new Intl.NumberFormat(bcp47).format(Math.max(0, Math.round(value)));
}

/** A clock time such as 6:30 am, written the local way. */
export function formatTime(hour: number, minute: number, bcp47: string): string {
  return new Intl.DateTimeFormat(bcp47, { hour: 'numeric', minute: '2-digit' }).format(
    new Date(2026, 0, 5, hour, minute),
  );
}

/** Short weekday name; 1 is Monday. */
export function weekdayName(weekday: number, bcp47: string, width: 'short' | 'narrow' = 'short'): string {
  return new Intl.DateTimeFormat(bcp47, { weekday: width }).format(new Date(2026, 0, 4 + weekday));
}

/** A calendar day such as 30 Dec. */
export function formatDay(date: string, bcp47: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(bcp47, { day: 'numeric', month: 'short' }).format(new Date(y, m - 1, d));
}
