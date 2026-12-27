/**
 * Tara's echo line: the server writes and voices one sentence that repeats the walker's own words
 * while the recorded clue plays. We fetch it in the background and play it right after the clue,
 * only if it is already here. The walk never waits for it.
 */
export interface EchoLinesOptions {
  /** Returns the echo audio, or null while it is not made (the server answers 204). */
  readonly fetchEcho: (answerId: string, signal: AbortSignal) => Promise<Blob | null>;
  readonly createUrl?: (blob: Blob) => string;
  readonly revokeUrl?: (url: string) => void;
  readonly setTimer?: (callback: () => void, ms: number) => ReturnType<typeof setTimeout>;
  readonly clearTimer?: (handle: ReturnType<typeof setTimeout>) => void;
}

/** When to ask, after the answer: the server allows itself 2.5 s to write the line and 3 s to voice it. */
export const ECHO_TRIES_MS: readonly number[] = [2500, 4500, 6500];

export class EchoLines {
  private readonly ready = new Map<string, string>();
  private readonly pending = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly abort = new AbortController();
  private readonly options: Required<EchoLinesOptions>;

  constructor(options: EchoLinesOptions) {
    this.options = {
      createUrl: (blob) => URL.createObjectURL(blob),
      revokeUrl: (url) => {
        URL.revokeObjectURL(url);
      },
      setTimer: (callback, ms) => setTimeout(callback, ms),
      clearTimer: (handle) => {
        clearTimeout(handle);
      },
      ...options,
    };
  }

  /** Starts looking for the echo of the answer given at this beat. */
  request(beatId: string, answerId: string): void {
    if (this.abort.signal.aborted) return;
    this.drop(beatId);
    this.attempt(beatId, answerId, 0, 0);
  }

  /** The echo for this beat, once, if it has arrived; looking for it stops either way. */
  take(beatId: string): string | null {
    const url = this.ready.get(beatId) ?? null;
    this.ready.delete(beatId);
    const timer = this.pending.get(beatId);
    if (timer !== undefined) this.options.clearTimer(timer);
    this.pending.delete(beatId);
    return url;
  }

  /** Frees an echo after it has played. */
  release(url: string): void {
    this.options.revokeUrl(url);
  }

  dispose(): void {
    this.abort.abort();
    for (const timer of this.pending.values()) this.options.clearTimer(timer);
    this.pending.clear();
    for (const url of this.ready.values()) this.options.revokeUrl(url);
    this.ready.clear();
  }

  private attempt(beatId: string, answerId: string, tryIndex: number, waitedMs: number): void {
    const at = ECHO_TRIES_MS[tryIndex];
    if (at === undefined) {
      this.pending.delete(beatId);
      return;
    }
    const timer = this.options.setTimer(() => {
      void this.options
        .fetchEcho(answerId, this.abort.signal)
        .then((blob) => {
          if (this.abort.signal.aborted || this.pending.get(beatId) !== timer) return;
          if (blob && blob.size > 0) {
            this.pending.delete(beatId);
            this.ready.set(beatId, this.options.createUrl(blob));
          } else {
            this.attempt(beatId, answerId, tryIndex + 1, at);
          }
        })
        .catch(() => {
          if (this.pending.get(beatId) === timer) this.pending.delete(beatId);
        });
    }, at - waitedMs);
    this.pending.set(beatId, timer);
  }

  private drop(beatId: string): void {
    const url = this.take(beatId);
    if (url) this.options.revokeUrl(url);
  }
}
