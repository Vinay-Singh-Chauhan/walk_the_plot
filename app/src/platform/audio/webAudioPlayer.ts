import { AudioPlaybackError } from './errors.ts';
import type { AudioContextLike, AudioElementLike, AudioPlayOptions, AudioPlayer } from './types.ts';

export interface WebAudioPlayerOptions {
  /** Injectable audio element factory for tests. */
  readonly createAudioElement?: ((url?: string) => AudioElementLike) | null;
  /** Injectable AudioContext factory for gesture unlock. */
  readonly createAudioContext?: (() => AudioContextLike) | null;
}

function defaultCreateAudioElement(): ((url?: string) => AudioElementLike) | null {
  if (typeof Audio === 'undefined') {
    return null;
  }
  return (url) => {
    const element = url ? new Audio(url) : new Audio();
    return element as unknown as AudioElementLike;
  };
}

function defaultCreateAudioContext(): (() => AudioContextLike) | null {
  if (typeof globalThis === 'undefined') {
    return null;
  }
  const ctor =
    (globalThis as unknown as { AudioContext?: new () => AudioContextLike }).AudioContext ??
    (globalThis as unknown as { webkitAudioContext?: new () => AudioContextLike }).webkitAudioContext;
  if (typeof ctor !== 'function') {
    return null;
  }
  return () => new ctor();
}

function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) {
    return 1;
  }
  return Math.min(1, Math.max(0, volume));
}

function safeSetCurrentTime(element: AudioElementLike, seconds: number): void {
  const target = Number.isFinite(seconds) && seconds >= 0 ? seconds : 0;
  try {
    element.currentTime = target;
  } catch {
    // Some browsers throw if metadata has not loaded yet; callers retry on loadedmetadata.
  }
}

/**
 * HTMLAudioElement-backed AudioPlayer adapter.
 * Structurally compatible with StoryPlayer's AudioPort.
 * Guarantees onEnded fires at most once and ONLY on natural completion —
 * never on pause(), stop(), seek(), or dispose().
 */
export class WebAudioPlayer implements AudioPlayer {
  private readonly createAudioElement: ((url?: string) => AudioElementLike) | null;
  private readonly createAudioContext: (() => AudioContextLike) | null;

  private readonly preloaded = new Map<string, AudioElementLike>();
  private audioContext: AudioContextLike | null = null;
  private activeElement: AudioElementLike | null = null;
  private activeSessionId = 0;
  private isPaused = false;
  private isStopped = true;
  private detachActiveListeners: (() => void) | null = null;
  private disposed = false;

  constructor(options?: WebAudioPlayerOptions) {
    this.createAudioElement =
      options && 'createAudioElement' in options ? (options.createAudioElement ?? null) : defaultCreateAudioElement();
    this.createAudioContext =
      options && 'createAudioContext' in options ? (options.createAudioContext ?? null) : defaultCreateAudioContext();
  }

  async unlock(): Promise<void> {
    if (this.disposed) {
      return;
    }
    const ctx = this.ensureAudioContext();
    if (!ctx || ctx.state !== 'suspended') {
      return;
    }
    try {
      await ctx.resume();
    } catch {
      // Best-effort unlock from user gesture.
    }
  }

