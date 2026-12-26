import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_STEP_DETECTOR_CONFIG,
  StepDetector,
} from './index.ts';
import type { StepDetectorSnapshot } from './index.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const SENSORS_DIR = resolve(HERE, '../../../../quality/sensors');

interface FixtureSample {
  t: number;
  x: number;
  y: number;
  z: number;
}

interface FixtureRecording {
  version: number;
  recordedAt: string;
  placement: string;
  sampleRateHz: number;
  synthetic?: boolean;
  samples: FixtureSample[];
}

function loadFixture(name: string): FixtureRecording {
  const raw = readFileSync(resolve(SENSORS_DIR, name), 'utf8');
  return JSON.parse(raw) as FixtureRecording;
}

function feedStepPeak(detector: StepDetector, t: number, peakMag = 12.6): boolean {
  detector.push(t - 100, 0, 9.81, 0);
  const stepped = detector.push(t, 0, peakMag, 0);
  detector.push(t + 100, 0, 8.2, 0);
  return stepped;
}

function replayFixture(recording: FixtureRecording) {
  const detector = new StepDetector();
  let firstWalkingAt: number | null = null;
  let lastWalkingState = false;
  let walkingTransitions = 0;
  let lastStoppedState = true;
  let stopTransitions = 0;
  const stopTimes: number[] = [];
  const walkingTimes: number[] = [];
  let maxSamplesBetweenWalkingChecks = 0;

  for (const sample of recording.samples) {
    detector.push(sample.t, sample.x, sample.y, sample.z);
    const walking = detector.isWalking(sample.t);
    const stopped = detector.isStopped(sample.t);

    if (walking && !lastWalkingState) {
      walkingTransitions += 1;
      walkingTimes.push(sample.t);
      if (firstWalkingAt === null) {
        firstWalkingAt = sample.t;
      }
    }
    if (stopped && !lastStoppedState) {
      stopTransitions += 1;
      stopTimes.push(sample.t);
    }

    lastWalkingState = walking;
    lastStoppedState = stopped;
    maxSamplesBetweenWalkingChecks += 1;
  }

  const lastT = recording.samples[recording.samples.length - 1]?.t ?? 0;
  return {
    detector,
    firstWalkingAt,
    walkingTransitions,
    stopTransitions,
    stopTimes,
    walkingTimes,
    lastT,
    snapshot: detector.snapshot(lastT),
    sampleCount: maxSamplesBetweenWalkingChecks,
  };
}

