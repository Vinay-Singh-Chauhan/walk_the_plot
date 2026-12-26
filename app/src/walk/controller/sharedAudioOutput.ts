import type { AudioElementLike } from '../../platform/audio/index.ts';
import { withDeadline } from './timing.ts';

const DOWNLOAD_TIMEOUT_MS = 20_000;
const FORWARDED_EVENTS = ['ended', 'error', 'loadedmetadata'] as const;

export interface SharedAudioOutputOptions {
  readonly createElement?: () => AudioElementLike;
  readonly download?: (url: string, signal: AbortSignal) => Promise<Blob>;
  readonly createObjectUrl?: (blob: Blob) => string;
  readonly revokeObjectUrl?: (url: string) => void;
}

async function downloadClip(url: string, signal: AbortSignal): Promise<Blob> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Clip download failed: HTTP ${response.status}`);
  return response.blob();
}

function silentWavUrl(): string {
  const samples = 800;
  const u32 = (n: number) => String.fromCharCode(n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255);
  const u16 = (n: number) => String.fromCharCode(n & 255, (n >> 8) & 255);
  const format = u16(1) + u16(1) + u32(8000) + u32(8000) + u16(1) + u16(8);
  const wav = `RIFF${u32(36 + samples)}WAVEfmt ${u32(16)}${format}data${u32(samples)}${'\x80'.repeat(samples)}`;
  return `data:audio/wav;base64,${btoa(wav)}`;
}

/**
 * Plays every clip through one real audio element. iOS only lets an element play
 * without a tap if a tap started it before, so per-clip elements would stay silent.
 * Clips are downloaded into memory so the story survives losing the network.
 */
export class SharedAudioOutput {
  private readonly element: AudioElementLike;
  private readonly download: (url: string, signal: AbortSignal) => Promise<Blob>;
  private readonly createObjectUrl: (blob: Blob) => string;
  private readonly revokeObjectUrl: (url: string) => void;
  private readonly downloaded = new Map<string, string>();
  private readonly teardown = new AbortController();
  private owner: ClipElement | null = null;

  constructor(options: SharedAudioOutputOptions = {}) {
    this.element = (options.createElement ?? (() => new Audio() as unknown as AudioElementLike))();
    this.download = options.download ?? downloadClip;
    this.createObjectUrl = options.createObjectUrl ?? ((blob) => URL.createObjectURL(blob));
    this.revokeObjectUrl =
      options.revokeObjectUrl ??
      ((url) => {
        URL.revokeObjectURL(url);
      });
    for (const type of FORWARDED_EVENTS) {
      this.element.addEventListener(type, (event) => {
        const clip = this.owner;
        // A failed element must reload its source on the next play.
        if (type === 'error') this.owner = null;
        clip?.emit(type, event);
      });
    }
  }

  /** Call synchronously from a tap. */
  unlock(): void {
    if (this.owner || this.teardown.signal.aborted) return;
    this.element.src = silentWavUrl();
    void Promise.resolve(this.element.play()).catch(() => undefined);
  }

  createClip = (url = ''): AudioElementLike => new ClipElement(this, url);

  isDownloaded(url: string): boolean {
    return this.downloaded.has(url);
  }

  async ensureDownloaded(url: string): Promise<void> {
    if (this.downloaded.has(url)) return;
    const blob = await withDeadline(DOWNLOAD_TIMEOUT_MS, (signal) => this.download(url, signal), this.teardown.signal);
    if (this.teardown.signal.aborted || this.downloaded.has(url)) return;
    this.downloaded.set(url, this.createObjectUrl(blob));
  }

  play(clip: ClipElement, startAt: number): Promise<void> {
    if (this.owner !== clip) {
      this.owner = clip;
      this.element.src = this.downloaded.get(clip.src) ?? clip.src;
      if (startAt > 0) this.element.currentTime = startAt;
    }
    this.element.volume = clip.volume;
    return this.element.play();
  }

  elementFor(clip: ClipElement): AudioElementLike | null {
    return this.owner === clip ? this.element : null;
  }

  dispose(): void {
    this.owner = null;
    this.teardown.abort();
    this.element.pause();
    for (const url of this.downloaded.values()) this.revokeObjectUrl(url);
    this.downloaded.clear();
  }
}

class ClipElement implements AudioElementLike {
  src: string;
  preload = 'auto';
  volume = 1;
  private startAt = 0;
  private readonly output: SharedAudioOutput;
  private readonly listeners = new Map<string, Set<(event: unknown) => void>>();

  constructor(output: SharedAudioOutput, url: string) {
    this.output = output;
    this.src = url;
  }

  get readyState(): number {
    return this.output.isDownloaded(this.src) ? 4 : 0;
  }

  get paused(): boolean {
    return this.output.elementFor(this)?.paused ?? true;
  }

  get duration(): number {
    return this.output.elementFor(this)?.duration ?? Number.NaN;
  }

  get currentTime(): number {
    return this.output.elementFor(this)?.currentTime ?? this.startAt;
  }

  set currentTime(seconds: number) {
    this.startAt = seconds;
    const element = this.output.elementFor(this);
    if (element) element.currentTime = seconds;
  }

  play(): Promise<void> {
    return this.output.play(this, this.startAt);
  }

  pause(): void {
    this.output.elementFor(this)?.pause();
  }

  load(): void {
    this.output.ensureDownloaded(this.src).then(
      () => {
        this.emit('canplay', undefined);
      },
      (error: unknown) => {
        this.emit('error', error);
      },
    );
  }

  addEventListener(type: string, listener: (event: unknown) => void): void {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }

  removeEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  emit(type: string, event: unknown): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener(event);
  }
}
