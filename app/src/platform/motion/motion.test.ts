import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ManualMotionSource,
  SensorRecorder,
  WebMotionSource,
  parseSensorRecording,
} from './index.ts';
import type {
  DeviceMotionEventLike,
  MotionEventTarget,
  MotionSample,
} from './index.ts';

function createFakeTarget() {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const target: MotionEventTarget = {
    addEventListener(type, listener) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
  };

  return {
    target,
    listenerCount(type: string) {
      return listeners.get(type)?.size ?? 0;
    },
    dispatch(type: string, event: DeviceMotionEventLike) {
      for (const listener of listeners.get(type) ?? []) {
        listener(event);
      }
    },
  };
}

describe('WebMotionSource', () => {
  it('requests permission on iOS-style DeviceMotionEvent and returns granted', async () => {
    const fake = createFakeTarget();
    let calls = 0;
    const source = new WebMotionSource({
      target: fake.target,
      deviceMotionEvent: {
        async requestPermission() {
          calls += 1;
          return 'granted';
        },
      },
    });

    const result = await source.requestAccess();
    assert.equal(result, 'granted');
    assert.equal(calls, 1);
  });

  it('returns denied when iOS requestPermission returns denied', async () => {
    const fake = createFakeTarget();
    const source = new WebMotionSource({
      target: fake.target,
      deviceMotionEvent: {
        async requestPermission() {
          return 'denied';
        },
      },
    });

    assert.equal(await source.requestAccess(), 'denied');
  });

  it('returns denied when iOS requestPermission throws', async () => {
    const fake = createFakeTarget();
    const source = new WebMotionSource({
      target: fake.target,
      deviceMotionEvent: {
        async requestPermission() {
          throw new Error('NotAllowedError');
        },
      },
    });

    assert.equal(await source.requestAccess(), 'denied');
  });

  it('returns granted on Android/desktop when DeviceMotionEvent has no requestPermission', async () => {
    const fake = createFakeTarget();
    const source = new WebMotionSource({
      target: fake.target,
      deviceMotionEvent: {},
    });

    assert.equal(await source.requestAccess(), 'granted');
  });

  it('returns denied and no-op unsubscribe when DeviceMotionEvent is missing', async () => {
    const fake = createFakeTarget();
    const source = new WebMotionSource({
      target: fake.target,
      deviceMotionEvent: null,
    });

    assert.equal(await source.requestAccess(), 'denied');
    const stop = source.start(() => {
      throw new Error('should not be called');
    });
    assert.equal(fake.listenerCount('devicemotion'), 0);
    stop();
  });

  it('returns denied when event target is unavailable', async () => {
    const source = new WebMotionSource({
      target: null,
      deviceMotionEvent: {},
    });

    assert.equal(await source.requestAccess(), 'denied');
    const stop = source.start(() => {});
    stop();
  });

  it('delivers finite accelerationIncludingGravity samples and skips null/invalid readings', () => {
    const fake = createFakeTarget();
    let nowMs = 100;
    const received: MotionSample[] = [];

    const source = new WebMotionSource({
      target: fake.target,
      deviceMotionEvent: {},
      now: () => nowMs,
    });

    const stop = source.start((t, x, y, z) => {
      received.push({ t, x, y, z });
    });

    fake.dispatch('devicemotion', { accelerationIncludingGravity: null });
    fake.dispatch('devicemotion', { accelerationIncludingGravity: { x: null, y: 9.8, z: 0 } });
    fake.dispatch('devicemotion', { accelerationIncludingGravity: { x: 0, y: Number.NaN, z: 0 } });

    nowMs = 250;
    fake.dispatch('devicemotion', { accelerationIncludingGravity: { x: 0.5, y: 9.9, z: -0.2 } });

    nowMs = 283;
    fake.dispatch('devicemotion', { accelerationIncludingGravity: { x: 0.1, y: 12.1, z: 0.3 } });

    assert.deepEqual(received, [
      { t: 250, x: 0.5, y: 9.9, z: -0.2 },
      { t: 283, x: 0.1, y: 12.1, z: 0.3 },
    ]);

    stop();
    assert.equal(fake.listenerCount('devicemotion'), 0);
  });

  it('avoids duplicate listeners and ignores stale unsubscribe calls', () => {
    const fake = createFakeTarget();
    const first: number[] = [];
    const second: number[] = [];
    const source = new WebMotionSource({
      target: fake.target,
      deviceMotionEvent: {},
      now: () => 50,
    });

    const stopFirst = source.start((_t, _x, y) => first.push(y));
    assert.equal(fake.listenerCount('devicemotion'), 1);

    const stopSecond = source.start((_t, _x, y) => second.push(y));
    assert.equal(fake.listenerCount('devicemotion'), 1);

    // Calling old unsubscribe must not detach the newer listener.
    stopFirst();
    assert.equal(fake.listenerCount('devicemotion'), 1);

    fake.dispatch('devicemotion', { accelerationIncludingGravity: { x: 0, y: 10.5, z: 0 } });
    assert.deepEqual(first, []);
    assert.deepEqual(second, [10.5]);

    stopSecond();
    assert.equal(fake.listenerCount('devicemotion'), 0);
  });
});

