import { WakeLockManager, type WakeLockManagerOptions } from '../../story/index.ts';

const START_LIMIT_MS = 2000;

/** The Android side: `PocketWalkPlugin.java`. */
export interface PocketWalkNative {
  start(): Promise<void>;
  stop(): Promise<void>;
  askForNotifications(): Promise<void>;
  addListener(event: 'interrupted', listener: () => void): Promise<{ remove(): Promise<void> }>;
}

/**
 * Keeps a walk going with the screen off, through an Android foreground service. The screen may
 * sleep, which saves battery. If the service does not start, the screen stays on as in a browser.
 */
export class PocketWakeLock extends WakeLockManager {
  private readonly native: PocketWalkNative;
  private running = false;
  private wanted = false;

  constructor(native: PocketWalkNative, options: WakeLockManagerOptions = {}) {
    super(options);
    this.native = native;
  }

  override isActive(): boolean {
    return this.running || super.isActive();
  }

  override worksScreenOff(): boolean {
    return this.running;
  }

  override async acquire(): Promise<boolean> {
    this.wanted = true;
    if (this.running) return true;
    const started = await this.startService();
    if (!this.wanted) {
      // Also when it seemed too late: the service may still have come up.
      await this.stopService();
      return false;
    }
    if (!started) {
      await this.stopService();
      return super.acquire();
    }
    this.running = true;
    return true;
  }

  override async release(): Promise<void> {
    this.wanted = false;
    if (this.running) {
      this.running = false;
      await this.stopService();
    }
    await super.release();
  }

  private startService(): Promise<boolean> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), START_LIMIT_MS);
      const settle = (started: boolean) => () => {
        clearTimeout(timer);
        resolve(started);
      };
      this.native.start().then(settle(true), settle(false));
    });
  }

  private async stopService(): Promise<void> {
    await this.native.stop().catch(() => undefined);
  }
}
