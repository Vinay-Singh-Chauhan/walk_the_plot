import { Capacitor, registerPlugin } from '@capacitor/core';
import { WakeLockManager } from '../../story/index.ts';
import { PocketWakeLock, type PocketWalkNative } from './pocketWakeLock.ts';

export { PocketWakeLock, type PocketWalkNative } from './pocketWakeLock.ts';

const PocketWalk = registerPlugin<PocketWalkNative>('PocketWalk');

export function isAndroidApp(): boolean {
  return Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('PocketWalk');
}

/** The Android app can walk with the screen off; a browser has to keep it on. */
export function createWalkWakeLock(): WakeLockManager {
  return isAndroidApp() ? new PocketWakeLock(PocketWalk) : new WakeLockManager();
}

/** Lets Android show that a walk is running. The walk goes on whatever the answer is. */
export async function askForWalkNotification(): Promise<void> {
  if (isAndroidApp()) await PocketWalk.askForNotifications().catch(() => undefined);
}

/** Calls back when a phone call starts during a walk. */
export function onPhoneCall(listener: () => void): () => void {
  if (!isAndroidApp()) return () => undefined;
  const handle = PocketWalk.addListener('interrupted', listener);
  return () => {
    void handle.then((h) => h.remove()).catch(() => undefined);
  };
}
