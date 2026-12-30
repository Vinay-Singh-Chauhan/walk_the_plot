import { LocalNotifications, Weekday, type LocalNotificationSchema } from '@capacitor/local-notifications';
import {
  CHANNEL_ID_RANGE,
  type NotificationChannel,
  type NotificationTarget,
  type Notifier,
  type NotifyPermission,
  type PlannedNotification,
  type ReplaceResult,
} from './types.ts';

const CHANNELS: Readonly<Record<NotificationChannel, string>> = {
  reminders: 'walk-reminders',
  nudges: 'walk-nudges',
  milestones: 'walk-nudges',
};
const START_ACTION_TYPE = 'WALK_START';
const TARGETS: readonly NotificationTarget[] = ['freeWalk', 'home', 'profile'];

/** Our weekdays start on Monday (1); the plugin's start on Sunday (1). */
export function pluginWeekday(weekday: number): Weekday {
  return ((weekday % 7) + 1) as Weekday;
}

function toSchema(item: PlannedNotification): LocalNotificationSchema {
  const base: LocalNotificationSchema = {
    id: item.id,
    title: item.title,
    body: item.body,
    channelId: CHANNELS[item.channel],
    extra: { target: item.target },
    ...(item.startAction ? { actionTypeId: START_ACTION_TYPE } : {}),
  };
  if (item.weekly) {
    return {
      ...base,
      schedule: {
        on: {
          weekday: pluginWeekday(item.weekly.weekday),
          hour: item.weekly.hour,
          minute: item.weekly.minute,
          second: 0,
        },
        allowWhileIdle: true,
      },
    };
  }
  return { ...base, schedule: { at: new Date(item.at ?? Date.now()), allowWhileIdle: true } };
}

function permissionOf(state: string): NotifyPermission {
  return state === 'granted' ? 'granted' : state === 'denied' ? 'denied' : 'prompt';
}

/** Local notifications on Android, through Capacitor. */
export class AndroidNotifier implements Notifier {
  readonly available = true;
  private ready: Promise<void> | null = null;
  private startLabel = '';

  async permission(): Promise<NotifyPermission> {
    return permissionOf((await LocalNotifications.checkPermissions()).display);
  }

  async requestPermission(): Promise<NotifyPermission> {
    return permissionOf((await LocalNotifications.requestPermissions()).display);
  }

  async replace(
    channel: NotificationChannel,
    items: readonly PlannedNotification[],
    startLabel: string,
  ): Promise<ReplaceResult> {
    await this.setUp(startLabel);
    const [low, high] = CHANNEL_ID_RANGE[channel];
    const { notifications } = await LocalNotifications.getPending();
    const old = notifications.filter(({ id }) => id >= low && id <= high).map(({ id }) => ({ id }));
    if (old.length > 0) await LocalNotifications.cancel({ notifications: old });
    if (items.length === 0 || (await this.permission()) !== 'granted') return { inexact: false };
    const result = await LocalNotifications.schedule({ notifications: items.map(toSchema) });
    return { inexact: result.warning !== undefined };
  }

  onOpen(listener: (target: NotificationTarget) => void): () => void {
    const handle = LocalNotifications.addListener('localNotificationActionPerformed', ({ actionId, notification }) => {
      const wanted: unknown = (notification.extra as { target?: unknown } | undefined)?.target;
      const target = TARGETS.find((item) => item === wanted) ?? 'home';
      listener(actionId === 'start' ? 'freeWalk' : target);
    });
    return () => {
      void handle.then((h) => h.remove()).catch(() => undefined);
    };
  }

  private setUp(startLabel: string): Promise<void> {
    if (this.ready && startLabel === this.startLabel) return this.ready;
    this.startLabel = startLabel;
    this.ready = Promise.all([
      LocalNotifications.createChannel({
        id: CHANNELS.reminders,
        name: 'Walk reminders',
        importance: 4,
        vibration: true,
        visibility: 1,
      }),
      LocalNotifications.createChannel({ id: CHANNELS.nudges, name: 'Walk nudges', importance: 3, visibility: 1 }),
      LocalNotifications.registerActionTypes({
        types: [{ id: START_ACTION_TYPE, actions: [{ id: 'start', title: startLabel }] }],
      }),
    ]).then(() => undefined);
    this.ready.catch(() => {
      this.ready = null;
    });
    return this.ready;
  }
}
