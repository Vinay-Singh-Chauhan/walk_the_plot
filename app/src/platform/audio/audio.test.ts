import { describe, expect, it, vi } from 'vitest';
import {
  AudioPlaybackError,
  DEFAULT_INITIAL_GRACE_MS,
  DEFAULT_SILENCE_MS,
  FakeAudioPlayer,
  FakeChimePlayer,
  FakeRecorder,
  MAX_RECORD_MS,
  MicPermissionDeniedError,
  RecorderUnsupportedError,
  RecordingAbortedError,
  SUPPORTED_AUDIO_MIME_TYPES,
  WebAudioPlayer,
  WebChimePlayer,
  WebRecorder,
  computeRmsLevel,
  pickSupportedMimeType,
  recordAfterChime,
} from './index.ts';
import type {
  AnalyserNodeLike,
  AudioContextLike,
  AudioElementLike,
  AudioNodeLike,
  FrameScheduler,
  GainNodeLike,
  MediaRecorderDataEventLike,
  MediaRecorderErrorEventLike,
  MediaRecorderLike,
  MediaStreamLike,
  MediaTrackLike,
  OscillatorNodeLike,
  TimerScheduler,
} from './index.ts';

function createManualClock(initial = 0) {
  let current = initial;
  return {
    now: () => current,
    advance: (ms: number) => {
      current += ms;
    },
  };
}

function createManualTimers() {
  let nextId = 1;
  const scheduled = new Map<number, { callback: () => void; ms: number; cleared: boolean }>();

  const timers: TimerScheduler = {
    setTimeout: (callback, ms) => {
      const id = nextId;
      nextId += 1;
      scheduled.set(id, { callback, ms, cleared: false });
      return id as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimeout: (handle) => {
      const entry = scheduled.get(handle as unknown as number);
      if (entry) {
        entry.cleared = true;
      }
    },
  };

  return {
    timers,
    getScheduled: () => [...scheduled.values()],
    getActive: () => [...scheduled.values()].filter((entry) => !entry.cleared),
    fireAll: () => {
      for (const entry of scheduled.values()) {
        if (!entry.cleared) {
          entry.cleared = true;
          entry.callback();
        }
      }
    },
  };
}

function createManualFrames() {
  let nextId = 1;
  const callbacks = new Map<number, () => void>();
  let canceledCount = 0;

  const frames: FrameScheduler = {
    requestAnimationFrame: (callback) => {
      const id = nextId;
      nextId += 1;
      callbacks.set(id, callback);
      return id;
    },
    cancelAnimationFrame: (handle) => {
      if (callbacks.delete(handle)) {
        canceledCount += 1;
      }
    },
  };

  return {
    frames,
    pendingCount: () => callbacks.size,
    getCanceledCount: () => canceledCount,
    flushOne: () => {
      const first = callbacks.entries().next();
      if (first.done) {
        return false;
      }
      const [id, callback] = first.value;
      callbacks.delete(id);
      callback();
      return true;
    },
  };
}

class MockTrack implements MediaTrackLike {
  stopped = false;
  stopCount = 0;
  stop(): void {
    this.stopped = true;
    this.stopCount += 1;
  }
}

class MockMediaStream implements MediaStreamLike {
  readonly tracks: MockTrack[];
  constructor(tracks = [new MockTrack()]) {
    this.tracks = tracks;
  }
  getTracks(): readonly MediaTrackLike[] {
    return this.tracks;
  }
}

class MockMediaRecorder implements MediaRecorderLike {
  state: 'inactive' | 'recording' | 'paused' = 'inactive';
  mimeType: string;
  ondataavailable: ((event: MediaRecorderDataEventLike) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: ((event: MediaRecorderErrorEventLike) => void) | null = null;

  startCount = 0;
  stopCount = 0;
  readonly optionsReceived?: MediaRecorderOptions;

  constructor(options?: MediaRecorderOptions) {
    this.optionsReceived = options;
    this.mimeType = options?.mimeType ?? 'audio/webm';
  }

  start(): void {
    this.startCount += 1;
    this.state = 'recording';
  }

  stop(): void {
    this.stopCount += 1;
    if (this.state === 'inactive') {
      return;
    }
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['chunk-data'], { type: this.mimeType }) });
    this.onstop?.();
  }

  emitChunk(blob: Blob): void {
    this.ondataavailable?.({ data: blob });
  }

  emitError(error: unknown): void {
    this.state = 'inactive';
    this.onerror?.({ error });
  }
}

