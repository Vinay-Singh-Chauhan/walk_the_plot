import { WalkTracker, type ActivitySink } from '../../activity/index.ts';
import type { MotionSource } from '../../platform/motion/index.ts';
import type { WakeLockManager } from '../../story/index.ts';
import type { SwitchMotion } from '../controller/ports.ts';
import { WalkDetector } from '../controller/walkDetector.ts';

/** How often a free walk adds its new walking to the daily record. */
export const FREE_WALK_SAVE_MS = 30_000;
const TICK_MS = 1000;

export type FreeWalkPhase = 'ready' | 'active' | 'paused' | 'ended';

export interface FreeWalkView {
  readonly phase: FreeWalkPhase;
  readonly walking: boolean;
  /** True when the Walk/Stop switch stands in for the motion sensor. */
  readonly manualSwitch: boolean;
  readonly steps: number;
  readonly activeSeconds: number;
  readonly cadenceSpm: number;
  readonly wakeLockActive: boolean;
  readonly screenOffWorks: boolean;
}

export interface FreeWalkPorts {
  readonly createSensorMotion: () => Pick<MotionSource, 'start'>;
  readonly createSwitchMotion: () => SwitchMotion;
  readonly createWakeLock: () => WakeLockManager;
  readonly onPhoneCall?: (listener: () => void) => () => void;
  readonly activity?: ActivitySink;
  readonly now: () => number;
}

export interface FreeWalkSummary {
  readonly steps: number;
  readonly activeSeconds: number;
}

/**
 * A walk with the street and its sounds but no story: no server, no microphone, no location.
 * Only walking time counts, and the switch alone adds minutes but no steps.
 */
export class FreeWalkController {
  private readonly ports: FreeWalkPorts;
  private readonly detector = new WalkDetector();
  private readonly wakeLock: WakeLockManager;
  private readonly listeners = new Set<() => void>();
  private readonly unsubscribeCall: () => void;
  private motionSwitch: SwitchMotion | null = null;
  private stopMotion: (() => void) | null = null;
  private tracker: WalkTracker | null = null;
  private ticker: ReturnType<typeof setInterval> | null = null;
  private phase: FreeWalkPhase = 'ready';
  private activeMs = 0;
  private lastTick = 0;
  private lastSave = 0;
  private view: FreeWalkView;

  constructor(ports: FreeWalkPorts) {
    this.ports = ports;
    this.wakeLock = ports.createWakeLock();
    this.unsubscribeCall = ports.onPhoneCall?.(() => this.pause()) ?? (() => undefined);
    this.view = this.buildView();
  }

  getView = (): FreeWalkView => this.view;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Starts on the walker's tap. Without motion access the Walk/Stop switch moves the street. */
  start(motion: 'granted' | 'denied'): void {
    if (this.phase !== 'ready') return;
    const now = this.ports.now();
    if (motion === 'denied') {
      const source = this.ports.createSwitchMotion();
      source.setWalking(true);
      this.motionSwitch = source;
      // The switch alone decides walking and no step counts, so no samples are needed.
      this.detector.followSwitch(() => source.isWalking(), false);
    } else {
      this.stopMotion = this.ports.createSensorMotion().start((t, x, y, z) => {
        this.detector.push(t, x, y, z);
      });
    }
    if (this.ports.activity) {
      this.tracker = new WalkTracker(this.ports.activity, { steps: 0, activeSeconds: 0, at: now });
    }
    this.phase = 'active';
    this.lastTick = now;
    this.lastSave = now;
    this.ticker = setInterval(this.tick, TICK_MS);
    void this.wakeLock.acquire().then(this.refresh, this.refresh);
    this.refresh();
  }

  pause = (): void => {
    if (this.phase !== 'active') return;
    this.tick();
    this.phase = 'paused';
    void this.save();
    this.refresh();
  };

  resume = (): void => {
    if (this.phase !== 'paused') return;
    this.phase = 'active';
    this.lastTick = this.ports.now();
    this.refresh();
  };

  setWalking = (walking: boolean): void => {
    this.motionSwitch?.setWalking(walking);
    this.refresh();
  };

  /** Ends the walk and counts it once. Returns what it adds up to. */
  end = (): FreeWalkSummary => {
    if (this.phase === 'active') this.tick();
    if (this.phase !== 'ended') {
      this.phase = 'ended';
      this.stopEverything();
      void this.tracker?.finish(this.totals());
      this.refresh();
    }
    return { steps: this.steps(), activeSeconds: this.activeSeconds() };
  };

  dispose(): void {
    if (this.phase === 'active' || this.phase === 'paused') this.end();
    this.stopEverything();
    this.unsubscribeCall();
    this.listeners.clear();
  }

  private readonly tick = (): void => {
    const now = this.ports.now();
    if (this.phase === 'active' && this.detector.walking) this.activeMs += Math.max(0, now - this.lastTick);
    this.lastTick = now;
    if (now - this.lastSave >= FREE_WALK_SAVE_MS) void this.save();
    this.refresh();
  };

  private save(): Promise<void> {
    this.lastSave = this.ports.now();
    return this.tracker?.record(this.totals()) ?? Promise.resolve();
  }

  private totals() {
    return { steps: this.steps(), activeSeconds: this.activeSeconds(), at: this.ports.now() };
  }

  private steps(): number {
    return this.detector.getStepCount();
  }

  private activeSeconds(): number {
    return Math.floor(this.activeMs / 1000);
  }

  private stopEverything(): void {
    if (this.ticker !== null) clearInterval(this.ticker);
    this.ticker = null;
    this.stopMotion?.();
    this.stopMotion = null;
    this.motionSwitch?.dispose();
    void this.wakeLock.release();
  }

  /** The footsteps in the sound follow an ordinary walking pace while the switch says Walk. */
  private switchCadence(): number {
    return this.detector.walking ? (this.motionSwitch?.getCadenceSpm() ?? 0) : 0;
  }

  private buildView(): FreeWalkView {
    return {
      phase: this.phase,
      walking: this.phase === 'active' && this.detector.walking,
      manualSwitch: this.motionSwitch !== null,
      steps: this.steps(),
      activeSeconds: this.activeSeconds(),
      cadenceSpm: this.phase !== 'active' ? 0 : this.motionSwitch ? this.switchCadence() : this.detector.cadenceSpm,
      wakeLockActive: this.wakeLock.isActive(),
      screenOffWorks: this.wakeLock.worksScreenOff(),
    };
  }

  private readonly refresh = (): void => {
    const next = this.buildView();
    const keys = Object.keys(next) as (keyof FreeWalkView)[];
    if (keys.every((key) => Object.is(next[key], this.view[key]))) return;
    this.view = next;
    for (const listener of [...this.listeners]) listener();
  };
}
