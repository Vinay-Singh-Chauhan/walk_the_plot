import type {
  NotificationChannel,
  NotificationTarget,
  Notifier,
  NotifyPermission,
  PlannedNotification,
} from './types.ts';

/** In-memory notifier for tests and the web, where nothing is scheduled. */
export class FakeNotifier implements Notifier {
  readonly available: boolean;
  state: NotifyPermission;
  inexact = false;
  readonly pending = new Map<NotificationChannel, readonly PlannedNotification[]>();
  private readonly listeners = new Set<(target: NotificationTarget) => void>();

  constructor(available = true, state: NotifyPermission = 'prompt') {
    this.available = available;
    this.state = state;
  }

  async permission(): Promise<NotifyPermission> {
    return this.state;
  }

  async requestPermission(): Promise<NotifyPermission> {
    if (this.state === 'prompt') this.state = 'granted';
    return this.state;
  }

  async replace(channel: NotificationChannel, items: readonly PlannedNotification[]) {
    if (this.available && this.state === 'granted') this.pending.set(channel, [...items]);
    return { inexact: this.inexact };
  }

  onOpen(listener: (target: NotificationTarget) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  open(target: NotificationTarget): void {
    for (const listener of this.listeners) listener(target);
  }
}