class MockAnalyser implements AnalyserNodeLike {
  fftSize = 256;
  readonly frequencyBinCount = 128;
  fillValue = 128;
  disconnectCount = 0;

  getByteTimeDomainData(array: Uint8Array<ArrayBuffer>): void {
    array.fill(this.fillValue);
  }

  disconnect(): void {
    this.disconnectCount += 1;
  }
}

class MockSourceNode implements AudioNodeLike {
  connectedTo: unknown = null;
  disconnectCount = 0;
  connect(destination: unknown): unknown {
    this.connectedTo = destination;
    return destination;
  }
  disconnect(): void {
    this.disconnectCount += 1;
  }
}

class MockAudioParam {
  value = 0;
  setValueAtTime(value: number): unknown {
    this.value = value;
    return this;
  }
  linearRampToValueAtTime(value: number): unknown {
    this.value = value;
    return this;
  }
  exponentialRampToValueAtTime(value: number): unknown {
    this.value = value;
    return this;
  }
}

class MockOscillator implements OscillatorNodeLike {
  type: OscillatorType = 'sine';
  readonly frequency = new MockAudioParam();
  onended: (() => void) | null = null;
  started = false;
  stopped = false;
  disconnectCount = 0;

  connect(): unknown {
    return this;
  }
  disconnect(): void {
    this.disconnectCount += 1;
  }
  start(): void {
    this.started = true;
  }
  stop(): void {
    this.stopped = true;
  }
  triggerEnded(): void {
    this.onended?.();
  }
}

class MockGain implements GainNodeLike {
  readonly gain = new MockAudioParam();
  disconnectCount = 0;
  connect(): unknown {
    return this;
  }
  disconnect(): void {
    this.disconnectCount += 1;
  }
}

class MockAudioContext implements AudioContextLike {
  state: 'suspended' | 'running' | 'closed' = 'suspended';
  currentTime = 0;
  readonly destination = {};
  resumeCount = 0;
  closeCount = 0;

  readonly sourceNode = new MockSourceNode();
  readonly analyser = new MockAnalyser();
  readonly oscillators: MockOscillator[] = [];

  async resume(): Promise<void> {
    this.resumeCount += 1;
    this.state = 'running';
  }

  async close(): Promise<void> {
    this.closeCount += 1;
    this.state = 'closed';
  }

  createMediaStreamSource(): AudioNodeLike {
    return this.sourceNode;
  }

  createAnalyser(): AnalyserNodeLike {
    return this.analyser;
  }

  createOscillator(): OscillatorNodeLike {
    const osc = new MockOscillator();
    this.oscillators.push(osc);
    return osc;
  }

  createGain(): GainNodeLike {
    return new MockGain();
  }
}

class MockAudioElement implements AudioElementLike {
  src = '';
  preload = 'none';
  volume = 1;
  currentTime = 0;
  readyState = 0;
  paused = true;
  duration = 10;

  playCount = 0;
  pauseCount = 0;
  loadCount = 0;
  playError: unknown = null;
  rejectSetTimeBeforeMetadata = false;

  private readonly listeners = new Map<string, Set<(event: unknown) => void>>();

  constructor(url?: string) {
    if (url) {
      this.src = url;
    }
  }

  setCurrentTimeSafely(val: number): void {
    if (this.rejectSetTimeBeforeMetadata && this.readyState < 1) {
      throw new Error('InvalidStateError');
    }
    this.currentTime = val;
  }

