import type { AudioPlayer, ChimePlayer } from '../../platform/audio/index.ts';
import type { AudioPlayOptions, AudioPort, ResolvedContentPack } from '../../story/index.ts';

const CHIME_GRACE_MS = 2000;

interface ActiveClip {
  readonly url: string;
  readonly options: AudioPlayOptions;
  failed: boolean;
}

export interface StoryAudioOptions {
  readonly player: AudioPlayer;
  readonly chime: ChimePlayer;
  readonly pack: ResolvedContentPack;
  readonly isOnline: () => boolean;
  /** A story clip could not play (true), or that problem is over (false). */
  readonly onBlocked: (blocked: boolean) => void;
}

/**
 * StoryPlayer's AudioPort. A support line that cannot play is skipped. A story
 * clip waits for `retry`, except offline: then its caption stands in for it, so
 * the walk can always finish.
 */
export class StoryAudio implements AudioPort {
  private readonly player: AudioPlayer;
  private readonly chime: ChimePlayer;
  private readonly onBlocked: (blocked: boolean) => void;
  private readonly chimeUrl: string | undefined;
  private readonly chimeMs: number;
  private readonly supportUrls: ReadonlySet<string>;
  private readonly storyClipMs: ReadonlyMap<string, number>;
  private readonly isOnline: () => boolean;
  private captionTimer: ReturnType<typeof setTimeout> | null = null;
  private active: ActiveClip | null = null;
  private chimeAbort: AbortController | null = null;

  constructor(options: StoryAudioOptions) {
    this.player = options.player;
    this.chime = options.chime;
    this.onBlocked = options.onBlocked;
    this.isOnline = options.isOnline;
    this.storyClipMs = new Map(
      options.pack.beats
        .flatMap((beat) => [beat.audio, ...(beat.type === 'QUESTION' ? Object.values(beat.clues ?? {}).flat() : [])])
        .map((clip) => [clip.url, clip.durationMs]),
    );
    this.chimeUrl = options.pack.sfx?.chime?.url;
    this.chimeMs = options.pack.sfx?.chime?.durationMs ?? 0;
    const lines = options.pack.lines ?? {};
    this.supportUrls = new Set(
      Object.values(lines)
        .flat()
        .map((clip) => clip.url),
    );
  }

  play(url: string, options: AudioPlayOptions = {}): void {
    this.clearActive();
    const clip: ActiveClip = { url, options, failed: false };
    this.active = clip;
    if (url === this.chimeUrl) {
      this.player.stop();
      this.playChimeClip(clip);
      return;
    }
    this.playClip(clip);
  }

  /** The cue before the microphone opens; resolves when it has ended, played or not. */
  async cue(signal?: AbortSignal): Promise<void> {
    const guard = new AbortController();
    const stop = (): void => {
      guard.abort();
    };
    const timer = setTimeout(stop, this.chimeMs + CHIME_GRACE_MS);
    signal?.addEventListener('abort', stop, { once: true });
    try {
      await this.chime.playChime({ url: this.chimeUrl, signal: guard.signal });
    } catch {
      // No sound is not a reason to skip the question.
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
    }
  }

  retry(): void {
    const clip = this.active;
    if (!clip?.failed) return;
    clip.failed = false;
    this.onBlocked(false);
    this.playClip(clip);
  }

  pause(): void {
    this.clearActive();
    this.player.pause();
  }

  resume(): Promise<void> {
    return this.player.resume();
  }

  stop(): void {
    this.clearActive();
    this.player.stop();
  }

  preload(url: string): Promise<void> {
    return this.player.preload(url);
  }

  getCurrentTime(): number {
    return this.player.getCurrentTime();
  }

  private playChimeClip(clip: ActiveClip): void {
    const abort = new AbortController();
    this.chimeAbort = abort;
    void this.cue(abort.signal).then(() => {
      if (!abort.signal.aborted) this.complete(clip);
    });
  }

  private playClip(clip: ActiveClip): void {
    const fail = (): void => {
      if (this.active !== clip || clip.failed) return;
      if (this.supportUrls.has(clip.url)) {
        this.complete(clip);
        return;
      }
      if (!this.isOnline()) {
        const heardMs = (clip.options.resumeFrom ?? 0) * 1000;
        this.captionTimer ??= setTimeout(
          () => {
            this.captionTimer = null;
            this.complete(clip);
          },
          Math.max(0, (this.storyClipMs.get(clip.url) ?? 0) - heardMs),
        );
        return;
      }
      clip.failed = true;
      this.onBlocked(true);
    };
    this.player
      .play(clip.url, {
        resumeFrom: clip.options.resumeFrom,
        onEnded: () => {
          this.complete(clip);
        },
        onError: fail,
      })
      .catch(fail);
  }

  private complete(clip: ActiveClip): void {
    if (this.active !== clip) return;
    this.active = null;
    clip.options.onEnded?.();
  }

  private clearActive(): void {
    const failed = this.active?.failed ?? false;
    this.active = null;
    this.chimeAbort?.abort();
    this.chimeAbort = null;
    if (this.captionTimer !== null) clearTimeout(this.captionTimer);
    this.captionTimer = null;
    if (failed) this.onBlocked(false);
  }
}
