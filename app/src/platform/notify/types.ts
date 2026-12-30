/** Where tapping a notification takes the walker. */
export type NotificationTarget = 'freeWalk' | 'home' | 'profile';

export type NotificationChannel = 'reminders' | 'nudges' | 'milestones';

/** One notification the app wants on the phone. Weekdays are 1 (Monday) to 7 (Sunday). */
export interface PlannedNotification {
  readonly id: number;
  readonly channel: NotificationChannel;
  readonly title: string;
  readonly body: string;
  readonly target: NotificationTarget;
  /** A one-off moment, in epoch milliseconds. */
  readonly at?: number;
  /** Repeats every week at this time. */
  readonly weekly?: { readonly weekday: number; readonly hour: number; readonly minute: number };
  /** Shows a "Start walk" button. */
  readonly startAction?: boolean;
}

export type NotifyPermission = 'granted' | 'denied' | 'prompt';

export interface ReplaceResult {
  /** Android refused exact alarms, so some may arrive a few minutes late. */
  readonly inexact: boolean;
}

/** Notifications scheduled on the phone itself. No server ever sends them. */
export interface Notifier {
  readonly available: boolean;
  permission(): Promise<NotifyPermission>;
  requestPermission(): Promise<NotifyPermission>;
  /** Swaps every pending notification of one channel for these. */
  replace(
    channel: NotificationChannel,
    items: readonly PlannedNotification[],
    startLabel: string,
  ): Promise<ReplaceResult>;
  onOpen(listener: (target: NotificationTarget) => void): () => void;
}

/** Ids by channel, so replacing reminders never touches nudges. */
export const CHANNEL_ID_RANGE: Readonly<Record<NotificationChannel, readonly [number, number]>> = {
  reminders: [1000, 1999],
  nudges: [2000, 2999],
  milestones: [3000, 3999],
};

export function channelOf(id: number): NotificationChannel | null {
  for (const [channel, [low, high]] of Object.entries(CHANNEL_ID_RANGE) as [
    NotificationChannel,
    readonly [number, number],
  ][]) {
    if (id >= low && id <= high) return channel;
  }
  return null;
}
