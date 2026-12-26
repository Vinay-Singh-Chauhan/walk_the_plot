import { WebRecorder } from '../platform/audio/index.ts';
import { WebMotionSource } from '../platform/motion/index.ts';
import type { PermissionKind } from '../screens/permissions/index.ts';
import type { AccessState, WalkAccess } from '../walk/controller/index.ts';

export const NO_ACCESS_ASKED: WalkAccess = { motion: 'pending', microphone: 'pending', location: 'pending' };

const GEOLOCATION_PERMISSION_DENIED = 1;

function requestLocation(geolocation: Geolocation | undefined = navigator.geolocation): Promise<AccessState> {
  if (!geolocation) return Promise.resolve('denied');
  return new Promise((resolve) => {
    // Only the permission matters here: the position itself is dropped.
    geolocation.getCurrentPosition(
      () => resolve('granted'),
      (error) => resolve(error.code === GEOLOCATION_PERMISSION_DENIED ? 'denied' : 'granted'),
      { timeout: 10_000, maximumAge: 60_000 },
    );
  });
}

/** Call straight from the tap handler: iOS opens the motion prompt only inside a user gesture. */
export async function requestAccess(kind: PermissionKind): Promise<AccessState> {
  try {
    switch (kind) {
      case 'motion':
        return await new WebMotionSource().requestAccess();
      case 'microphone':
        return await new WebRecorder().requestAccess();
      case 'location':
        return await requestLocation();
    }
  } catch {
    return 'denied';
  }
}

export function motionNeedsPrompt(): boolean {
  return (
    typeof DeviceMotionEvent !== 'undefined' &&
    typeof (DeviceMotionEvent as { requestPermission?: unknown }).requestPermission === 'function'
  );
}
