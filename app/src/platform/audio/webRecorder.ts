import { MicPermissionDeniedError, RecorderUnsupportedError, RecordingAbortedError } from './errors.ts';
import { pickSupportedMimeType, type MimeTypeSupportCheck } from './mimeType.ts';
import type {
  AnalyserNodeLike,
  AudioContextLike,
  AudioNodeLike,
  FrameScheduler,
  MediaRecorderLike,
  MediaStreamLike,
  RecordOptions,
  Recorder,
  RecorderAccessResult,
  TimerScheduler,
} from './types.ts';

/** Hard upper bound for any spoken answer recording (requirement S3). */
export const MAX_RECORD_MS = 12_000;

/** Initial window before silence auto-stop can trigger. */
export const DEFAULT_INITIAL_GRACE_MS = 2_000;

/** Default trailing silence window before auto-stop. */
export const DEFAULT_SILENCE_MS = 1_500;

/** Default normalized RMS threshold (0..1) above which input counts as voice. */
export const DEFAULT_SILENCE_THRESHOLD = 0.02;

export interface WebRecorderOptions {
  /** Initial silence grace period in ms (default 2000). */
  readonly initialGraceMs?: number;
  /** Normalized RMS threshold in [0, 1] for voice activity (default 0.02). */
  readonly silenceThreshold?: number;
  /** Analyser FFT size (power of 2, default 256). */
  readonly fftSize?: number;
  /** Injectable getUserMedia factory for tests. */
  readonly getUserMedia?: ((constraints: MediaStreamConstraints) => Promise<MediaStreamLike>) | null;
  /** Injectable MediaRecorder factory for tests. */
  readonly createMediaRecorder?:
    ((stream: MediaStreamLike, options?: MediaRecorderOptions) => MediaRecorderLike) | null;
  /** Injectable MediaRecorder.isTypeSupported probe for tests. */
  readonly isTypeSupported?: MimeTypeSupportCheck | null;
  /** Injectable AudioContext factory for tests. */
  readonly createAudioContext?: (() => AudioContextLike) | null;
  /** Monotonic clock function in ms. */
  readonly now?: () => number;
  /** Injectable timeout scheduler for tests. */
  readonly timers?: TimerScheduler;
  /** Injectable animation-frame scheduler for tests. */
  readonly frames?: FrameScheduler;
}

interface ActiveSession {
  stop: () => void;
  abort: () => void;
}

function defaultNow(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function defaultTimers(): TimerScheduler {
  return {
    setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
    clearTimeout: (handle) => globalThis.clearTimeout(handle),
  };
}

function defaultFrames(): FrameScheduler {
  if (typeof globalThis.requestAnimationFrame === 'function' && typeof globalThis.cancelAnimationFrame === 'function') {
    return {
      requestAnimationFrame: (callback) => globalThis.requestAnimationFrame(callback),
      cancelAnimationFrame: (handle) => globalThis.cancelAnimationFrame(handle),
    };
  }
  return {
    requestAnimationFrame: (callback) => Number(globalThis.setTimeout(callback, 50)),
    cancelAnimationFrame: (handle) => globalThis.clearTimeout(handle as unknown as ReturnType<typeof setTimeout>),
  };
}

function defaultGetUserMedia(): ((constraints: MediaStreamConstraints) => Promise<MediaStreamLike>) | null {
  if (typeof navigator === 'undefined' || typeof navigator.mediaDevices?.getUserMedia !== 'function') {
    return null;
  }
  return (constraints) => navigator.mediaDevices.getUserMedia(constraints);
}

function defaultIsTypeSupported(): MimeTypeSupportCheck | null {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return null;
  }
  return (mimeType) => MediaRecorder.isTypeSupported(mimeType);
}

function defaultCreateMediaRecorder():
  ((stream: MediaStreamLike, options?: MediaRecorderOptions) => MediaRecorderLike) | null {
  if (typeof MediaRecorder === 'undefined') {
    return null;
  }
  return (stream, options) => new MediaRecorder(stream as MediaStream, options) as unknown as MediaRecorderLike;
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

function stopStreamTracks(stream: MediaStreamLike | null): void {
  if (!stream) {
    return;
  }
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Best-effort cleanup.
    }
  }
}

function isPermissionDeniedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const candidate = error as { name?: unknown };
  return (
    candidate.name === 'NotAllowedError' ||
    candidate.name === 'PermissionDeniedError' ||
    candidate.name === 'SecurityError'
  );
}

/**
 * Computes normalized RMS amplitude in [0, 1] from unsigned 8-bit time-domain samples.
 */
export function computeRmsLevel(samples: Uint8Array): number {
  if (samples.length === 0) {
    return 0;
  }
  let sumSquares = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const centered = (samples[i] - 128) / 128;
    sumSquares += centered * centered;
  }
  return Math.min(1, Math.max(0, Math.sqrt(sumSquares / samples.length)));
}

function clampMaxMs(requested: number): number {
  if (!Number.isFinite(requested) || requested <= 0) {
    return MAX_RECORD_MS;
  }
  return Math.min(requested, MAX_RECORD_MS);
}

