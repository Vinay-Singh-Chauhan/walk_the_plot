import { RecordingAbortedError } from './errors.ts';
import type { AudioPlayOptions, AudioPlayer, ChimePlayOptions, ChimePlayer, RecordOptions, Recorder } from './types.ts';
import { MAX_RECORD_MS } from './webRecorder.ts';

export interface FakeRecorderCall {
  readonly maxMs: number;
  readonly requestedMaxMs: number;
  readonly silenceMs: number;
}

/**
 * In-memory Recorder fake for unit tests and desk demo mode.
 */
export class FakeRecorder implements Recorder {
  readonly calls: FakeRecorderCall[] = [];
  stopCount = 0;

  private nextBlob: Blob;
  private nextError: unknown = null;
  private pendingResolve: ((blob: Blob) => void) | null = null;
  private pendingReject: ((error: unknown) => void) | null = null;
  private pendingOnLevel: ((level: number) => void) | undefined;

  constructor(defaultBlob: Blob = new Blob(['fake-audio'], { type: 'audio/webm' })) {
    this.nextBlob = defaultBlob;
  }

  setNextBlob(blob: Blob): void {
    this.nextBlob = blob;
    this.nextError = null;
  }

  setNextError(error: unknown): void {
    this.nextError = error;
  }

  emitLevel(level: number): void {
    this.pendingOnLevel?.(Math.min(1, Math.max(0, level)));
  }

  finish(blob: Blob = this.nextBlob): void {
    if (!this.pendingResolve) {
      return;
    }
    const resolve = this.pendingResolve;
    this.clearPending();
    resolve(blob);
  }

  fail(error: unknown): void {
    if (!this.pendingReject) {
      return;
    }
    const reject = this.pendingReject;
    this.clearPending();
    reject(error);
  }

  record(options: RecordOptions): Promise<Blob> {
    if (options.signal?.aborted) {
      return Promise.reject(new RecordingAbortedError());
    }

    const clampedMaxMs =
      Number.isFinite(options.maxMs) && options.maxMs > 0 ? Math.min(options.maxMs, MAX_RECORD_MS) : MAX_RECORD_MS;
    this.calls.push({
      maxMs: clampedMaxMs,
      requestedMaxMs: options.maxMs,
      silenceMs: options.silenceMs,
    });

    if (this.nextError !== null) {
      const error = this.nextError;
      this.nextError = null;
      return Promise.reject(error);
    }

    return new Promise<Blob>((resolve, reject) => {
      const onAbort = () => {
        if (this.pendingReject === wrappedReject) {
          this.clearPending();
          reject(new RecordingAbortedError());
        }
      };

      const wrappedResolve = (blob: Blob) => {
        options.signal?.removeEventListener('abort', onAbort);
        resolve(blob);
      };

      const wrappedReject = (error: unknown) => {
        options.signal?.removeEventListener('abort', onAbort);
        reject(error);
      };

      this.pendingResolve = wrappedResolve;
      this.pendingReject = wrappedReject;
      this.pendingOnLevel = options.onLevel;

      options.signal?.addEventListener('abort', onAbort, { once: true });
    });
  }

  stop(): void {
    this.stopCount += 1;
    if (this.pendingResolve) {
      const resolve = this.pendingResolve;
      this.clearPending();
      resolve(this.nextBlob);
    }
  }

  private clearPending(): void {
    this.pendingResolve = null;
    this.pendingReject = null;
    this.pendingOnLevel = undefined;
  }
}

export interface FakeAudioPlayCall {
  readonly url: string;
  readonly options?: AudioPlayOptions;
}

/**
 * In-memory AudioPlayer fake for unit tests and desk demo mode.
 * Mirrors WebAudioPlayer's natural-completion rule for onEnded.
 */
export class FakeAudioPlayer implements AudioPlayer {
  readonly preloadedUrls: string[] = [];
  readonly playCalls: FakeAudioPlayCall[] = [];
  unlockCount = 0;
  pauseCount = 0;
  resumeCount = 0;
  stopCount = 0;
  disposeCount = 0;

