import type { MotionAccessResult, MotionSampleHandler, MotionSource } from './types.ts';

export interface AccelerationReadingLike {
  readonly x?: number | null;
  readonly y?: number | null;
  readonly z?: number | null;
}

export interface DeviceMotionEventLike {
  readonly accelerationIncludingGravity?: AccelerationReadingLike | null;
}

export interface DeviceMotionEventConstructorLike {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export interface MotionEventTarget {
  addEventListener(type: string, listener: (event: unknown) => void): void;
  removeEventListener(type: string, listener: (event: unknown) => void): void;
}

export interface WebMotionSourceOptions {
  readonly target?: MotionEventTarget | null;
  readonly deviceMotionEvent?: DeviceMotionEventConstructorLike | null;
  readonly now?: () => number;
}

function defaultTarget(): MotionEventTarget | null {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return null;
  }
  return window;
}

function defaultDeviceMotionEvent(): DeviceMotionEventConstructorLike | null {
  if (typeof DeviceMotionEvent === 'undefined') {
    return null;
  }
  return DeviceMotionEvent as unknown as DeviceMotionEventConstructorLike;
}

function defaultNow(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

/**
 * Browser/WebView MotionSource adapter backed by DeviceMotionEvent
 * (accelerationIncludingGravity).
 *
 * - On iOS 13+ Safari/WKWebView, requestAccess() must be invoked from a user tap
 *   so DeviceMotionEvent.requestPermission() succeeds.
 * - Capacitor Android/iOS webviews expose DeviceMotionEvent when supported;
 *   real-device verification on the Android APK is required at Gate 1.
 * - Uses a monotonic clock (`performance.now()`) by default so sample timestamps
 *   share the same clock domain as caller stop-detection timers.
 */
export class WebMotionSource implements MotionSource {
  private readonly target: MotionEventTarget | null;
  private readonly deviceMotionEvent: DeviceMotionEventConstructorLike | null;
  private readonly now: () => number;
  private activeListener: ((event: unknown) => void) | null = null;

  constructor(options?: WebMotionSourceOptions) {
    this.target = options && 'target' in options ? (options.target ?? null) : defaultTarget();
    this.deviceMotionEvent =
      options && 'deviceMotionEvent' in options
        ? (options.deviceMotionEvent ?? null)
        : defaultDeviceMotionEvent();
    this.now = options?.now ?? defaultNow;
  }

  async requestAccess(): Promise<MotionAccessResult> {
    if (!this.target || !this.deviceMotionEvent) {
      return 'denied';
    }

    if (typeof this.deviceMotionEvent.requestPermission === 'function') {
      try {
        const result = await this.deviceMotionEvent.requestPermission();
        return result === 'granted' ? 'granted' : 'denied';
      } catch {
        return 'denied';
      }
    }

    return 'granted';
  }

  start(onSample: MotionSampleHandler): () => void {
    if (!this.target || !this.deviceMotionEvent) {
      return () => {};
    }

    this.detachActiveListener();

    const listener = (rawEvent: unknown) => {
      const event = rawEvent as DeviceMotionEventLike | null | undefined;
      const acc = event?.accelerationIncludingGravity;
      if (!acc) {
        return;
      }

      const { x, y, z } = acc;
      if (
        typeof x !== 'number' ||
        typeof y !== 'number' ||
        typeof z !== 'number' ||
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(z)
      ) {
        return;
      }

      onSample(this.now(), x, y, z);
    };

    this.activeListener = listener;
    this.target.addEventListener('devicemotion', listener);

    return () => {
      if (this.activeListener === listener && this.target) {
        this.target.removeEventListener('devicemotion', listener);
        this.activeListener = null;
      }
    };
  }

  private detachActiveListener(): void {
    if (this.activeListener && this.target) {
      this.target.removeEventListener('devicemotion', this.activeListener);
      this.activeListener = null;
    }
  }
}
