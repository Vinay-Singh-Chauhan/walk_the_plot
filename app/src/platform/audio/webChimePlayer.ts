import { AudioPlaybackError, RecordingAbortedError } from './errors.ts';
import type {
  AudioContextLike,
  AudioElementLike,
  ChimePlayOptions,
  ChimePlayer,
  OscillatorNodeLike,
  RecordOptions,
  Recorder,
  TimerScheduler,
} from './types.ts';

const DEFAULT_SYNTH_DURATION_SECONDS = 0.24;
const DEFAULT_SYNTH_START_HZ = 660;
const DEFAULT_SYNTH_END_HZ = 880;
const DEFAULT_SYNTH_VOLUME = 0.2;

export interface WebChimePlayerOptions {
  /** Default chime URL when playChime() is called without an explicit URL. */
  readonly defaultUrl?: string;
  /** Injectable AudioContext factory for synthesized fallback chime and unlock. */
  readonly createAudioContext?: (() => AudioContextLike) | null;
  /** Injectable audio element factory for URL chimes. */
  readonly createAudioElement?: ((url?: string) => AudioElementLike) | null;
  /** Injectable timeout scheduler for tests. */
  readonly timers?: TimerScheduler;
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

function defaultCreateAudioElement(): ((url?: string) => AudioElementLike) | null {
  if (typeof Audio === 'undefined') {
    return null;
  }
  return (url) => {
    const element = url ? new Audio(url) : new Audio();
    return element as unknown as AudioElementLike;
  };
}

function defaultTimers(): TimerScheduler {
  return {
    setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
    clearTimeout: (handle) => globalThis.clearTimeout(handle),
  };
}

function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) {
    return DEFAULT_SYNTH_VOLUME;
  }
  return Math.min(1, Math.max(0, volume));
}

/**
 * Plays a gentle pre-recording chime from an optional URL, falling back to a soft
 * synthesized WebAudio tone so the cue works offline or before pack SFX load.
 */
export class WebChimePlayer implements ChimePlayer {
  private readonly defaultUrl?: string;
  private readonly createAudioContext: (() => AudioContextLike) | null;
  private readonly createAudioElement: ((url?: string) => AudioElementLike) | null;
  private readonly timers: TimerScheduler;

  private audioContext: AudioContextLike | null = null;
  private activeStop: (() => void) | null = null;
  private disposed = false;