  currentUrl: string | null = null;
  currentTime = 0;
  isPaused = false;
  isStopped = true;

  private activeOptions: AudioPlayOptions | undefined;

  async unlock(): Promise<void> {
    this.unlockCount += 1;
  }

  async preload(url: string): Promise<void> {
    if (!this.preloadedUrls.includes(url)) {
      this.preloadedUrls.push(url);
    }
  }

  async play(url: string, options?: AudioPlayOptions): Promise<void> {
    if (options?.signal?.aborted) {
      return;
    }
    this.playCalls.push({ url, options });
    this.currentUrl = url;
    this.currentTime = options?.resumeFrom !== undefined && options.resumeFrom > 0 ? options.resumeFrom : 0;
    this.isPaused = false;
    this.isStopped = false;
    this.activeOptions = options;
  }

  pause(): void {
    this.pauseCount += 1;
    if (!this.isStopped) {
      this.isPaused = true;
    }
  }

  async resume(): Promise<void> {
    this.resumeCount += 1;
    if (!this.isStopped && this.isPaused) {
      this.isPaused = false;
    }
  }

  stop(): void {
    this.stopCount += 1;
    this.isStopped = true;
    this.isPaused = false;
    this.currentTime = 0;
    this.currentUrl = null;
    this.activeOptions = undefined;
  }

  getCurrentTime(): number {
    return this.currentTime;
  }

  seek(seconds: number): void {
    this.currentTime = Number.isFinite(seconds) && seconds >= 0 ? seconds : 0;
  }

  dispose(): void {
    this.disposeCount += 1;
    this.stop();
  }

  /** Simulates natural playback completion. Ignored when paused or stopped. */
  finishCurrent(): void {
    if (this.isStopped || this.isPaused) {
      return;
    }
    const onEnded = this.activeOptions?.onEnded;
    this.isStopped = true;
    this.activeOptions = undefined;
    onEnded?.();
  }

  /** Simulates a playback error on the active track. */
  failCurrent(error: unknown): void {
    if (this.isStopped) {
      return;
    }
    const onError = this.activeOptions?.onError;
    this.isStopped = true;
    this.isPaused = false;
    this.activeOptions = undefined;
    onError?.(error);
  }
}

/**
 * In-memory ChimePlayer fake for unit tests and desk demo mode.
 */
export class FakeChimePlayer implements ChimePlayer {
  readonly playCalls: (ChimePlayOptions | undefined)[] = [];
  unlockCount = 0;
  stopCount = 0;
  disposeCount = 0;

  private pendingResolve: (() => void) | null = null;
  private pendingReject: ((error: unknown) => void) | null = null;
  private autoResolve = true;

  setManualMode(manual: boolean): void {
    this.autoResolve = !manual;
  }

  async unlock(): Promise<void> {
    this.unlockCount += 1;
  }

  playChime(options?: ChimePlayOptions): Promise<void> {
    if (options?.signal?.aborted) {
      return Promise.reject(new RecordingAbortedError('Chime playback was aborted'));
    }
    this.playCalls.push(options);
    if (this.autoResolve) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        if (this.pendingReject === wrappedReject) {
          this.pendingResolve = null;
          this.pendingReject = null;
          reject(new RecordingAbortedError('Chime playback was aborted'));
        }
      };
      const wrappedResolve = () => {
        options?.signal?.removeEventListener('abort', onAbort);
        resolve();
      };
      const wrappedReject = (error: unknown) => {
        options?.signal?.removeEventListener('abort', onAbort);
        reject(error);
      };
      this.pendingResolve = wrappedResolve;
      this.pendingReject = wrappedReject;
      options?.signal?.addEventListener('abort', onAbort, { once: true });
    });
  }

  finishCurrent(): void {
    if (!this.pendingResolve) {
      return;
    }
    const resolve = this.pendingResolve;
    this.pendingResolve = null;
    this.pendingReject = null;
    resolve();
  }

  stop(): void {
    this.stopCount += 1;
    this.finishCurrent();
  }

  dispose(): void {
    this.disposeCount += 1;
    this.stop();
  }
}
