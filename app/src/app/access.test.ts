import { afterEach, describe, expect, it, vi } from 'vitest';
import { motionNeedsPrompt, requestAccess } from './access.ts';

const PERMISSION_DENIED = 1;
const TIMEOUT = 3;

function stubLocation(getCurrentPosition: Geolocation['getCurrentPosition']) {
  vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } });
}

afterEach(() => vi.unstubAllGlobals());

describe('requestAccess', () => {
  it('asks iOS for motion in the same call', async () => {
    const requestPermission = vi.fn().mockResolvedValue('granted');
    vi.stubGlobal('DeviceMotionEvent', { requestPermission });
    expect(motionNeedsPrompt()).toBe(true);
    const answer = requestAccess('motion');
    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(await answer).toBe('granted');
  });

  it('treats a missing microphone or location as denied', async () => {
    expect(await requestAccess('microphone')).toBe('denied');
    expect(await requestAccess('location')).toBe('denied');
  });

  it('reads the location answer without keeping the position', async () => {
    stubLocation((ok) => ok({} as GeolocationPosition));
    expect(await requestAccess('location')).toBe('granted');
    stubLocation((_, fail) => fail?.({ code: PERMISSION_DENIED } as GeolocationPositionError));
    expect(await requestAccess('location')).toBe('denied');
    stubLocation((_, fail) => fail?.({ code: TIMEOUT } as GeolocationPositionError));
    expect(await requestAccess('location')).toBe('granted');
  });
});