  async play(): Promise<void> {
    this.playCount += 1;
    if (this.playError !== null) {
      throw this.playError;
    }
    this.paused = false;
  }

  pause(): void {
    this.pauseCount += 1;
    this.paused = true;
  }

  load(): void {
    this.loadCount += 1;
  }

  addEventListener(type: string, listener: (event: unknown) => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
  }

  removeEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  emit(type: string, event: unknown = {}): void {
    const set = this.listeners.get(type);
    if (!set) {
      return;
    }
    for (const listener of [...set]) {
      listener(event);
    }
  }
}

describe('pickSupportedMimeType', () => {
  it('negotiates containers in exact priority order', () => {
    expect(SUPPORTED_AUDIO_MIME_TYPES).toEqual([
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
      'audio/ogg',
    ]);

    expect(pickSupportedMimeType(() => true)).toBe('audio/webm;codecs=opus');
    expect(pickSupportedMimeType((t) => t === 'audio/webm' || t === 'audio/mp4')).toBe('audio/webm');
    expect(pickSupportedMimeType((t) => t === 'audio/mp4' || t === 'audio/ogg;codecs=opus')).toBe('audio/mp4');
    expect(pickSupportedMimeType((t) => t === 'audio/ogg;codecs=opus' || t === 'audio/ogg')).toBe(
      'audio/ogg;codecs=opus',
    );
    expect(pickSupportedMimeType((t) => t === 'audio/ogg')).toBe('audio/ogg');
    expect(pickSupportedMimeType(() => false)).toBe('');
  });

  it('returns empty string when probe is missing or throws', () => {
    expect(pickSupportedMimeType(undefined)).toBe('');
    expect(pickSupportedMimeType(null)).toBe('');
    expect(
      pickSupportedMimeType((t) => {
        if (t === 'audio/webm;codecs=opus') {
          throw new Error('probe failed');
        }
        return t === 'audio/mp4';
      }),
    ).toBe('audio/mp4');
  });
});

describe('computeRmsLevel', () => {
  it('computes normalized RMS levels in [0, 1]', () => {
    expect(computeRmsLevel(new Uint8Array([]))).toBe(0);
    expect(computeRmsLevel(new Uint8Array(64).fill(128))).toBe(0);
    expect(computeRmsLevel(new Uint8Array(64).fill(0))).toBe(1);
    const moderate = computeRmsLevel(new Uint8Array([128, 192, 128, 64]));
    expect(moderate).toBeGreaterThan(0.3);
    expect(moderate).toBeLessThan(0.4);
  });
});

