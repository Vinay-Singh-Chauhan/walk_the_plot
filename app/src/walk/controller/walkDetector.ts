import type { StepDetectorLike } from '../../story/index.ts';
import { STOP_DETECT_MS } from '../state/index.ts';
import { StepDetector } from '../steps/index.ts';

const CADENCE_STEPS = 6;

export interface WalkDetectorOptions {
  /** Steps saved before this session. */
  readonly initialSteps?: number;
}

/**
 * Step detector with the two rules the walk needs on top of it: standing still
 * counts only from the moment the story starts playing, and the Walk/Stop
 * switch, when there is one, decides alone.
 */
export class WalkDetector implements StepDetectorLike {
  private readonly steps = new StepDetector();
  private readonly initialSteps: number;
  private readSwitch: (() => boolean) | null = null;
  private countSteps = true;
  private lastSampleAt: number | null = null;
  private playingSince: number | null = null;
  private stepTimes: number[] = [];
  private walkingNow = true;

  constructor(options: WalkDetectorOptions = {}) {
    this.initialSteps = options.initialSteps ?? 0;
  }

  /** `countSteps` is false when the samples are not the walker's own steps. */
  followSwitch(readSwitch: () => boolean, countSteps: boolean): void {
    this.readSwitch = readSwitch;
    this.countSteps = countSteps;
  }

  restartStopWindow(): void {
    this.playingSince = this.lastSampleAt;
  }

  push(t: number, x: number, y: number, z: number): boolean {
    this.lastSampleAt = t;
    this.playingSince ??= t;
    const stepped = this.steps.push(t, x, y, z);
    if (stepped) this.stepTimes = [...this.stepTimes, t].slice(-CADENCE_STEPS);
    if (this.isWalking(t)) this.walkingNow = true;
    else if (this.isStopped(t)) this.walkingNow = false;
    return stepped;
  }

  isWalking(t: number): boolean {
    return this.readSwitch ? this.readSwitch() : this.steps.isWalking(t);
  }

  isStopped(t: number): boolean {
    if (this.readSwitch) return !this.readSwitch();
    return this.steps.isStopped(t) && t - (this.playingSince ?? t) >= STOP_DETECT_MS;
  }

  getStepCount(): number {
    return this.initialSteps + (this.countSteps ? this.steps.getStepCount() : 0);
  }

  get walking(): boolean {
    return this.readSwitch ? this.readSwitch() : this.walkingNow;
  }

  get cadenceSpm(): number {
    if (!this.walking || this.stepTimes.length < 2) return 0;
    const elapsed = this.stepTimes[this.stepTimes.length - 1] - this.stepTimes[0];
    return elapsed > 0 ? Math.round(((this.stepTimes.length - 1) * 60_000) / elapsed) : 0;
  }
}
