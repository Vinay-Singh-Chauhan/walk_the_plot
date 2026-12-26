export type RecorderAccessResult = 'granted' | 'denied';

export interface RecordOptions {
  /** Maximum recording duration in ms. Implementations hard-clamp to 12000 ms. */
  readonly maxMs: number;
  /** Trailing silence duration in ms before auto-stop (after initial grace period). */
  readonly silenceMs: number;
  /** Optional RMS voice level callback normalized to [0, 1]. */
  readonly onLevel?: (level: number) => void;
  /** Optional signal to cancel recording without returning audio. */
  readonly signal?: AbortSignal;
}

/**
 * Port for capturing spoken answers from the walker.
 * Matches docs/prd/technical-solution.md with optional level and abort support.
 */
export interface Recorder {
  record(options: {
    maxMs: number;
    silenceMs: number;
    onLevel?: (level: number) => void;
    signal?: AbortSignal;
  }): Promise<Blob>;
  stop(): void;
}

export interface AudioPlayOptions {
  /** Playback start position in seconds. */
  readonly resumeFrom?: number;
  /** Fired once when the clip finishes naturally (never on pause/stop/seek/dispose). */
  readonly onEnded?: () => void;
  /** Fired if playback fails. */
  readonly onError?: (error: unknown) => void;
  /** Playback volume normalized to [0, 1]. */
  readonly volume?: number;
  /** Optional signal that stops playback when aborted. */
  readonly signal?: AbortSignal;
}

/**
 * Port for playing story beats, clues, and support lines.
 * Structurally compatible with StoryPlayer's AudioPort.
 */
export interface AudioPlayer {
  unlock(): Promise<void>;
  preload(url: string): Promise<void>;
  play(url: string, options?: AudioPlayOptions): Promise<void>;
  pause(): void;
  resume(): Promise<void>;
  stop(): void;
  getCurrentTime(): number;
  seek(seconds: number): void;
  dispose(): void;
}

export interface ChimePlayOptions {
  /** Optional audio file URL for the chime. Falls back to synthesized WebAudio chime when omitted. */
  readonly url?: string;
  /** Playback volume normalized to [0, 1]. */
  readonly volume?: number;
  /** Optional signal that stops chime playback when aborted. */
  readonly signal?: AbortSignal;
}

/**
 * Port for playing the pre-recording chime so the microphone opens strictly after it ends.
 */
export interface ChimePlayer {
  unlock(): Promise<void>;
  playChime(options?: ChimePlayOptions): Promise<void>;
  stop(): void;
  dispose(): void;
}

/* Minimal browser-like interfaces for dependency injection and clean unit testing. */

export interface MediaTrackLike {
  stop(): void;
}

export interface MediaStreamLike {
  getTracks(): readonly MediaTrackLike[];
}

export interface MediaRecorderDataEventLike {
  readonly data: Blob;
}

export interface MediaRecorderErrorEventLike {
  readonly error?: unknown;
}

export interface MediaRecorderLike {
  readonly state: 'inactive' | 'recording' | 'paused';
  readonly mimeType: string;
  ondataavailable: ((event: MediaRecorderDataEventLike) => void) | null;
  onstop: (() => void) | null;
  onerror: ((event: MediaRecorderErrorEventLike) => void) | null;
  start(timeslice?: number): void;
  stop(): void;
}

export interface AnalyserNodeLike {
  fftSize: number;
  readonly frequencyBinCount: number;
  getByteTimeDomainData(array: Uint8Array<ArrayBuffer>): void;
  disconnect(): void;
}

export interface AudioNodeLike {
  connect(destination: unknown): unknown;
  disconnect(): void;
}

export interface AudioParamLike {
  value: number;
  setValueAtTime(value: number, startTime: number): unknown;
  linearRampToValueAtTime(value: number, endTime: number): unknown;
  exponentialRampToValueAtTime(value: number, endTime: number): unknown;
}

export interface OscillatorNodeLike extends AudioNodeLike {
  type: OscillatorType;
  readonly frequency: AudioParamLike;
  onended: (() => void) | null;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface GainNodeLike extends AudioNodeLike {
  readonly gain: AudioParamLike;
}

export interface AudioContextLike {
  readonly state: 'suspended' | 'running' | 'closed';
  readonly currentTime: number;
  readonly destination: unknown;
  resume(): Promise<void>;
  close?(): Promise<void>;
  createMediaStreamSource?(stream: MediaStreamLike): AudioNodeLike;
  createAnalyser?(): AnalyserNodeLike;
  createOscillator?(): OscillatorNodeLike;
  createGain?(): GainNodeLike;
}

export interface AudioElementLike {
  src: string;
  preload: string;
  volume: number;
  currentTime: number;
  readonly readyState: number;
  readonly paused: boolean;
  readonly duration: number;
  play(): Promise<void>;
  pause(): void;
  load(): void;
  addEventListener(type: string, listener: (event: unknown) => void): void;
  removeEventListener(type: string, listener: (event: unknown) => void): void;
}

export interface TimerScheduler {
  setTimeout(callback: () => void, ms: number): ReturnType<typeof setTimeout>;
  clearTimeout(handle: ReturnType<typeof setTimeout>): void;
}

export interface FrameScheduler {
  requestAnimationFrame(callback: () => void): number;
  cancelAnimationFrame(handle: number): void;
}