describe('StepDetector', () => {
  it('detects a stopped walker after 4 seconds', () => {
    const detector = new StepDetector();

    // Establish walking with 4 steps at 500 ms cadence.
    feedStepPeak(detector, 500);
    feedStepPeak(detector, 1000);
    feedStepPeak(detector, 1500);
    feedStepPeak(detector, 2000);

    assert.equal(detector.isWalking(2000), true);
    assert.equal(detector.isStopped(2000), false);

    // Stay still after the last step at t=2000.
    for (let t = 2100; t < 6000; t += 100) {
      detector.push(t, 0, 9.81, 0);
      assert.equal(
        detector.isStopped(t),
        false,
        `expected not stopped at t=${t} (${t - 2000}ms since last step)`,
      );
    }

    detector.push(6000, 0, 9.81, 0);
    assert.equal(detector.isStopped(6000), true);
    assert.equal(detector.isWalking(6000), false);
  });

  it('exports default PRD configuration values', () => {
    assert.deepEqual(DEFAULT_STEP_DETECTOR_CONFIG, {
      initialMean: 9.81,
      alpha: 0.02,
      minThreshold: 0.7,
      deviationFactor: 0.8,
      releaseRatio: 0.3,
      minStepIntervalMs: 300,
      walkingWindowMs: 3000,
      walkingMinSteps: 3,
      stopThresholdMs: 4000,
    });
  });

  it('starts in stopped state before any step is recorded', () => {
    const detector = new StepDetector();
    assert.equal(detector.getStepCount(), 0);
    assert.equal(detector.isWalking(0), false);
    assert.equal(detector.isStopped(0), true);

    const snap: StepDetectorSnapshot = detector.snapshot(0);
    assert.deepEqual(snap, {
      steps: 0,
      recentSteps: 0,
      walking: false,
      stopped: true,
      lastStepAt: null,
    });
  });

  it('detects walking within 1.0 to 1.5 seconds of starting', () => {
    const detector = new StepDetector();
    // 3 steps spaced 500ms apart starting at t=100ms -> walking at t=1100ms (1.0s after first step).
    assert.equal(feedStepPeak(detector, 100), true);
    assert.equal(detector.isWalking(100), false);

    assert.equal(feedStepPeak(detector, 600), true);
    assert.equal(detector.isWalking(600), false);

    assert.equal(feedStepPeak(detector, 1100), true);
    assert.equal(detector.isWalking(1100), true);
    assert.equal(detector.getStepCount(), 3);
  });

  it('enforces minimum step interval and hysteresis release', () => {
    const detector = new StepDetector();

    // First peak registers a step.
    assert.equal(detector.push(100, 0, 12.8, 0), true);
    // Still above hysteresis release -> cannot fire another step even after 300ms.
    assert.equal(detector.push(450, 0, 12.8, 0), false);
    // Release below high * 0.3, then spike too soon (<300ms after t=100? already >300ms so test quickly first).
    assert.equal(detector.push(460, 0, 9.81, 0), false);
    assert.equal(detector.push(500, 0, 12.8, 0), true);
    assert.equal(detector.getStepCount(), 2);

    // Release immediately and spike within 300ms of t=500 -> rejected.
    assert.equal(detector.push(550, 0, 8.0, 0), false);
    assert.equal(detector.push(750, 0, 12.8, 0), false);
    assert.equal(detector.push(800, 0, 12.8, 0), false); // exactly 300ms, requires > 300
    assert.equal(detector.push(801, 0, 12.8, 0), true);
    assert.equal(detector.getStepCount(), 3);
  });

  it('expires old steps outside the 3000ms rolling window', () => {
    const detector = new StepDetector();
    feedStepPeak(detector, 1000);
    feedStepPeak(detector, 1500);
    assert.equal(detector.isWalking(1500), false);

    feedStepPeak(detector, 2000);
    assert.equal(detector.isWalking(2000), true);
    assert.equal(detector.snapshot(2000).recentSteps, 3);

    // At t=4001, step at 1000 has aged out (>3000ms). Only 2 remain.
    assert.equal(detector.isWalking(4001), false);
    assert.equal(detector.snapshot(4001).recentSteps, 2);
  });

  it('is orientation-independent using acceleration magnitude', () => {
    const d1 = new StepDetector();
    const d2 = new StepDetector();

    const samples = [
      { t: 100, mag: 9.81 },
      { t: 200, mag: 12.8 },
      { t: 300, mag: 8.5 },
      { t: 600, mag: 9.81 },
      { t: 700, mag: 12.8 },
      { t: 800, mag: 8.5 },
      { t: 1100, mag: 9.81 },
      { t: 1200, mag: 12.8 },
      { t: 1300, mag: 8.5 },
    ];

    for (const s of samples) {
      // Phone upright (Y-axis).
      d1.push(s.t, 0, s.mag, 0);
      // Phone tilted arbitrarily (unit vector [1, 2, 2] / 3).
      d2.push(s.t, s.mag / 3, (2 * s.mag) / 3, (2 * s.mag) / 3);
    }

    assert.equal(d1.getStepCount(), d2.getStepCount());
    assert.equal(d1.isWalking(1300), true);
    assert.equal(d2.isWalking(1300), true);
  });

  it('ignores non-finite samples without corrupting internal state', () => {
    const detector = new StepDetector();
    feedStepPeak(detector, 500);
    feedStepPeak(detector, 1000);

    assert.equal(detector.push(Number.NaN, 0, 12.8, 0), false);
    assert.equal(detector.push(1100, Number.NaN, 9.81, 0), false);
    assert.equal(detector.push(1100, 0, Number.POSITIVE_INFINITY, 0), false);
    assert.equal(detector.push(1100, 0, 9.81, Number.NEGATIVE_INFINITY), false);

    assert.equal(detector.isWalking(Number.NaN), false);
    assert.equal(detector.isStopped(Number.NaN), false);

    // State must still be intact for subsequent valid samples.
    feedStepPeak(detector, 1500);
    assert.equal(detector.getStepCount(), 3);
    assert.equal(detector.isWalking(1500), true);
  });

  it('ignores out-of-order / non-monotonic timestamps safely', () => {
    const detector = new StepDetector();
    feedStepPeak(detector, 1000);
    feedStepPeak(detector, 1500);

    // Timestamp going backwards should be ignored.
    assert.equal(detector.push(1200, 0, 15.0, 0), false);
    assert.equal(detector.getStepCount(), 2);

    // Querying in the past should not count future steps.
    assert.equal(detector.isWalking(900), false);
    assert.equal(detector.snapshot(900).recentSteps, 0);

    // Forward sample resumes cleanly.
    feedStepPeak(detector, 2000);
    assert.equal(detector.getStepCount(), 3);
    assert.equal(detector.isWalking(2000), true);
  });

  it('returns safe defaults when queried with non-finite timestamps before any step', () => {
    const detector = new StepDetector();
    assert.equal(detector.isStopped(Number.NaN), false);
    assert.equal(detector.snapshot(Number.NaN).walking, false);
  });

  it('resets state completely', () => {
    const detector = new StepDetector();
    feedStepPeak(detector, 500);
    feedStepPeak(detector, 1000);
    feedStepPeak(detector, 1500);
    assert.equal(detector.getStepCount(), 3);
    assert.equal(detector.isWalking(1500), true);

    detector.reset();

    assert.deepEqual(detector.snapshot(1500), {
      steps: 0,
      recentSteps: 0,
      walking: false,
      stopped: true,
      lastStepAt: null,
    });
    assert.equal(detector.getStepCount(), 0);

    // Accepts steps again even starting from t=0 after reset.
    feedStepPeak(detector, 500);
    assert.equal(detector.getStepCount(), 1);
  });

  it('supports config overrides', () => {
    const detector = new StepDetector({
      walkingMinSteps: 2,
      stopThresholdMs: 2000,
      minThreshold: 1.5,
    });

    // Small bump below overridden minThreshold=1.5 does not register.
    assert.equal(detector.push(500, 0, 10.9, 0), false);
    assert.equal(detector.getStepCount(), 0);

    feedStepPeak(detector, 1000, 13.5);
    feedStepPeak(detector, 1500, 13.5);
    assert.equal(detector.isWalking(1500), true);
    assert.equal(detector.isStopped(3499), false);
    assert.equal(detector.isStopped(3500), true);
  });

  it('replays synthetic 30Hz hand walk with no false stops and fast walking detection', () => {
    const recording = loadFixture('synthetic-hand-30hz.json');
    assert.equal(recording.synthetic, true);
    assert.equal(recording.placement, 'hand');

    const result = replayFixture(recording);
    assert.ok(
      result.firstWalkingAt !== null && result.firstWalkingAt <= 1600,
      `expected walking within 1.6s, got ${result.firstWalkingAt}ms`,
    );
    assert.equal(result.stopTransitions, 0);
    assert.ok(
      result.detector.getStepCount() >= 100 && result.detector.getStepCount() <= 130,
      `unexpected step count: ${result.detector.getStepCount()}`,
    );
  });

  it('replays synthetic 60Hz pocket walk with no false stops and fast walking detection', () => {
    const recording = loadFixture('synthetic-pocket-60hz.json');
    assert.equal(recording.synthetic, true);
    assert.equal(recording.placement, 'pocket');

    const result = replayFixture(recording);
    assert.ok(
      result.firstWalkingAt !== null && result.firstWalkingAt <= 1600,
      `expected walking within 1.6s, got ${result.firstWalkingAt}ms`,
    );
    assert.equal(result.stopTransitions, 0);
    assert.ok(
      result.detector.getStepCount() >= 110 && result.detector.getStepCount() <= 140,
      `unexpected step count: ${result.detector.getStepCount()}`,
    );
  });

  it('replays synthetic walk-stop-walk cycle accurately', () => {
    const recording = loadFixture('synthetic-walk-stop-walk-30hz.json');
    assert.equal(recording.synthetic, true);

    const result = replayFixture(recording);
    assert.equal(result.walkingTransitions, 2, `walkingTimes=${result.walkingTimes}`);
    assert.equal(result.stopTransitions, 1, `stopTimes=${result.stopTimes}`);
    assert.ok(result.stopTimes[0] >= 15000 && result.stopTimes[0] <= 21000);
    assert.ok(result.walkingTimes[1] >= 23000 && result.walkingTimes[1] <= 26000);
    assert.equal(result.snapshot.walking, true);
    assert.equal(result.snapshot.stopped, false);
  });

  it('does not trigger false walking on stationary hand jitter', () => {
    const recording = loadFixture('synthetic-still-noise.json');
    assert.equal(recording.synthetic, true);

    const result = replayFixture(recording);
    assert.equal(result.walkingTransitions, 0);
    assert.equal(result.detector.getStepCount(), 0);
    assert.equal(result.snapshot.stopped, true);
  });
});