describe('WebRecorder', () => {
  it('requestAccess grants and immediately stops tracks, or returns denied', async () => {
    const stream = new MockMediaStream([new MockTrack(), new MockTrack()]);
    const recorder = new WebRecorder({
      getUserMedia: async () => stream,
      createMediaRecorder: () => new MockMediaRecorder(),
    });

    expect(await recorder.requestAccess()).toBe('granted');
    expect(stream.tracks.every((t) => t.stopped)).toBe(true);

    const deniedRecorder = new WebRecorder({
      getUserMedia: async () => {
        const err = new Error('denied');
        err.name = 'NotAllowedError';
        throw err;
      },
      createMediaRecorder: () => new MockMediaRecorder(),
    });
    expect(await deniedRecorder.requestAccess()).toBe('denied');

    const unsupportedRecorder = new WebRecorder({
      getUserMedia: null,
      createMediaRecorder: null,
    });
    expect(await unsupportedRecorder.requestAccess()).toBe('denied');
  });

  it('unlockAudio resumes suspended AudioContext', async () => {
    const ctx = new MockAudioContext();
    const recorder = new WebRecorder({
      createAudioContext: () => ctx,
    });
    await recorder.unlockAudio();
    expect(ctx.resumeCount).toBe(1);
    expect(ctx.state).toBe('running');
  });

  it('clamps maxMs strictly to 12000 ms even when caller passes 30000', async () => {
    const clock = createManualClock();
    const manualTimers = createManualTimers();
    const manualFrames = createManualFrames();
    const stream = new MockMediaStream();
    const mediaRecorder = new MockMediaRecorder({ mimeType: 'audio/mp4' });
    const ctx = new MockAudioContext();

    const recorder = new WebRecorder({
      getUserMedia: async () => stream,
      createMediaRecorder: (_s, opts) => {
        expect(opts?.mimeType).toBe('audio/mp4');
        return mediaRecorder;
      },
      isTypeSupported: (t) => t === 'audio/mp4',
      createAudioContext: () => ctx,
      now: clock.now,
      timers: manualTimers.timers,
      frames: manualFrames.frames,
    });

    const promise = recorder.record({ maxMs: 30_000, silenceMs: DEFAULT_SILENCE_MS });
    await vi.waitFor(() => expect(mediaRecorder.startCount).toBe(1));

    expect(manualTimers.getScheduled()[0]?.ms).toBe(MAX_RECORD_MS);
    expect(MAX_RECORD_MS).toBe(12_000);

    manualTimers.fireAll();
    const blob = await promise;
    expect(blob.size).toBeGreaterThan(0);
    expect(blob.type).toBe('audio/mp4');
    expect(stream.tracks[0]?.stopped).toBe(true);
    expect(ctx.sourceNode.disconnectCount).toBe(1);
    expect(ctx.analyser.disconnectCount).toBe(1);
    expect(manualTimers.getActive()).toHaveLength(0);
    expect(manualFrames.pendingCount()).toBe(0);
  });

  it('stops on silence only after initialGraceMs + silenceMs and resets on speech', async () => {
    const clock = createManualClock();
    const manualTimers = createManualTimers();
    const manualFrames = createManualFrames();
    const stream = new MockMediaStream();
    const mediaRecorder = new MockMediaRecorder();
    const ctx = new MockAudioContext();
    const levels: number[] = [];

    const recorder = new WebRecorder({
      initialGraceMs: DEFAULT_INITIAL_GRACE_MS,
      silenceThreshold: 0.05,
      getUserMedia: async () => stream,
      createMediaRecorder: () => mediaRecorder,
      isTypeSupported: (t) => t === 'audio/webm;codecs=opus',
      createAudioContext: () => ctx,
      now: clock.now,
      timers: manualTimers.timers,
      frames: manualFrames.frames,
    });

    const promise = recorder.record({
      maxMs: 12_000,
      silenceMs: DEFAULT_SILENCE_MS,
      onLevel: (level) => levels.push(level),
    });
    await vi.waitFor(() => expect(mediaRecorder.startCount).toBe(1));

    // Silent during grace period (1900 ms): must keep recording.
    ctx.analyser.fillValue = 128;
    clock.advance(1900);
    manualFrames.flushOne();
    expect(mediaRecorder.stopCount).toBe(0);

    // Speech at 2100 ms resets trailing silence clock.
    ctx.analyser.fillValue = 200;
    clock.advance(200);
    manualFrames.flushOne();
    expect(mediaRecorder.stopCount).toBe(0);
    expect(levels[levels.length - 1]).toBeGreaterThan(0.5);

    // Silence for 1400 ms after speech (3500 ms total): still recording.
    ctx.analyser.fillValue = 128;
    clock.advance(1400);
    manualFrames.flushOne();
    expect(mediaRecorder.stopCount).toBe(0);

    // Silence reaches 1500 ms after speech (3600 ms total): auto-stop fires.
    clock.advance(100);
    manualFrames.flushOne();
    expect(mediaRecorder.stopCount).toBe(1);

    const blob = await promise;
    expect(blob.size).toBeGreaterThan(0);
    expect(stream.tracks[0]?.stopped).toBe(true);
    expect(manualTimers.getActive()).toHaveLength(0);
  });

  it('auto-stops continuous silence at initialGraceMs + silenceMs (3500 ms)', async () => {
    const clock = createManualClock();
    const manualTimers = createManualTimers();
    const manualFrames = createManualFrames();
    const stream = new MockMediaStream();
    const mediaRecorder = new MockMediaRecorder();
    const ctx = new MockAudioContext();

    const recorder = new WebRecorder({
      getUserMedia: async () => stream,
      createMediaRecorder: () => mediaRecorder,
      createAudioContext: () => ctx,
      now: clock.now,
      timers: manualTimers.timers,
      frames: manualFrames.frames,
    });

    const promise = recorder.record({ maxMs: 12_000, silenceMs: 1500 });
    await vi.waitFor(() => expect(mediaRecorder.startCount).toBe(1));

    ctx.analyser.fillValue = 128;
    clock.advance(3499);
    manualFrames.flushOne();
    expect(mediaRecorder.stopCount).toBe(0);

    clock.advance(1);
    manualFrames.flushOne();
    expect(mediaRecorder.stopCount).toBe(1);

    await promise;
  });

  it('tap stop() resolves Blob cleanly and cleans up tracks and timers', async () => {
    const manualTimers = createManualTimers();
    const manualFrames = createManualFrames();
    const stream = new MockMediaStream();
    const mediaRecorder = new MockMediaRecorder({ mimeType: 'audio/webm' });

    const recorder = new WebRecorder({
      getUserMedia: async () => stream,
      createMediaRecorder: () => mediaRecorder,
      isTypeSupported: (t) => t === 'audio/webm',
      createAudioContext: null,
      timers: manualTimers.timers,
      frames: manualFrames.frames,
    });

    const promise = recorder.record({ maxMs: 10_000, silenceMs: 1500 });
    await vi.waitFor(() => expect(mediaRecorder.startCount).toBe(1));

    mediaRecorder.emitChunk(new Blob(['part1'], { type: 'audio/webm' }));
    recorder.stop();
    // Safe no-op on repeated stop.
    recorder.stop();

    const blob = await promise;
    expect(blob.size).toBeGreaterThan(5);
    expect(stream.tracks[0]?.stopped).toBe(true);
    expect(manualTimers.getActive()).toHaveLength(0);
  });

  it('rejects with RecordingAbortedError when aborted before or during recording', async () => {
    const preAborted = new AbortController();
    preAborted.abort();
    const getUserMedia = vi.fn(async () => new MockMediaStream());

    const recorder = new WebRecorder({
      getUserMedia,
      createMediaRecorder: () => new MockMediaRecorder(),
      createAudioContext: null,
    });

    await expect(recorder.record({ maxMs: 5000, silenceMs: 1500, signal: preAborted.signal })).rejects.toBeInstanceOf(
      RecordingAbortedError,
    );
    expect(getUserMedia).not.toHaveBeenCalled();

    const controller = new AbortController();
    const stream = new MockMediaStream();
    const mediaRecorder = new MockMediaRecorder();
    const activeRecorder = new WebRecorder({
      getUserMedia: async () => stream,
      createMediaRecorder: () => mediaRecorder,
      createAudioContext: null,
    });

    const promise = activeRecorder.record({ maxMs: 5000, silenceMs: 1500, signal: controller.signal });
    await vi.waitFor(() => expect(mediaRecorder.startCount).toBe(1));

    controller.abort();
    await expect(promise).rejects.toBeInstanceOf(RecordingAbortedError);
    expect(stream.tracks[0]?.stopped).toBe(true);
  });

  it('throws MicPermissionDeniedError and RecorderUnsupportedError accurately', async () => {
    const deniedRecorder = new WebRecorder({
      getUserMedia: async () => {
        const err = new Error('blocked');
        err.name = 'NotAllowedError';
        throw err;
      },
      createMediaRecorder: () => new MockMediaRecorder(),
    });

    await expect(deniedRecorder.record({ maxMs: 5000, silenceMs: 1500 })).rejects.toBeInstanceOf(
      MicPermissionDeniedError,
    );

    const unsupportedRecorder = new WebRecorder({
      getUserMedia: null,
      createMediaRecorder: null,
    });

    await expect(unsupportedRecorder.record({ maxMs: 5000, silenceMs: 1500 })).rejects.toBeInstanceOf(
      RecorderUnsupportedError,
    );
  });

  it('releases tracks and timers on MediaRecorder error', async () => {
    const manualTimers = createManualTimers();
    const stream = new MockMediaStream();
    const mediaRecorder = new MockMediaRecorder();
    const recorder = new WebRecorder({
      getUserMedia: async () => stream,
      createMediaRecorder: () => mediaRecorder,
      createAudioContext: null,
      timers: manualTimers.timers,
    });

    const promise = recorder.record({ maxMs: 5000, silenceMs: 1500 });
    await vi.waitFor(() => expect(mediaRecorder.startCount).toBe(1));

    mediaRecorder.emitError(new Error('encoder exploded'));
    await expect(promise).rejects.toThrow('encoder exploded');
    expect(stream.tracks[0]?.stopped).toBe(true);
    expect(manualTimers.getActive()).toHaveLength(0);
  });
});