  async preload(url: string): Promise<void> {
    if (this.disposed || !url || !this.createAudioElement) {
      return;
    }
    if (this.preloaded.has(url)) {
      return;
    }

    const element = this.createAudioElement(url);
    element.preload = 'auto';
    element.src = url;
    this.preloaded.set(url, element);

    if (element.readyState >= 2) {
      return;
    }

    await new Promise<void>((resolve, reject) => {
      let settled = false;

      const cleanup = () => {
        element.removeEventListener('canplay', onReady);
        element.removeEventListener('canplaythrough', onReady);
        element.removeEventListener('loadeddata', onReady);
        element.removeEventListener('error', onError);
      };

      const onReady = () => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        resolve();
      };

      const onError = () => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        this.preloaded.delete(url);
        reject(new AudioPlaybackError(`Failed to preload audio: ${url}`));
      };

      element.addEventListener('canplay', onReady);
      element.addEventListener('canplaythrough', onReady);
      element.addEventListener('loadeddata', onReady);
      element.addEventListener('error', onError);

      try {
        element.load();
      } catch (error) {
        if (!settled) {
          settled = true;
          cleanup();
          this.preloaded.delete(url);
          reject(new AudioPlaybackError(`Failed to load audio: ${url}`, error));
        }
      }
    });
  }

  async play(url: string, options?: AudioPlayOptions): Promise<void> {
    if (this.disposed) {
      return;
    }

    this.cancelActiveSession();

    if (options?.signal?.aborted) {
      return;
    }

    if (!this.createAudioElement) {
      const error = new AudioPlaybackError('Audio playback is not supported in this environment');
      options?.onError?.(error);
      throw error;
    }

    this.activeSessionId += 1;
    const sessionId = this.activeSessionId;

    const cached = this.preloaded.get(url);
    const element = cached ?? this.createAudioElement(url);
    if (!cached) {
      element.preload = 'auto';
      element.src = url;
    }

    if (options?.volume !== undefined) {
      element.volume = clampVolume(options.volume);
    }

    const startAt = options?.resumeFrom !== undefined ? options.resumeFrom : 0;
    safeSetCurrentTime(element, startAt);

    this.activeElement = element;
    this.isPaused = false;
    this.isStopped = false;

    let endedFired = false;
    let errorFired = false;

    const notifyError = (error: unknown) => {
      if (sessionId !== this.activeSessionId || errorFired) {
        return;
      }
      errorFired = true;
      this.cleanupListeners();
      this.isStopped = true;
      this.isPaused = false;
      options?.onError?.(error);
    };

    const onEnded = () => {
      if (sessionId !== this.activeSessionId || endedFired || this.isPaused || this.isStopped) {
        return;
      }
      endedFired = true;
      this.cleanupListeners();
      this.isStopped = true;
      this.isPaused = false;
      options?.onEnded?.();
    };

    const onError = () => {
      notifyError(new AudioPlaybackError(`Audio playback failed for ${url}`));
    };

    const onLoadedMetadata = () => {
      if (sessionId !== this.activeSessionId || startAt <= 0) {
        return;
      }
      if (element.currentTime < startAt - 0.05) {
        safeSetCurrentTime(element, startAt);
      }
    };

    const onAbort = () => {
      if (sessionId === this.activeSessionId) {
        this.stop();
      }
    };

    element.addEventListener('ended', onEnded);
    element.addEventListener('error', onError);
    if (startAt > 0) {
      element.addEventListener('loadedmetadata', onLoadedMetadata);
    }
    if (options?.signal) {
      options.signal.addEventListener('abort', onAbort, { once: true });
    }

    this.detachActiveListeners = () => {
      element.removeEventListener('ended', onEnded);
      element.removeEventListener('error', onError);
      element.removeEventListener('loadedmetadata', onLoadedMetadata);
      if (options?.signal) {
        options.signal.removeEventListener('abort', onAbort);
      }
    };

    try {
      await element.play();
    } catch (cause) {
      if (sessionId !== this.activeSessionId) {
        return;
      }
      const error =
        cause instanceof AudioPlaybackError ? cause : new AudioPlaybackError(`Could not play ${url}`, cause);
      notifyError(error);
      throw error;
    }
  }

  pause(): void {
    if (!this.activeElement || this.isStopped || this.isPaused) {
      return;
    }
    this.isPaused = true;
    try {
      this.activeElement.pause();
    } catch {
      // Ignore pause errors during teardown.
    }
  }

  async resume(): Promise<void> {
    if (this.disposed || !this.activeElement || this.isStopped || !this.isPaused) {
      return;
    }
    const sessionId = this.activeSessionId;
    this.isPaused = false;
    try {
      await this.activeElement.play();
    } catch (cause) {
      if (sessionId !== this.activeSessionId) {
        return;
      }
      this.isPaused = true;
      throw cause instanceof AudioPlaybackError ? cause : new AudioPlaybackError('Could not resume audio', cause);
    }
  }

  stop(): void {
    this.cancelActiveSession();
  }

  getCurrentTime(): number {
    if (!this.activeElement) {
      return 0;
    }
    const current = this.activeElement.currentTime;
    return Number.isFinite(current) && current >= 0 ? current : 0;
  }

  seek(seconds: number): void {
    if (!this.activeElement) {
      return;
    }
    safeSetCurrentTime(this.activeElement, seconds);
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.cancelActiveSession();
    this.preloaded.clear();
    if (this.audioContext && typeof this.audioContext.close === 'function') {
      void this.audioContext.close().catch(() => {
        // Ignore close errors on teardown.
      });
    }
    this.audioContext = null;
  }

  private cancelActiveSession(): void {
    this.activeSessionId += 1;
    this.isStopped = true;
    this.isPaused = false;
    this.cleanupListeners();
    if (this.activeElement) {
      try {
        this.activeElement.pause();
      } catch {
        // Best-effort pause.
      }
      safeSetCurrentTime(this.activeElement, 0);
      this.activeElement = null;
    }
  }

  private cleanupListeners(): void {
    if (this.detachActiveListeners) {
      this.detachActiveListeners();
      this.detachActiveListeners = null;
    }
  }

  private ensureAudioContext(): AudioContextLike | null {
    if (this.audioContext) {
      return this.audioContext;
    }
    if (!this.createAudioContext) {
      return null;
    }
    try {
      this.audioContext = this.createAudioContext();
      return this.audioContext;
    } catch {
      return null;
    }
  }
}
