import { Capacitor } from '@capacitor/core';
import { AndroidNotifier } from './androidNotifier.ts';
import { FakeNotifier } from './fakeNotifier.ts';
import type { Notifier } from './types.ts';

export { AndroidNotifier, pluginWeekday } from './androidNotifier.ts';
export { FakeNotifier } from './fakeNotifier.ts';
export { CHANNEL_ID_RANGE, channelOf } from './types.ts';
export type {
  NotificationChannel,
  NotificationTarget,
  Notifier,
  NotifyPermission,
  PlannedNotification,
  ReplaceResult,
} from './types.ts';

let shared: Notifier | null = null;

/** The Android app schedules notifications; a browser has nowhere to keep them. */
export function sharedNotifier(): Notifier {
  shared ??=
    Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('LocalNotifications')
      ? new AndroidNotifier()
      : new FakeNotifier(false, 'denied');
  return shared;
}