describe('WebAudioPlayer', () => {
  it('fires onEnded ONLY on natural completion and never on pause, stop, seek, or dispose', async () => {
    const elements: MockAudioElement[] = [];
    const ctx = new MockAudioContext();
    const player = new WebAudioPlayer({
      createAudioElement: (url) => {
        const el = new MockAudioElement(url);
        elements.push(el);
        return el;
      },
      createAudioContext: () => ctx,
    });

    await player.unlock();
    expect(ctx.resumeCount).toBe(1);

    const onEnded = vi.fn();
    await player.play('/audio/b1.mp3', { resumeFrom: 2.5, volume: 0.7, onEnded });
    const first = elements[0];
    expect(first?.volume).toBe(0.7);
    expect(first?.currentTime).toBe(2.5);

    player.pause();
    first?.emit('ended');
    expect(onEnded).not.toHaveBeenCalled();

    await player.resume();
    player.seek(5);
    expect(player.getCurrentTime()).toBe(5);
    expect(onEnded).not.toHaveBeenCalled();

    first?.emit('ended');
    first?.emit('ended');
    expect(onEnded).toHaveBeenCalledTimes(1);

    const stoppedEnded = vi.fn();
    await player.play('/audio/b2.mp3', { onEnded: stoppedEnded });
    const second = elements[1];
    player.stop();
    second?.emit('ended');
    expect(stoppedEnded).not.toHaveBeenCalled();

    const disposedEnded = vi.fn();
    await player.play('/audio/b3.mp3', { onEnded: disposedEnded });
    const third = elements[2];
    player.dispose();
    third?.emit('ended');
    expect(disposedEnded).not.toHaveBeenCalled();
    expect(ctx.closeCount).toBe(1);
  });

  it('preloads and reuses cached audio elements', async () => {
    const created: MockAudioElement[] = [];
    const player = new WebAudioPlayer({
      createAudioElement: (url) => {
        const el = new MockAudioElement(url);
        created.push(el);
        return el;
      },
      createAudioContext: null,
    });

    const preloadPromise = player.preload('/audio/b1.mp3');
    expect(created).toHaveLength(1);
    expect(created[0]?.loadCount).toBe(1);
    created[0]?.emit('canplay');
    await preloadPromise;

    await player.play('/audio/b1.mp3');
    expect(created).toHaveLength(1);
    expect(created[0]?.playCount).toBe(1);
  });

  it('stops on AbortSignal and surfaces play errors via AudioPlaybackError', async () => {
    const created: MockAudioElement[] = [];
    const player = new WebAudioPlayer({
      createAudioElement: (url) => {
        const el = new MockAudioElement(url);
        created.push(el);
        return el;
      },
      createAudioContext: null,
    });

    const controller = new AbortController();
    const onEnded = vi.fn();
    await player.play('/audio/q1.mp3', { signal: controller.signal, onEnded });
    controller.abort();
    created[0]?.emit('ended');
    expect(onEnded).not.toHaveBeenCalled();

    const onError = vi.fn();
    const playerFail = new WebAudioPlayer({
      createAudioElement: (url) => {
        const el = new MockAudioElement(url);
        el.playError = new Error('autoplay blocked');
        return el;
      },
      createAudioContext: null,
    });

    await expect(playerFail.play('/audio/q1.mp3', { onError })).rejects.toBeInstanceOf(AudioPlaybackError);
    expect(onError).toHaveBeenCalledTimes(1);
  });
});