function normalizeSilenceMs(requested: number): number {
  if (!Number.isFinite(requested) || requested <= 0) {
    return DEFAULT_SILENCE_MS;
  }
  return requested;
}

/**
 * Browser/WebView Recorder adapter backed by MediaRecorder and WebAudio AnalyserNode.
 * - Negotiates WebM/Opus -> WebM -> MP4 -> OGG/Opus -> OGG -> ''.
 * - Reports RMS voice level (0..1) via onLevel.
 * - Auto-stops after initialGraceMs + silenceMs of trailing silence.
 * - Enforces a strict 12000 ms hard cap regardless of requested maxMs.
 * - Always releases tracks, timers, rAF handles, and analyser nodes on exit.
 */
export class WebRecorder implements Recorder {
  private readonly initialGraceMs: number;
  private readonly silenceThreshold: number;
  private readonly fftSize: number;
  private readonly getUserMedia: ((constraints: MediaStreamConstraints) => Promise<MediaStreamLike>) | null;
  private readonly createMediaRecorder:
    ((stream: MediaStreamLike, options?: MediaRecorderOptions) => MediaRecorderLike) | null;
  private readonly isTypeSupported: MimeTypeSupportCheck | null;
  private readonly createAudioContext: (() => AudioContextLike) | null;
  private readonly now: () => number;
  private readonly timers: TimerScheduler;
  private readonly frames: FrameScheduler;

  private audioContext: AudioContextLike | null = null;
  private activeSession: ActiveSession | null = null;

  constructor(options?: WebRecorderOptions) {
    const grace = options?.initialGraceMs;
    this.initialGraceMs =
      grace !== undefined && Number.isFinite(grace) && grace >= 0 ? grace : DEFAULT_INITIAL_GRACE_MS;

    const threshold = options?.silenceThreshold;
    this.silenceThreshold =
      threshold !== undefined && Number.isFinite(threshold) && threshold >= 0 && threshold <= 1
        ? threshold
        : DEFAULT_SILENCE_THRESHOLD;

    const fft = options?.fftSize;
    this.fftSize = fft !== undefined && Number.isFinite(fft) && fft >= 32 ? fft : 256;

    this.getUserMedia = options && 'getUserMedia' in options ? (options.getUserMedia ?? null) : defaultGetUserMedia();
    this.createMediaRecorder =
      options && 'createMediaRecorder' in options
        ? (options.createMediaRecorder ?? null)
        : defaultCreateMediaRecorder();
    this.isTypeSupported =
      options && 'isTypeSupported' in options ? (options.isTypeSupported ?? null) : defaultIsTypeSupported();
    this.createAudioContext =
      options && 'createAudioContext' in options ? (options.createAudioContext ?? null) : defaultCreateAudioContext();
    this.now = options?.now ?? defaultNow;
    this.timers = options?.timers ?? defaultTimers();
    this.frames = options?.frames ?? defaultFrames();
  }

  /**
   * Requests microphone permission from a user gesture and immediately releases tracks.
   */
  async requestAccess(): Promise<RecorderAccessResult> {
    if (!this.getUserMedia || !this.createMediaRecorder) {
      return 'denied';
    }
    try {
      const stream = await this.getUserMedia({ audio: true });
      stopStreamTracks(stream);
      return 'granted';
    } catch {
      return 'denied';
    }
  }

  /**
   * Creates or resumes the AudioContext from a user gesture so metering works smoothly.
   */
  async unlockAudio(): Promise<void> {
    const ctx = this.ensureAudioContext();
    if (!ctx || ctx.state !== 'suspended') {
      return;
    }
    try {
      await ctx.resume();
    } catch {
      // Best-effort unlock; recording still proceeds without analyser metering if resume fails.
    }
  }

  async record(options: RecordOptions): Promise<Blob> {
    if (options.signal?.aborted) {
      throw new RecordingAbortedError();
    }

    if (!this.getUserMedia || !this.createMediaRecorder) {
      throw new RecorderUnsupportedError();
    }

    if (this.activeSession) {
      this.activeSession.stop();
    }

    const maxMs = clampMaxMs(options.maxMs);
    const silenceMs = normalizeSilenceMs(options.silenceMs);
    const selectedMimeType = pickSupportedMimeType(this.isTypeSupported);

    let stream: MediaStreamLike;
    try {
      stream = await this.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        throw new MicPermissionDeniedError('Microphone permission denied', error);
      }
      throw new RecorderUnsupportedError('Could not open microphone stream', error);
    }

    if (options.signal?.aborted) {
      stopStreamTracks(stream);
      throw new RecordingAbortedError();
    }

    let mediaRecorder: MediaRecorderLike;
    try {
      mediaRecorder = selectedMimeType
        ? this.createMediaRecorder(stream, { mimeType: selectedMimeType })
        : this.createMediaRecorder(stream);
    } catch (error) {
      stopStreamTracks(stream);
      throw new RecorderUnsupportedError('Failed to initialize MediaRecorder', error);
    }