describe('ManualMotionSource', () => {
  it('grants access and emits samples only while started', async () => {
    const source = new ManualMotionSource();
    assert.equal(await source.requestAccess(), 'granted');

    const received: MotionSample[] = [];
    const stop = source.start((t, x, y, z) => received.push({ t, x, y, z }));
    source.emit(10, 0, 9.81, 0);
    stop();
    source.emit(20, 0, 12.0, 0);

    assert.deepEqual(received, [{ t: 10, x: 0, y: 9.81, z: 0 }]);
  });
});

describe('SensorRecorder', () => {
  it('records samples, computes sample rate, and round-trips JSON export', () => {
    const recorder = new SensorRecorder();
    assert.equal(recorder.isRecording(), false);

    // Samples while stopped are ignored.
    assert.equal(recorder.record(0, 0, 9.81, 0), false);
    assert.equal(recorder.getSampleCount(), 0);

    recorder.start({
      placement: 'hand',
      recordedAt: '2026-12-26T14:00:00.000Z',
      notes: 'test walk',
    });
    assert.equal(recorder.isRecording(), true);

    assert.equal(recorder.record(100, 0, 9.81, 0), true);
    assert.equal(recorder.record(150, Number.NaN, 9.81, 0), false);
    assert.equal(recorder.record(200, 0.2, 11.2, -0.1), true);
    assert.equal(recorder.record(300, -0.1, 8.9, 0.2), true);
    recorder.stop();

    assert.equal(recorder.isRecording(), false);
    assert.equal(recorder.getSampleCount(), 3);

    const exported = recorder.export();
    assert.equal(exported.version, 1);
    assert.equal(exported.placement, 'hand');
    assert.equal(exported.recordedAt, '2026-12-26T14:00:00.000Z');
    assert.equal(exported.notes, 'test walk');
    assert.equal(exported.sampleRateHz, 10);
    assert.equal(exported.samples.length, 3);

    const json = recorder.toJSON();
    const parsed = parseSensorRecording(json);
    assert.deepEqual(parsed, exported);

    recorder.clear();
    assert.equal(recorder.getSampleCount(), 0);
    assert.equal(recorder.export().sampleRateHz, 0);
  });

  it('rejects invalid JSON recordings cleanly', () => {
    assert.throws(() => parseSensorRecording('not json'));
    assert.throws(() => parseSensorRecording(JSON.stringify({ version: 2 })));
    assert.throws(() =>
      parseSensorRecording(
        JSON.stringify({
          version: 1,
          recordedAt: '2026-12-26T14:00:00.000Z',
          placement: 'shoe',
          sampleRateHz: 30,
          samples: [],
        }),
      ),
    );
    assert.throws(() =>
      parseSensorRecording(
        JSON.stringify({
          version: 1,
          recordedAt: '2026-12-26T14:00:00.000Z',
          placement: 'hand',
          sampleRateHz: 30,
          samples: [{ t: 0, x: 'bad', y: 9.81, z: 0 }],
        }),
      ),
    );
  });
});
