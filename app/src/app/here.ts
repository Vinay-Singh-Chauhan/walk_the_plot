import { Capacitor } from '@capacitor/core';

/** Remembers only that location was allowed, never where the walker was. */
export const LOCATION_ALLOWED_KEY = 'wtp.location';

export interface Place {
  readonly lat: number;
  readonly lng: number;
}

type FlagStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Asks for the position now, which may open the permission prompt. Null when it is refused or takes too long. */
export function findHere(
  storage: FlagStorage | null,
  geolocation: Geolocation | undefined = navigator.geolocation,
): Promise<Place | null> {
  if (!geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    geolocation.getCurrentPosition(
      ({ coords }) => {
        rememberLocationAllowed(storage, true);
        resolve({ lat: coords.latitude, lng: coords.longitude });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) rememberLocationAllowed(storage, false);
        resolve(null);
      },
      { timeout: 10_000, maximumAge: 300_000 },
    );
  });
}

export function rememberLocationAllowed(storage: FlagStorage | null, allowed: boolean): void {
  try {
    if (allowed) storage?.setItem(LOCATION_ALLOWED_KEY, 'yes');
    else storage?.removeItem(LOCATION_ALLOWED_KEY);
  } catch {
    // Without storage the map opens at its usual place, and the button still works.
  }
}

async function alreadyAllowed(storage: FlagStorage | null): Promise<boolean> {
  try {
    // The Android web view can't answer this for the app, so there we go by the earlier answer.
    if (!Capacitor.isNativePlatform()) {
      return (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted';
    }
    return storage?.getItem(LOCATION_ALLOWED_KEY) === 'yes';
  } catch {
    return false;
  }
}

/** The position if location was allowed before. Never opens a prompt by itself. */
export async function findHereQuietly(storage: FlagStorage | null): Promise<Place | null> {
  return (await alreadyAllowed(storage)) ? findHere(storage) : null;
}
