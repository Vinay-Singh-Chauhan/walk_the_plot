import { describe, expect, it } from 'vitest';
import { MotionMeter, PRECISE_ACCURACY_M, gradeAccuracy, micLevel, motionHealth } from './debugModel.ts';

function walk(meter: MotionMeter, seconds: number, hz: number, stepsPerSecond: number): number {
  const dt = 1000 / hz;
  let t = 0;
  for (; t <= seconds * 1000; t += dt) {
    // Vertical bounce around gravity, one peak per step.
    const z = 9.81 + 3 * Math.sin((2 * Math.PI * stepsPerSecond * t) / 1000);
    meter.push(t, 0, 0, z);
  }
  return t - dt;
}

describe('MotionMeter', () => {
  it('reports the sample rate over the last two seconds', () => {
    const meter = new MotionMeter();
    walk(meter, 3, 50, 0);
    expect(meter.read().sampleRateHz).toBeCloseTo(50, 0);
    expect(motionHealth(meter.read())).toBe('good');
  });

  it('counts steps with the real step detector', () => {
    const meter = new MotionMeter();
    const end = walk(meter, 6, 50, 2);
    const reading = meter.read(end);
    expect(reading.step.steps).toBeGreaterThanOrEqual(10);
    expect(reading.step.walking).toBe(true);
  });

  it('flags a slow sensor and waits for the first samples', () => {
    const meter = new MotionMeter();
    expect(motionHealth(meter.read())).toBe('waiting');
    walk(meter, 3, 10, 0);
    expect(motionHealth(meter.read())).toBe('slow');
  });
});

describe('micLevel', () => {
  it('is silent for no signal', () => {
    expect(micLevel([])).toEqual({ level: 0, dbfs: -90 });
    expect(micLevel([0, 0, 0])).toEqual({ level: 0, dbfs: -90 });
  });

  it('maps a full-scale square wave to the top of the meter', () => {
    const { level, dbfs } = micLevel([1, -1, 1, -1]);
    expect(dbfs).toBeCloseTo(0, 5);
    expect(level).toBe(1);
  });

  it('maps -30 dBFS to the middle', () => {
    const a = 10 ** (-30 / 20);
    expect(micLevel([a, -a, a, -a]).level).toBeCloseTo(0.5, 5);
  });
});

describe('gradeAccuracy', () => {
  it('uses the same 50 m rule as report placement', () => {
    expect(gradeAccuracy(PRECISE_ACCURACY_M)).toBe('precise');
    expect(gradeAccuracy(12)).toBe('precise');
    expect(gradeAccuracy(51)).toBe('rough');
  });
});