  constructor(options?: WebChimePlayerOptions) {
    this.defaultUrl = options?.defaultUrl;
    this.createAudioContext =
      options && 'createAudioContext' in options ? (options.createAudioContext ?? null) : defaultCreateAudioContext();
    this.createAudioElement =
      options && 'createAudioElement' in options ? (options.createAudioElement ?? null) : defaultCreateAudioElement();
    this.timers = options?.timers ?? defaultTimers();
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
      // Best-effort unlock.
    }
  }

  async playChime(options?: ChimePlayOptions): Promise<void> {
    if (this.disposed) {
      return;
    }
    if (options?.signal?.aborted) {
      throw new RecordingAbortedError('Chime playback was aborted');
    }

    this.stop();

    const url = options?.url ?? this.defaultUrl;
    const volume = clampVolume(options?.volume ?? DEFAULT_SYNTH_VOLUME);

    if (url && this.createAudioElement) {
      try {
        await this.playUrl(url, volume, options?.signal);
        return;
      } catch (error) {
        if (options?.signal?.aborted || error instanceof RecordingAbortedError) {
          throw error instanceof RecordingAbortedError
            ? error
            : new RecordingAbortedError('Chime playback was aborted');
        }
        // Fall back to synthesized WebAudio chime if the asset cannot play.
      }
    }

    await this.playSynthesized(volume, options?.signal);
  }

  stop(): void {
    if (this.activeStop) {
      const stopFn = this.activeStop;
      this.activeStop = null;
      stopFn();
    }
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.stop();
    if (this.audioContext && typeof this.audioContext.close === 'function') {
      void this.audioContext.close().catch(() => {
        // Ignore close errors during teardown.
      });
    }
    this.audioContext = null;
  }

  private async playUrl(url: string, volume: number, signal?: AbortSignal): Promise<void> {
    const createElement = this.createAudioElement;
    if (!createElement) {
      throw new AudioPlaybackError('No audio element factory available');
    }

    const element = createElement(url);
    element.preload = 'auto';
    element.src = url;
    element.volume = volume;

    return new Promise<void>((resolve, reject) => {
      let settled = false;

      const cleanup = () => {
        element.removeEventListener('ended', onEnded);
        element.removeEventListener('error', onError);
        signal?.removeEventListener('abort', onAbort);
        if (this.activeStop === stopSelf) {
          this.activeStop = null;
        }
      };

      const stopSelf = () => {
        if (settled) {
          return;
        }
        settled = true;
        try {
          element.pause();
        } catch {
          // Best-effort cleanup.
        }
        cleanup();
        resolve();
      };

      const onEnded = () => {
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
        reject(new AudioPlaybackError(`Chime URL failed to play: ${url}`));
      };

      const onAbort = () => {
        if (settled) {
          return;
        }
        settled = true;
        try {
          element.pause();
        } catch {
          // Best-effort cleanup.
        }
        cleanup();
        reject(new RecordingAbortedError('Chime playback was aborted'));
      };

      this.activeStop = stopSelf;
      element.addEventListener('ended', onEnded);
      element.addEventListener('error', onError);
      signal?.addEventListener('abort', onAbort, { once: true });

      Promise.resolve(element.play()).catch((cause) => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        reject(new AudioPlaybackError(`Chime URL failed to start: ${url}`, cause));
      });
    });
  }

  private async playSynthesized(volume: number, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      throw new RecordingAbortedError('Chime playback was aborted');
    }

    const ctx = this.ensureAudioContext();
    if (!ctx || typeof ctx.createOscillator !== 'function' || typeof ctx.createGain !== 'function') {
      return;
    }

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }

    if (signal?.aborted) {
      throw new RecordingAbortedError('Chime playback was aborted');
    }

    const oscillator: OscillatorNodeLike = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    const duration = DEFAULT_SYNTH_DURATION_SECONDS;

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(DEFAULT_SYNTH_START_HZ, now);
    oscillator.frequency.exponentialRampToValueAtTime(DEFAULT_SYNTH_END_HZ, now + duration * 0.55);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.001, volume), now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscillator.connect(gain);
    gain.connect(ctx.destination);

    return new Promise<void>((resolve, reject) => {
      let settled = false;
      let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

      const cleanup = () => {
        if (fallbackTimer !== null) {
          this.timers.clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        oscillator.onended = null;
        signal?.removeEventListener('abort', onAbort);
        try {
          oscillator.disconnect();
        } catch {
          // Best-effort cleanup.
        }
        try {
          gain.disconnect();
        } catch {
          // Best-effort cleanup.
        }
        if (this.activeStop === stopSelf) {
          this.activeStop = null;
        }
      };

      const stopSelf = () => {
        if (settled) {
          return;
        }
        settled = true;
        try {
          oscillator.stop();
        } catch {
          // Already stopped.
        }
        cleanup();
        resolve();
      };

      const onAbort = () => {
        if (settled) {
          return;
        }
        settled = true;
        try {
          oscillator.stop();
        } catch {
          // Already stopped.
        }
        cleanup();
        reject(new RecordingAbortedError('Chime playback was aborted'));
      };

      this.activeStop = stopSelf;
      oscillator.onended = () => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        resolve();
      };
      signal?.addEventListener('abort', onAbort, { once: true });

      fallbackTimer = this.timers.setTimeout(
        () => {
          if (!settled) {
            settled = true;
            cleanup();
            resolve();
          }
        },
        Math.ceil(duration * 1000) + 60,
      );

      try {
        oscillator.start(now);
        oscillator.stop(now + duration);
      } catch {
        if (!settled) {
          settled = true;
          cleanup();
          resolve();
        }
      }
    });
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

export interface RecordAfterChimeParams {
  readonly chimePlayer: ChimePlayer;
  readonly recorder: Recorder;
  readonly recordOptions: RecordOptions;
  readonly chimeOptions?: ChimePlayOptions;
}

/**
 * Plays the chime and opens the microphone strictly AFTER the chime finishes (requirement S2).
 * If the caller aborts before or during the chime, recording is never started.
 */
export async function recordAfterChime(params: RecordAfterChimeParams): Promise<Blob> {
  const { chimePlayer, recorder, recordOptions, chimeOptions } = params;
  const signal = recordOptions.signal;

  if (signal?.aborted) {
    throw new RecordingAbortedError();
  }

  await chimePlayer.playChime({
    ...chimeOptions,
    signal: chimeOptions?.signal ?? signal,
  });

  if (signal?.aborted || chimeOptions?.signal?.aborted) {
    throw new RecordingAbortedError();
  }

  return recorder.record(recordOptions);
}
