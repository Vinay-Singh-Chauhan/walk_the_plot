import { readSettings } from './settings.ts';
import { ActivityLog, createActivityStore } from './store.ts';

let shared: ActivityLog | null = null;

function browserStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** The one activity log for this page, kept in IndexedDB on this device. */
export function sharedActivityLog(): ActivityLog {
  shared ??= new ActivityLog(createActivityStore(), () => readSettings(browserStorage()).heightCm);
  return shared;
}
