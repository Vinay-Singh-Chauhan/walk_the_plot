import { CLUE_KEYS, type ResolvedBeat, type ResolvedContentPack } from './packLoader.ts';

export type PreloadFn = (url: string) => Promise<void>;

export interface PreloaderOptions {
  /** Number of beats starting from firstBeat to preload before Start. Default: 3. */
  readonly initialCount?: number;
  /** Number of beats strictly ahead of the current beat to keep preloaded. Default: 2. */
  readonly aheadCount?: number;
  /** Optional observer invoked when a best-effort preload fails. */
  readonly onError?: (url: string, error: unknown) => void;
}

export interface PreloaderStats {
  readonly loaded: number;
  readonly inFlight: number;
  readonly failed: number;
}

function collectBeatUrls(beat: ResolvedBeat): string[] {
  const urls: string[] = [beat.audio.url];
  if (beat.type === 'QUESTION' && beat.clues) {
    for (const key of CLUE_KEYS) {
      const variants = beat.clues[key];
      if (!variants) continue;
      for (const variant of variants) {
        urls.push(variant.url);
      }
    }
  }
  return urls;
}

/**
 * Best-effort audio preloader that warms the first 3 beats before Start
 * and stays 2 beats ahead during playback without duplicating requests.
 */
export class Preloader {
  private readonly pack: ResolvedContentPack;
  private readonly preloadFn: PreloadFn;
  private readonly initialCount: number;
  private readonly aheadCount: number;
  private readonly onError?: (url: string, error: unknown) => void;
  private readonly loaded = new Set<string>();
  private readonly inFlight = new Map<string, Promise<void>>();
  private failedCount = 0;

  constructor(pack: ResolvedContentPack, preloadFn: PreloadFn, options: PreloaderOptions = {}) {
    this.pack = pack;
    this.preloadFn = preloadFn;
    this.initialCount = options.initialCount ?? 3;
    this.aheadCount = options.aheadCount ?? 2;
    this.onError = options.onError;
  }

  async preloadInitial(): Promise<void> {
    const urls = this.collectChainUrls(this.pack.firstBeat, this.initialCount);
    await this.preloadUrls(urls);
  }

  async preloadAhead(currentBeatId: string): Promise<void> {
    const current = this.pack.beatsById[currentBeatId];
    if (!current || current.type === 'ENDING') {
      return;
    }
    const urls = this.collectChainUrls(current.next, this.aheadCount);
    await this.preloadUrls(urls);
  }

  async preloadSupport(): Promise<void> {
    const urls: string[] = [];
    if (this.pack.sfx?.chime) urls.push(this.pack.sfx.chime.url);
    if (this.pack.sfx?.bell) urls.push(this.pack.sfx.bell.url);
    if (this.pack.lines?.stop) {
      for (const item of this.pack.lines.stop) urls.push(item.url);
    }
    if (this.pack.lines?.thinking) {
      for (const item of this.pack.lines.thinking) urls.push(item.url);
    }
    if (this.pack.lines?.retry) {
      for (const item of this.pack.lines.retry) urls.push(item.url);
    }
    if (this.pack.lines?.tapPrompt) {
      for (const item of this.pack.lines.tapPrompt) urls.push(item.url);
    }
    await this.preloadUrls(urls);
  }

  async preloadUrls(urls: readonly string[]): Promise<void> {
    const tasks: Promise<void>[] = [];
    for (const url of urls) {
      if (this.loaded.has(url)) continue;
      const existing = this.inFlight.get(url);
      if (existing) {
        tasks.push(existing);
        continue;
      }
      const task = this.fetchOne(url);
      this.inFlight.set(url, task);
      tasks.push(task);
    }
    await Promise.all(tasks);
  }

  hasLoaded(url: string): boolean {
    return this.loaded.has(url);
  }

  isInFlight(url: string): boolean {
    return this.inFlight.has(url);
  }

  getStats(): PreloaderStats {
    return {
      loaded: this.loaded.size,
      inFlight: this.inFlight.size,
      failed: this.failedCount,
    };
  }

  private collectChainUrls(startBeatId: string, maxBeats: number): string[] {
    if (maxBeats <= 0) return [];
    const urls: string[] = [];
    const seenBeats = new Set<string>();
    let cursor: string | undefined = startBeatId;
    let count = 0;

    while (cursor !== undefined && count < maxBeats && !seenBeats.has(cursor)) {
      const beat: ResolvedBeat | undefined = this.pack.beatsById[cursor];
      if (!beat) break;
      seenBeats.add(cursor);
      urls.push(...collectBeatUrls(beat));
      count += 1;
      if (beat.type === 'ENDING') break;
      cursor = beat.next;
    }

    return urls;
  }

  private async fetchOne(url: string): Promise<void> {
    try {
      await this.preloadFn(url);
      this.loaded.add(url);
    } catch (error: unknown) {
      this.failedCount += 1;
      this.onError?.(url, error);
    } finally {
      this.inFlight.delete(url);
    }
  }
}