describe('WebChimePlayer and recordAfterChime', () => {
  it('plays synthesized chime when no URL is given and falls back if URL fails', async () => {
    const ctx = new MockAudioContext();
    const manualTimers = createManualTimers();
    const chime = new WebChimePlayer({
      createAudioContext: () => ctx,
      createAudioElement: (url) => {
        const el = new MockAudioElement(url);
        el.playError = new Error('404');
        return el;
      },
      timers: manualTimers.timers,
    });

    const firstPlay = chime.playChime();
    await vi.waitFor(() => expect(ctx.oscillators).toHaveLength(1));
    ctx.oscillators[0]?.triggerEnded();
    await firstPlay;

    const fallbackPlay = chime.playChime({ url: '/sfx/missing.mp3' });
    await vi.waitFor(() => expect(ctx.oscillators).toHaveLength(2));
    ctx.oscillators[1]?.triggerEnded();
    await fallbackPlay;
  });

  it('guarantees chime finishes strictly before microphone opens (S2)', async () => {
    const chime = new FakeChimePlayer();
    chime.setManualMode(true);
    const recorder = new FakeRecorder(new Blob(['voice'], { type: 'audio/webm' }));

    const resultPromise = recordAfterChime({
      chimePlayer: chime,
      recorder,
      recordOptions: { maxMs: 12_000, silenceMs: 1500 },
    });

    expect(chime.playCalls).toHaveLength(1);
    expect(recorder.calls).toHaveLength(0);

    chime.finishCurrent();
    await vi.waitFor(() => expect(recorder.calls).toHaveLength(1));

    recorder.finish();
    const blob = await resultPromise;
    expect(blob.size).toBe(5);
  });

  it('never opens microphone if aborted during chime', async () => {
    const chime = new FakeChimePlayer();
    chime.setManualMode(true);
    const recorder = new FakeRecorder();
    const controller = new AbortController();

    const resultPromise = recordAfterChime({
      chimePlayer: chime,
      recorder,
      recordOptions: { maxMs: 12_000, silenceMs: 1500, signal: controller.signal },
    });

    controller.abort();
    await expect(resultPromise).rejects.toBeInstanceOf(RecordingAbortedError);
    expect(recorder.calls).toHaveLength(0);
  });
});

