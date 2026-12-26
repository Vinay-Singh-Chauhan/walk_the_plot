import type { MotionAccessResult, MotionSampleHandler, MotionSource } from '../platform/motion/types.ts';

export const DEFAULT_DEMO_SAMPLE_INTERVAL_MS = 50;
export const DEFAULT_DEMO_CADENCE_SPM = 110;
export const MIN_DEMO_CADENCE_SPM = 60;
export const MAX_DEMO_CADENCE_SPM = 180;
export const DEMO_GRAVITY_MS2 = 9.81;
export const DEMO_STEP_AMPLITUDE_MS2 = 2.5;

export interface IntervalScheduler {
  setInterval(callback: () => void, ms: number): ReturnType<typeof setInterval>;
  clearInterval(handle: ReturnType<typeof setInterval>): void;
}

export interface DemoMotionSourceOptions {
  readonly sampleIntervalMs?: number;
  readonly cadenceSpm?: number;
  readonly amplitudeMs2?: number;
  readonly gravityMs2?: number;
  readonly initialWalking?: boolean;
  readonly now?: () => number;
  readonly timers?: IntervalScheduler;
}

const DEFAULT_TIMERS: IntervalScheduler = {
  setInterval: (callback, ms) => globalThis.setInterval(callback, ms),
  clearInterval: (handle) => globalThis.clearInterval(handle),
};

function clampCadence(cadenceSpm: number): number {
  if (!Number.isFinite(cadenceSpm)) {
    throw new RangeError('cadenceSpm must be a finite number');
  }
  return Math.max(MIN_DEMO_CADENCE_SPM, Math.min(MAX_DEMO_CADENCE_SPM, cadenceSpm));
}

/**
 * Desk-demo MotionSource driven by a Walk/Stop switch.
 * Emits realistic periodic accelerometer waves when walking (compatible with
 * StepDetector thresholds) and flat gravity [0, 9.81, 0] when stopped.
 */
export class DemoMotionSource implements MotionSource {
  private readonly sampleIntervalMs: number;
  private readonly amplitudeMs2: number;
  private readonly gravityMs2: number;
  private readonly now: () => number;
  private readonly timers: IntervalScheduler;

  private readonly listeners = new Set<MotionSampleHandler>();
  private intervalHandle: ReturnType<typeof setInterval> | null = null;
  private walking: boolean;
  private cadenceSpm: number;
  private phase = 0;
  private lastTickAt: number | null = null;

  constructor(options: DemoMotionSourceOptions = {}) {
    this.sampleIntervalMs = options.sampleIntervalMs ?? DEFAULT_DEMO_SAMPLE_INTERVAL_MS;
    this.cadenceSpm = clampCadence(options.cadenceSpm ?? DEFAULT_DEMO_CADENCE_SPM);
    this.amplitudeMs2 = options.amplitudeMs2 ?? DEMO_STEP_AMPLITUDE_MS2;
    this.gravityMs2 = options.gravityMs2 ?? DEMO_GRAVITY_MS2;
    this.walking = options.initialWalking ?? false;
    this.now = options.now ?? (() => Date.now());
    this.timers = options.timers ?? DEFAULT_TIMERS;
  }

  async requestAccess(): Promise<MotionAccessResult> {
    return 'granted';
  }

  start(onSample: MotionSampleHandler): () => void {
    this.listeners.add(onSample);
    if (this.intervalHandle === null) {
      this.lastTickAt = this.now();
      this.emitSample(this.lastTickAt, 0);
      this.intervalHandle = this.timers.setInterval(() => {
        this.tick();
      }, this.sampleIntervalMs);
    }

    return () => {
      this.listeners.delete(onSample);
      if (this.listeners.size === 0) {
        this.stopTimer();
      }
    };
  }

  setWalking(walking: boolean): void {
    if (this.walking === walking) {
      return;
    }
    this.walking = walking;
    this.phase = 0;
    this.lastTickAt = this.now();
  }

  toggle(): boolean {
    this.setWalking(!this.walking);
    return this.walking;
  }

  isWalking(): boolean {
    return this.walking;
  }

  setCadenceSpm(cadenceSpm: number): void {
    this.cadenceSpm = clampCadence(cadenceSpm);
  }

  getCadenceSpm(): number {
    return this.cadenceSpm;
  }

  dispose(): void {
    this.listeners.clear();
    this.stopTimer();
  }

  private tick(): void {
    const t = this.now();
    const dtMs = this.lastTickAt === null ? this.sampleIntervalMs : Math.max(0, t - this.lastTickAt);
    this.lastTickAt = t;
    const clampedDtSec = Math.min(dtMs / 1000, 0.25);
    this.emitSample(t, clampedDtSec);
  }

  private emitSample(t: number, dtSec: number): void {
    let x = 0;
    let y = this.gravityMs2;
    let z = 0;

    if (this.walking) {
      const stepsPerSec = this.cadenceSpm / 60;
      this.phase += 2 * Math.PI * stepsPerSec * dtSec;
      x = 0.25 * Math.sin(this.phase * 0.5);
      y = this.gravityMs2 + this.amplitudeMs2 * Math.sin(this.phase);
      z = 0.15 * Math.cos(this.phase * 0.5);
    }

    for (const listener of this.listeners) {
      listener(t, x, y, z);
    }
  }

  private stopTimer(): void {
    if (this.intervalHandle !== null) {
      this.timers.clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
    this.lastTickAt = null;
  }
}
