export interface WakeLockSentinelLike {
  readonly released: boolean;
  release(): Promise<void>;
  addEventListener(type: 'release', listener: () => void): void;
  removeEventListener(type: 'release', listener: () => void): void;
}

export interface WakeLockNavigatorLike {
  readonly wakeLock?: {
    request(type: 'screen'): Promise<WakeLockSentinelLike>;
  };
}

export interface WakeLockDocumentLike {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

export interface WakeLockManagerOptions {
  readonly navigator?: WakeLockNavigatorLike;
  readonly document?: WakeLockDocumentLike;
  readonly onError?: (error: unknown) => void;
}

/**
 * Manages the Screen Wake Lock API with safe no-op fallback when unsupported
 * and automatic re-acquisition when returning to visibility while active.
 */
export class WakeLockManager {
  private readonly nav: WakeLockNavigatorLike | undefined;
  private readonly doc: WakeLockDocumentLike | undefined;
  private readonly onError?: (error: unknown) => void;
  private sentinel: WakeLockSentinelLike | null = null;
  private desired = false;
  private listening = false;

  private readonly handleVisibilityChange = (): void => {
    if (!this.desired || !this.doc) return;
    if (this.doc.visibilityState === 'visible' && (!this.sentinel || this.sentinel.released)) {
      void this.requestSentinel();
    }
  };

  private readonly handleSentinelRelease = (): void => {
    this.sentinel = null;
  };

  constructor(options: WakeLockManagerOptions = {}) {
    this.nav =
      options.navigator ?? (typeof navigator !== 'undefined' ? (navigator as WakeLockNavigatorLike) : undefined);
    this.doc = options.document ?? (typeof document !== 'undefined' ? (document as WakeLockDocumentLike) : undefined);
    this.onError = options.onError;
  }

  isSupported(): boolean {
    return typeof this.nav?.wakeLock?.request === 'function';
  }

  isActive(): boolean {
    return this.sentinel !== null && !this.sentinel.released;
  }

  /** Whether the walk goes on with the screen off. A browser lock can only keep the screen on. */
  worksScreenOff(): boolean {
    return false;
  }

  isDesired(): boolean {
    return this.desired;
  }

  async acquire(): Promise<boolean> {
    this.desired = true;
    this.attachVisibilityListener();
    if (!this.isSupported()) {
      return false;
    }
    if (this.isActive()) {
      return true;
    }
    return this.requestSentinel();
  }

  async release(): Promise<void> {
    this.desired = false;
    this.detachVisibilityListener();
    const current = this.sentinel;
    this.sentinel = null;
    if (!current) {
      return;
    }
    try {
      current.removeEventListener('release', this.handleSentinelRelease);
      if (!current.released) {
        await current.release();
      }
    } catch (error: unknown) {
      this.onError?.(error);
    }
  }

  async dispose(): Promise<void> {
    await this.release();
  }

  private async requestSentinel(): Promise<boolean> {
    const wakeLock = this.nav?.wakeLock;
    if (!wakeLock || typeof wakeLock.request !== 'function') {
      return false;
    }
    try {
      const sentinel = await wakeLock.request('screen');
      if (!this.desired) {
        if (!sentinel.released) {
          await sentinel.release();
        }
        return false;
      }
      sentinel.addEventListener('release', this.handleSentinelRelease);
      this.sentinel = sentinel;
      return true;
    } catch (error: unknown) {
      this.onError?.(error);
      return false;
    }
  }

  private attachVisibilityListener(): void {
    if (this.listening || !this.doc) return;
    this.doc.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.listening = true;
  }

  private detachVisibilityListener(): void {
    if (!this.listening || !this.doc) return;
    this.doc.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.listening = false;
  }
}
