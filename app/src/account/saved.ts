import { isLocalDate } from '../activity/index.ts';
import type { WalkDay } from '../api/client.ts';
import type { AccountDays } from './merge.ts';

export const ACCOUNT_STORAGE_KEY = 'wtp.account';

/** Everything this device remembers about the account. Signing out removes all of it. */
export interface SavedAccount {
  readonly token: string;
  /** Shown on this device only; our server never gets it. */
  readonly email: string | null;
  /** The device ID that `sent` belongs to. */
  readonly deviceId: string | null;
  readonly sent: AccountDays;
  readonly others: AccountDays;
  /** A height typed here that the account doesn't have yet. */
  readonly heightPending: boolean;
}

function readDays(value: unknown): AccountDays {
  if (typeof value !== 'object' || value === null) return {};
  const days: Record<string, WalkDay> = {};
  for (const [date, row] of Object.entries(value as Record<string, unknown>)) {
    if (!isLocalDate(date) || typeof row !== 'object' || row === null) continue;
    const day = row as Record<string, unknown>;
    const count = (key: string): number => {
      const n = day[key];
      return typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : 0;
    };
    days[date] = {
      date,
      steps: count('steps'),
      activeSeconds: count('activeSeconds'),
      walks: count('walks'),
      casesSolved: count('casesSolved'),
      longestWalkSeconds: count('longestWalkSeconds'),
    };
  }
  return days;
}

export function readAccount(storage: Pick<Storage, 'getItem'> | null): SavedAccount | null {
  try {
    const row = JSON.parse(storage?.getItem(ACCOUNT_STORAGE_KEY) ?? 'null') as Record<string, unknown> | null;
    if (!row || typeof row.token !== 'string' || row.token === '') return null;
    return {
      token: row.token,
      email: typeof row.email === 'string' ? row.email : null,
      deviceId: typeof row.deviceId === 'string' ? row.deviceId : null,
      sent: readDays(row.sent),
      others: readDays(row.others),
      heightPending: row.heightPending === true,
    };
  } catch {
    return null;
  }
}

export function writeAccount(
  storage: Pick<Storage, 'setItem' | 'removeItem'> | null,
  account: SavedAccount | null,
): void {
  try {
    if (account) storage?.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(account));
    else storage?.removeItem(ACCOUNT_STORAGE_KEY);
  } catch {
    // Signed in until the page closes.
  }
}

/** The email inside Google's ID token, only to show who is signed in. The server does the real check. */
export function emailOf(idToken: string): string | null {
  try {
    const part = (idToken.split('.')[1] ?? '').replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(part), (c) => c.charCodeAt(0));
    const { email } = JSON.parse(new TextDecoder().decode(bytes)) as { email?: unknown };
    return typeof email === 'string' && email !== '' ? email : null;
  } catch {
    return null;
  }
}
