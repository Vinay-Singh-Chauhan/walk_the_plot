import type { Recorder } from '../platform/audio/types.ts';

export const DEMO_RECORDER_MAX_MS = 12_000;
export const DEFAULT_DEMO_RECORD_DURATION_MS = 1800;
export const DEFAULT_DEMO_LEVEL_INTERVAL_MS = 60;
export const DEFAULT_DEMO_AUDIO_MIME_TYPE = 'audio/wav';

export interface DemoRecorderTimers {
  setTimeout(callback: () => void, ms: number): ReturnType<typeof setTimeout>;
  clearTimeout(handle: ReturnType<typeof setTimeout>): void;
  setInterval(callback: () => void, ms: number): ReturnType<typeof setInterval>;
  clearInterval(handle: ReturnType<typeof setInterval>): void;
}

export interface DemoRecorderOptions {
  readonly durationMs?: number;
  readonly levelIntervalMs?: number;
  readonly mimeType?: string;
  readonly createBlob?: () => Blob;
  readonly timers?: DemoRecorderTimers;
}

interface ActiveSession {
  finish: () => void;
  abort: () => void;
}

const DEFAULT_TIMERS: DemoRecorderTimers = {
  setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
  clearTimeout: (handle) => globalThis.clearTimeout(handle),
  setInterval: (callback, ms) => globalThis.setInterval(callback, ms),
  clearInterval: (handle) => globalThis.clearInterval(handle),
};

function createAbortError(): Error {
  if (typeof DOMException === 'function') {
    return new DOMException('Recording aborted', 'AbortError');
  }
  const error = new Error('Recording aborted');
  error.name = 'AbortError';
  return error;
}

/**
 * Generates a small valid 8 kHz mono 8-bit PCM RIFF/WAVE Blob without touching
 * the microphone or any browser media API.
 */
export function createSyntheticWavBlob(durationMs = 120, mimeType = DEFAULT_DEMO_AUDIO_MIME_TYPE): Blob {
  const sampleRate = 8000;
  const sampleCount = Math.max(1, Math.round((sampleRate * durationMs) / 1000));
  const buffer = new ArrayBuffer(44 + sampleCount);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, value: string): void => {
    for (let i = 0; i < value.length; i += 1) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + sampleCount, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  writeAscii(36, 'data');
  view.setUint32(40, sampleCount, true);

  const pcm = new Uint8Array(buffer, 44);
  for (let i = 0; i < sampleCount; i += 1) {
    const t = i / sampleRate;
    const sample = Math.round(128 + 12 * Math.sin(2 * Math.PI * 220 * t));
    pcm[i] = Math.max(0, Math.min(255, sample));
  }

  return new Blob([buffer], { type: mimeType });
}

function syntheticVoiceLevel(progress: number): number {
  const clamped = Math.max(0, Math.min(1, progress));
  const envelope = Math.sin(clamped * Math.PI);
  const wave = 0.55 + 0.3 * Math.sin(clamped * Math.PI * 6) + 0.15 * Math.cos(clamped * Math.PI * 11);
  return Math.max(0, Math.min(1, envelope * wave));
}

/**
 * Desk-demo Recorder that requires zero microphone permission.
 * Pulses normalized [0, 1] voice levels so the VoiceRibbon animates naturally,
 * resolves with a synthetic Blob, and supports immediate stop() and AbortSignal.
 */
export class DemoRecorder implements Recorder {
  private readonly durationMs: number;
  private readonly levelIntervalMs: number;
  private readonly mimeType: string;
  private readonly createBlob: () => Blob;
  private readonly timers: DemoRecorderTimers;
  private active: ActiveSession | null = null;

  constructor(options: DemoRecorderOptions = {}) {
    this.durationMs = Math.max(1, options.durationMs ?? DEFAULT_DEMO_RECORD_DURATION_MS);
    this.levelIntervalMs = Math.max(10, options.levelIntervalMs ?? DEFAULT_DEMO_LEVEL_INTERVAL_MS);
    this.mimeType = options.mimeType ?? DEFAULT_DEMO_AUDIO_MIME_TYPE;
    this.createBlob = options.createBlob ?? (() => createSyntheticWavBlob(120, this.mimeType));
    this.timers = options.timers ?? DEFAULT_TIMERS;
  }

  record(options: {
    maxMs: number;
    silenceMs: number;
    onLevel?: (level: number) => void;
    signal?: AbortSignal;
  }): Promise<Blob> {
    if (options.signal?.aborted) {
      return Promise.reject(createAbortError());
    }

    if (this.active) {
      this.active.finish();
    }

    const clampedMaxMs = Math.max(1, Math.min(options.maxMs, DEMO_RECORDER_MAX_MS));
    const runDurationMs = Math.max(1, Math.min(this.durationMs, clampedMaxMs));

    return new Promise<Blob>((resolve, reject) => {
      let settled = false;
      let elapsedMs = 0;

      const onAbort = (): void => {
        session.abort();
      };

      const cleanup = (): void => {
        this.timers.clearTimeout(doneTimer);
        this.timers.clearInterval(levelTimer);
        options.signal?.removeEventListener('abort', onAbort);
        if (this.active === session) {
          this.active = null;
        }
      };

      const session: ActiveSession = {
        finish: () => {
          if (settled) {
            return;
          }
          settled = true;
          cleanup();
          options.onLevel?.(0);
          resolve(this.createBlob());
        },
        abort: () => {
          if (settled) {
            return;
          }
          settled = true;
          cleanup();
          options.onLevel?.(0);
          reject(createAbortError());
        },
      };

      this.active = session;
      options.signal?.addEventListener('abort', onAbort, { once: true });
      options.onLevel?.(syntheticVoiceLevel(0.08));

      const levelTimer = this.timers.setInterval(() => {
        elapsedMs += this.levelIntervalMs;
        options.onLevel?.(syntheticVoiceLevel(elapsedMs / runDurationMs));
      }, this.levelIntervalMs);

      const doneTimer = this.timers.setTimeout(() => {
        session.finish();
      }, runDurationMs);
    });
  }

  stop(): void {
    this.active?.finish();
  }
}
