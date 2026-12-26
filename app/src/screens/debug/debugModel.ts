import { StepDetector, type StepDetectorSnapshot } from '../../walk/steps/index.ts';

/**
 * Pure helpers behind the /debug page (card A1): live motion, microphone level and GPS accuracy, so a
 * tester can see on a real phone that the sensors work. Nothing here stores or sends a reading.
 */

/** Accuracy at or under this is precise enough to place a report (same rule as the server's GeoPoint). */
export const PRECISE_ACCURACY_M = 50;
/** Window for the motion sample rate. */
const RATE_WINDOW_MS = 2000;

export interface MotionReading {
  readonly sampleRateHz: number;
  readonly magnitude: number;
  readonly samples: number;
  readonly step: StepDetectorSnapshot;
}

/** Feeds the real step detector and keeps a short window of timestamps for the sample rate. */
export class MotionMeter {
  private readonly detector = new StepDetector();
  private readonly recent: number[] = [];
  private count = 0;
  private lastMagnitude = 0;
  private lastT = 0;

  push(t: number, x: number, y: number, z: number): void {
    this.detector.push(t, x, y, z);
    this.count += 1;
    this.lastT = t;
    this.lastMagnitude = Math.sqrt(x * x + y * y + z * z);
    this.recent.push(t);
    while (this.recent.length > 0 && t - this.recent[0] > RATE_WINDOW_MS) this.recent.shift();
  }

  read(now: number = this.lastT): MotionReading {
    const span = this.recent.length > 1 ? this.recent[this.recent.length - 1] - this.recent[0] : 0;
    const sampleRateHz = span > 0 ? ((this.recent.length - 1) * 1000) / span : 0;
    return {
      sampleRateHz,
      magnitude: this.lastMagnitude,
      samples: this.count,
      step: this.detector.snapshot(now),
    };
  }
}

export type MotionHealth = 'waiting' | 'slow' | 'good';

/** The step detector needs about 20 Hz or more; most phones give 50–60 Hz. */
export function motionHealth(reading: MotionReading): MotionHealth {
  if (reading.samples < 2) return 'waiting';
  return reading.sampleRateHz >= 20 ? 'good' : 'slow';
}

/** Root mean square of time-domain samples in -1..1, as a 0..1 level and dBFS (floored at -90). */
export function micLevel(samples: ArrayLike<number>): { readonly level: number; readonly dbfs: number } {
  if (samples.length === 0) return { level: 0, dbfs: -90 };
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i];
  const rms = Math.sqrt(sum / samples.length);
  const dbfs = rms > 0 ? Math.max(-90, 20 * Math.log10(rms)) : -90;
  // -60 dBFS (quiet room) to 0 dBFS maps onto the meter.
  const level = Math.min(1, Math.max(0, (dbfs + 60) / 60));
  return { level, dbfs };
}

export type AccuracyGrade = 'precise' | 'rough';

export function gradeAccuracy(accuracyM: number): AccuracyGrade {
  return accuracyM <= PRECISE_ACCURACY_M ? 'precise' : 'rough';
}

export function formatNumber(value: number, digits = 0): string {
  return Number.isFinite(value) ? value.toFixed(digits) : '–';
}
