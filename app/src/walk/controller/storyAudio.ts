import type { AudioPlayer, ChimePlayer } from '../../platform/audio/index.ts';
import {
  captionLineAt,
  splitCaption,
  type AudioPlayOptions,
  type AudioPort,
  type ResolvedContentPack,
} from '../../story/index.ts';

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
  /** Tara's echo of the walker's words, if it has arrived, to play right after a clue. */
  readonly takeEcho?: () => string | null;
  readonly releaseEcho?: (url: string) => void;
  /** A story clip that must wait (the accusation); `release` plays it later. True means wait. */
  readonly hold?: (url: string, release: () => void) => boolean;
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
  private readonly captionMs: ReadonlyMap<string, number>;
  private readonly isOnline: () => boolean;
  private readonly clueUrls: ReadonlySet<string>;
  private readonly takeEcho: () => string | null;
  private readonly releaseEcho: (url: string) => void;
  private readonly hold: (url: string, release: () => void) => boolean;
  private captionTimer: ReturnType<typeof setTimeout> | null = null;
  private active: ActiveClip | null = null;
  private chimeAbort: AbortController | null = null;

  constructor(options: StoryAudioOptions) {
    this.player = options.player;
    this.chime = options.chime;
    this.onBlocked = options.onBlocked;
    this.isOnline = options.isOnline;
    this.takeEcho = options.takeEcho ?? (() => null);
    this.releaseEcho = options.releaseEcho ?? (() => undefined);
    this.hold = options.hold ?? (() => false);
    this.clueUrls = new Set(
      options.pack.beats.flatMap((beat) =>
        beat.type === 'QUESTION'
          ? Object.values(beat.clues ?? {})
              .flat()
              .map((clip) => clip.url)
          : [],
      ),
    );
    const storyClips = options.pack.beats.flatMap((beat) => [
      beat.audio,
      ...(beat.type === 'QUESTION' ? Object.values(beat.clues ?? {}).flat() : []),
    ]);
    this.storyClipMs = new Map(storyClips.map((clip) => [clip.url, clip.durationMs]));
    this.chimeUrl = options.pack.sfx?.chime?.url;
    this.chimeMs = options.pack.sfx?.chime?.durationMs ?? 0;
    const lines = Object.values(options.pack.lines ?? {}).flat();
    this.supportUrls = new Set(lines.map((clip) => clip.url));
    this.captionMs = new Map([...storyClips, ...lines].map((clip) => [clip.caption, clip.durationMs]));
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
    const held = this.hold(url, () => {
      if (this.active === clip) this.playClip(clip);
    });
    if (!held) this.playClip(clip);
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

  /** Which line of `caption` is being spoken, from 0. */
  captionLine(caption: string): number {
    const seconds = (this.captionMs.get(caption) ?? 0) / 1000;
    return captionLineAt(splitCaption(caption), this.getCurrentTime(), seconds);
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
          if (this.active !== clip) return;
          const echo = this.clueUrls.has(clip.url) ? this.takeEcho() : null;
          if (echo) this.playEcho(clip, echo);
          else this.complete(clip);
        },
        onError: fail,
      })
      .catch(fail);
  }

  /** The echo is a bonus: if it fails, the story simply goes on. */
  private playEcho(clip: ActiveClip, url: string): void {
    const done = (): void => {
      this.releaseEcho(url);
      this.complete(clip);
    };
    this.player.play(url, { onEnded: done, onError: done }).catch(done);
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
