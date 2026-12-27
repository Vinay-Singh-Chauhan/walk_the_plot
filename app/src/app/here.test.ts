import { Capacitor } from '@capacitor/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCATION_ALLOWED_KEY, findHere, findHereQuietly } from './here.ts';

const pune = { coords: { latitude: 18.52, longitude: 73.86 } } as GeolocationPosition;
const geolocation = (answer: 'found' | 'denied' | 'timeout') =>
  ({
    getCurrentPosition: vi.fn((found: PositionCallback, failed: PositionErrorCallback) => {
      if (answer === 'found') found(pune);
      else failed({ code: answer === 'denied' ? 1 : 3, PERMISSION_DENIED: 1 } as GeolocationPositionError);
    }),
  }) as unknown as Geolocation & { getCurrentPosition: ReturnType<typeof vi.fn> };

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('findHere', () => {
  it('returns the position and remembers only that location was allowed', async () => {
    await expect(findHere(localStorage, geolocation('found'))).resolves.toEqual({ lat: 18.52, lng: 73.86 });
    expect(localStorage.getItem(LOCATION_ALLOWED_KEY)).toBe('yes');
    expect(JSON.stringify({ ...localStorage })).not.toContain('18.52');
  });

  it('forgets the permission when refused, but not when it only took too long', async () => {
    localStorage.setItem(LOCATION_ALLOWED_KEY, 'yes');
    await expect(findHere(localStorage, geolocation('timeout'))).resolves.toBeNull();
    expect(localStorage.getItem(LOCATION_ALLOWED_KEY)).toBe('yes');
    await expect(findHere(localStorage, geolocation('denied'))).resolves.toBeNull();
    expect(localStorage.getItem(LOCATION_ALLOWED_KEY)).toBeNull();
  });
});

describe('findHereQuietly', () => {
  const stub = (state: string) => {
    const geo = geolocation('found');
    vi.stubGlobal('navigator', { geolocation: geo, permissions: { query: () => Promise.resolve({ state }) } });
    return geo.getCurrentPosition;
  };

  it('never opens a prompt in a browser', async () => {
    const ask = stub('prompt');
    await expect(findHereQuietly(localStorage)).resolves.toBeNull();
    expect(ask).not.toHaveBeenCalled();
    stub('granted');
    await expect(findHereQuietly(localStorage)).resolves.toEqual({ lat: 18.52, lng: 73.86 });
  });

  it('goes by the earlier answer in the Android app', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    const ask = stub('prompt');
    await expect(findHereQuietly(localStorage)).resolves.toBeNull();
    expect(ask).not.toHaveBeenCalled();
    localStorage.setItem(LOCATION_ALLOWED_KEY, 'yes');
    await expect(findHereQuietly(localStorage)).resolves.toEqual({ lat: 18.52, lng: 73.86 });
  });
});