describe('Fake audio ports', () => {
  it('FakeRecorder clamps maxMs, emits levels, and stops cleanly', async () => {
    const recorder = new FakeRecorder();
    const levels: number[] = [];
    const promise = recorder.record({ maxMs: 30_000, silenceMs: 1500, onLevel: (l) => levels.push(l) });

    expect(recorder.calls[0]?.maxMs).toBe(12_000);
    expect(recorder.calls[0]?.requestedMaxMs).toBe(30_000);
    recorder.emitLevel(1.5);
    expect(levels).toEqual([1]);

    recorder.stop();
    const blob = await promise;
    expect(blob.size).toBeGreaterThan(0);
  });

  it('FakeAudioPlayer fires onEnded only when playing and not paused/stopped', async () => {
    const player = new FakeAudioPlayer();
    const onEnded = vi.fn();
    await player.play('/a.mp3', { onEnded });

    player.pause();
    player.finishCurrent();
    expect(onEnded).not.toHaveBeenCalled();

    await player.resume();
    player.finishCurrent();
    expect(onEnded).toHaveBeenCalledTimes(1);

    const onEndedStopped = vi.fn();
    await player.play('/b.mp3', { onEnded: onEndedStopped });
    player.stop();
    player.finishCurrent();
    expect(onEndedStopped).not.toHaveBeenCalled();
  });
});
