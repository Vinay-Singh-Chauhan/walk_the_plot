import { validHeightCm } from './distance.ts';

export const ACTIVITY_SETTINGS_KEY = 'wtp.activity.settings';

/** A weekly reminder. Weekdays are 1 (Monday) to 7 (Sunday). */
export interface Reminder {
  readonly id: string;
  readonly weekdays: readonly number[];
  readonly hour: number;
  readonly minute: number;
  readonly enabled: boolean;
}

export interface NudgeSettings {
  readonly streak: boolean;
  readonly weekly: boolean;
  readonly newCase: boolean;
  readonly milestones: boolean;
}

/** Hours on a 24-hour clock; quiet from `start` until `end`, across midnight when start > end. */
export interface QuietHours {
  readonly start: number;
  readonly end: number;
}

export interface ActivitySettings {
  readonly heightCm: number | null;
  readonly reminders: readonly Reminder[];
  readonly nudges: NudgeSettings;
  readonly quietHours: QuietHours;
}

export const MAX_REMINDERS = 5;

export const DEFAULT_SETTINGS: ActivitySettings = {
  heightCm: null,
  reminders: [],
  nudges: { streak: true, weekly: true, newCase: true, milestones: true },
  quietHours: { start: 21, end: 7 },
};

function wholeIn(value: unknown, min: number, max: number): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : null;
}

function readReminder(value: unknown): Reminder | null {
  if (typeof value !== 'object' || value === null) return null;
  const row = value as Record<string, unknown>;
  const hour = wholeIn(row.hour, 0, 23);
  const minute = wholeIn(row.minute, 0, 59);
  if (typeof row.id !== 'string' || row.id === '' || hour === null || minute === null) return null;
  const weekdays = Array.isArray(row.weekdays)
    ? [...new Set(row.weekdays.filter((day): day is number => wholeIn(day, 1, 7) !== null))].sort()
    : [];
  if (weekdays.length === 0) return null;
  return { id: row.id, weekdays, hour, minute, enabled: row.enabled !== false };
}

/** Settings as stored, with anything missing or edited by hand replaced by the default. */
export function parseSettings(raw: unknown): ActivitySettings {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_SETTINGS;
  const row = raw as Record<string, unknown>;
  const nudges = (typeof row.nudges === 'object' && row.nudges !== null ? row.nudges : {}) as Record<string, unknown>;
  const quiet = (typeof row.quietHours === 'object' && row.quietHours !== null ? row.quietHours : {}) as Record<
    string,
    unknown
  >;
  const reminders = Array.isArray(row.reminders)
    ? row.reminders.map(readReminder).filter((item): item is Reminder => item !== null)
    : [];
  const flag = (key: keyof NudgeSettings): boolean =>
    typeof nudges[key] === 'boolean' ? (nudges[key] as boolean) : DEFAULT_SETTINGS.nudges[key];
  return {
    heightCm: validHeightCm(row.heightCm),
    reminders: reminders
      .filter((item, index) => reminders.findIndex((r) => r.id === item.id) === index)
      .slice(0, MAX_REMINDERS),
    nudges: {
      streak: flag('streak'),
      weekly: flag('weekly'),
      newCase: flag('newCase'),
      milestones: flag('milestones'),
    },
    quietHours: {
      start: wholeIn(quiet.start, 0, 23) ?? DEFAULT_SETTINGS.quietHours.start,
      end: wholeIn(quiet.end, 0, 23) ?? DEFAULT_SETTINGS.quietHours.end,
    },
  };
}

export function readSettings(storage: Pick<Storage, 'getItem'> | null): ActivitySettings {
  try {
    return parseSettings(JSON.parse(storage?.getItem(ACTIVITY_SETTINGS_KEY) ?? 'null'));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Returns the cleaned settings even when the browser refuses to store them. */
export function writeSettings(storage: Pick<Storage, 'setItem'> | null, settings: ActivitySettings): ActivitySettings {
  const clean = parseSettings(settings);
  try {
    storage?.setItem(ACTIVITY_SETTINGS_KEY, JSON.stringify(clean));
  } catch {
    // Kept for this session only.
  }
  return clean;
}

/** True when an hour falls inside quiet hours. Equal start and end means never quiet. */
export function isQuietHour(hour: number, quiet: QuietHours): boolean {
  if (quiet.start === quiet.end) return false;
  return quiet.start < quiet.end ? hour >= quiet.start && hour < quiet.end : hour >= quiet.start || hour < quiet.end;
}