    let sourceNode: AudioNodeLike | null = null;
    let analyser: AnalyserNodeLike | null = null;
    let sampleBuffer: Uint8Array<ArrayBuffer> | null = null;

    const ctx = this.ensureAudioContext();
    if (ctx && typeof ctx.createMediaStreamSource === 'function' && typeof ctx.createAnalyser === 'function') {
      try {
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {
            // Metering falls back silently if resume is blocked.
          });
        }
        sourceNode = ctx.createMediaStreamSource(stream);
        analyser = ctx.createAnalyser();
        analyser.fftSize = this.fftSize;
        sourceNode.connect(analyser);
        sampleBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      } catch {
        sourceNode = null;
        analyser = null;
        sampleBuffer = null;
      }
    }

    return new Promise<Blob>((resolve, reject) => {
      const chunks: Blob[] = [];
      let settled = false;
      let aborted = false;
      let maxTimer: ReturnType<typeof setTimeout> | null = null;
      let rafHandle: number | null = null;

      const startTime = this.now();
      let lastVoiceAt = startTime + this.initialGraceMs;

      const cleanup = () => {
        if (maxTimer !== null) {
          this.timers.clearTimeout(maxTimer);
          maxTimer = null;
        }
        if (rafHandle !== null) {
          this.frames.cancelAnimationFrame(rafHandle);
          rafHandle = null;
        }
        if (options.signal) {
          options.signal.removeEventListener('abort', onAbort);
        }
        try {
          sourceNode?.disconnect();
        } catch {
          // Best-effort cleanup.
        }
        try {
          analyser?.disconnect();
        } catch {
          // Best-effort cleanup.
        }
        mediaRecorder.ondataavailable = null;
        mediaRecorder.onstop = null;
        mediaRecorder.onerror = null;
        stopStreamTracks(stream);
        if (this.activeSession === session) {
          this.activeSession = null;
        }
      };

      const finishResolve = () => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        const blobType = mediaRecorder.mimeType || selectedMimeType || '';
        resolve(new Blob(chunks, blobType ? { type: blobType } : undefined));
      };

      const finishReject = (error: unknown) => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        reject(error);
      };

      const requestStop = () => {
        if (settled) {
          return;
        }
        if (mediaRecorder.state === 'inactive') {
          if (aborted) {
            finishReject(new RecordingAbortedError());
          } else {
            finishResolve();
          }
          return;
        }
        try {
          mediaRecorder.stop();
        } catch (error) {
          if (aborted) {
            finishReject(new RecordingAbortedError());
          } else {
            finishReject(error);
          }
        }
      };

      const onAbort = () => {
        if (settled) {
          return;
        }
        aborted = true;
        chunks.length = 0;
        requestStop();
      };

      const session: ActiveSession = {
        stop: requestStop,
        abort: onAbort,
      };
      this.activeSession = session;

      mediaRecorder.ondataavailable = (event) => {
        if (aborted || settled) {
          return;
        }
        if (event.data && event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        if (aborted) {
          finishReject(new RecordingAbortedError());
        } else {
          finishResolve();
        }
      };

      mediaRecorder.onerror = (event) => {
        if (aborted) {
          finishReject(new RecordingAbortedError());
        } else {
          finishReject(event.error ?? new RecorderUnsupportedError('MediaRecorder error during capture'));
        }
      };

      if (options.signal) {
        options.signal.addEventListener('abort', onAbort, { once: true });
      }

      const tickMeter = () => {
        if (settled || aborted) {
          return;
        }
        const currentTime = this.now();

        if (analyser && sampleBuffer) {
          analyser.getByteTimeDomainData(sampleBuffer);
          const level = computeRmsLevel(sampleBuffer);
          options.onLevel?.(level);
          if (level >= this.silenceThreshold) {
            lastVoiceAt = Math.max(lastVoiceAt, currentTime);
          }
        }

        const elapsedMs = currentTime - startTime;
        const silentForMs = currentTime - lastVoiceAt;
        if (analyser && elapsedMs >= this.initialGraceMs && silentForMs >= silenceMs) {
          requestStop();
          return;
        }

        if (elapsedMs >= maxMs) {
          requestStop();
          return;
        }

        rafHandle = this.frames.requestAnimationFrame(tickMeter);
      };

      maxTimer = this.timers.setTimeout(() => {
        requestStop();
      }, maxMs);

      try {
        mediaRecorder.start();
      } catch (error) {
        finishReject(new RecorderUnsupportedError('Failed to start MediaRecorder', error));
        return;
      }

      if (analyser && sampleBuffer) {
        rafHandle = this.frames.requestAnimationFrame(tickMeter);
      }
    });
  }

  stop(): void {
    this.activeSession?.stop();
  }

  dispose(): void {
    if (this.activeSession) {
      this.activeSession.abort();
    }
    if (this.audioContext && typeof this.audioContext.close === 'function') {
      void this.audioContext.close().catch(() => {
        // Ignore close errors during teardown.
      });
    }
    this.audioContext = null;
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
