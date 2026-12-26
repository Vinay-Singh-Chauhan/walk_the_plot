export interface StepDetectorConfig {
  readonly initialMean: number;
  readonly alpha: number;
  readonly minThreshold: number;
  readonly deviationFactor: number;
  readonly releaseRatio: number;
  readonly minStepIntervalMs: number;
  readonly walkingWindowMs: number;
  readonly walkingMinSteps: number;
  readonly stopThresholdMs: number;
}

export interface StepDetectorSnapshot {
  readonly steps: number;
  readonly recentSteps: number;
  readonly walking: boolean;
  readonly stopped: boolean;
  readonly lastStepAt: number | null;
}

export const DEFAULT_STEP_DETECTOR_CONFIG: StepDetectorConfig = {
  initialMean: 9.81,
  alpha: 0.02,
  minThreshold: 0.7,
  deviationFactor: 0.8,
  releaseRatio: 0.3,
  minStepIntervalMs: 300,
  walkingWindowMs: 3000,
  walkingMinSteps: 3,
  stopThresholdMs: 4000,
};

/**
 * Magnitude-based, position-independent step detector implementing the
 * algorithm specified in docs/prd/technical-solution.md.
 *
 * Pure TypeScript: no DOM, React, timers, clock calls, or Node imports.
 */
export class StepDetector {
  private readonly config: StepDetectorConfig;
  private mean: number;
  private dev = 0;
  private above = false;
  private lastStepAt: number | null = null;
  private lastTimestamp: number | null = null;
  private totalSteps = 0;
  private recentTimestamps: number[] = [];

  constructor(config?: Partial<StepDetectorConfig>) {
    this.config = {
      ...DEFAULT_STEP_DETECTOR_CONFIG,
      ...config,
    };
    this.mean = this.config.initialMean;
  }

  /**
   * Process one accelerometer sample (including gravity, m/s^2).
   * Returns true if this sample registered a new step.
   */
  push(t: number, x: number, y: number, z: number): boolean {
    if (
      !Number.isFinite(t) ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(z)
    ) {
      return false;
    }

    if (this.lastTimestamp !== null && t < this.lastTimestamp) {
      return false;
    }
    this.lastTimestamp = t;

    const magnitude = Math.hypot(x, y, z);
    const { alpha, minThreshold, deviationFactor, releaseRatio, minStepIntervalMs, walkingWindowMs } =
      this.config;

    this.mean += alpha * (magnitude - this.mean);
    const delta = magnitude - this.mean;
    this.dev += alpha * (Math.abs(delta) - this.dev);

    const high = Math.max(minThreshold, deviationFactor * this.dev);
    let stepped = false;

    const intervalOk = this.lastStepAt === null || t - this.lastStepAt > minStepIntervalMs;
    if (!this.above && delta > high && intervalOk) {
      this.above = true;
      this.lastStepAt = t;
      this.totalSteps += 1;
      this.recentTimestamps.push(t);
      stepped = true;
    }

    if (delta < high * releaseRatio) {
      this.above = false;
    }

    this.recentTimestamps = this.recentTimestamps.filter((s) => t - s <= walkingWindowMs);
    return stepped;
  }

  isWalking(t: number): boolean {
    if (!Number.isFinite(t)) {
      return false;
    }
    return this.countRecentSteps(t) >= this.config.walkingMinSteps;
  }

  isStopped(t: number): boolean {
    if (!Number.isFinite(t)) {
      return false;
    }
    if (this.lastStepAt === null) {
      return true;
    }
    return t - this.lastStepAt >= this.config.stopThresholdMs;
  }

  getStepCount(): number {
    return this.totalSteps;
  }

  snapshot(t: number): StepDetectorSnapshot {
    const recentSteps = Number.isFinite(t) ? this.countRecentSteps(t) : 0;
    return {
      steps: this.totalSteps,
      recentSteps,
      walking: recentSteps >= this.config.walkingMinSteps,
      stopped: this.isStopped(t),
      lastStepAt: this.lastStepAt,
    };
  }

  reset(): void {
    this.mean = this.config.initialMean;
    this.dev = 0;
    this.above = false;
    this.lastStepAt = null;
    this.lastTimestamp = null;
    this.totalSteps = 0;
    this.recentTimestamps = [];
  }

  private countRecentSteps(t: number): number {
    const windowMs = this.config.walkingWindowMs;
    let count = 0;
    for (const stepTime of this.recentTimestamps) {
      const age = t - stepTime;
      if (age >= 0 && age <= windowMs) {
        count += 1;
      }
    }
    return count;
  }
}
