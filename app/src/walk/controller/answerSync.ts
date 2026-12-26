import type { AnswerResult, ApiClient, FinishRequest } from '../../api/client.ts';
import {
  createInMemoryOfflineStore,
  enqueuePendingTap,
  flushPendingTaps,
  isFinalRefusal,
  toTapAnswer,
  type OfflineStore,
  type PendingTapAnswer,
  type PendingTapInput,
} from '../../offline/index.ts';
import type { GeoFix } from '../../story/index.ts';
import { withDeadline } from './timing.ts';

export const CALL_TIMEOUT_MS = 8000;
export const RETRY_DELAYS_MS: readonly number[] = [2000, 5000, 15_000, 30_000, 60_000, 60_000];

export interface NetworkStatus {
  isOnline(): boolean;
  subscribe(listener: (online: boolean) => void): () => void;
}

export interface AnswerSyncOptions {
  readonly api: ApiClient;
  readonly store: OfflineStore;
  readonly network: NetworkStatus;
  readonly walkId: string;
  readonly token: string;
  readonly onQueueChange?: (count: number) => void;
  readonly onTapSaved?: (result: AnswerResult) => void;
  /** The server has confirmed or refused the finish. */
  readonly onFinishSettled?: () => void;
  readonly onError?: (error: unknown) => void;
}

/**
 * Sends taps through the offline queue, so they keep their order and IDs on any
 * network, then finishes the walk. Once finishing it outlives the screen until
 * the server has the result.
 */
export class AnswerSync {
  private readonly options: AnswerSyncOptions;
  private store: OfflineStore;
  private tail: Promise<void> = Promise.resolve();
  private remaining = 0;
  private closed = false;
  private firstFinishAttempt: Promise<void> | null = null;
  private finishDone = false;
  private failures = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private wakeFinish: (() => void) | null = null;
  private readonly unsubscribe: () => void;

  constructor(options: AnswerSyncOptions) {
    this.options = options;
    this.store = options.store;
    this.unsubscribe = options.network.subscribe((online) => {
      if (!online) return;
      this.wakeFinish?.();
      void this.flush();
    });
  }

  submitTap(input: PendingTapInput, fix: Promise<GeoFix | undefined>): Promise<void> {
    this.tail = this.tail.then(async () => {
      const tap: PendingTapInput = { ...input, ...(await fix) };
      try {
        await enqueuePendingTap(this.store, tap);
      } catch (error: unknown) {
        // Storage is blocked or full: hold the taps in memory for this walk.
        this.options.onError?.(error);
        this.store = createInMemoryOfflineStore();
        await enqueuePendingTap(this.store, tap);
      }
      await this.flush();
    });
    return this.tail;
  }

  async flush(): Promise<void> {
    const { network, walkId, onError } = this.options;
    try {
      if (network.isOnline()) {
        const result = await flushPendingTaps(this.store, (tap) => this.sendTap(tap), {
          walkId,
          isConflict: isFinalRefusal,
        });
        if (result.stoppedOnError !== null) onError?.(result.stoppedOnError);
      }
      this.remaining = (await this.store.listPendingTaps(walkId)).length;
    } catch (error: unknown) {
      onError?.(error);
    }
    if (!this.closed) this.options.onQueueChange?.(this.remaining);
    this.scheduleRetry();
  }

  /** Resolves after the first attempt; later attempts go on in the background. */
  finish(body: FinishRequest): Promise<void> {
    this.firstFinishAttempt ??= this.tryFinish(body, false).then((done) => {
      if (done) this.settleFinish();
      else void this.keepFinishing(body);
    });
    return this.firstFinishAttempt;
  }

  close(): void {
    this.closed = true;
    this.clearRetry();
    if (!this.firstFinishAttempt || this.finishDone) this.release();
  }

  private async sendTap(tap: PendingTapAnswer): Promise<void> {
    const { api, walkId, token } = this.options;
    const result = await withDeadline(CALL_TIMEOUT_MS, (signal) =>
      api.submitTapAnswer(walkId, token, toTapAnswer(tap), { signal }),
    );
    if (!this.closed) this.options.onTapSaved?.(result);
  }

  private async tryFinish(body: FinishRequest, lastTry: boolean): Promise<boolean> {
    const { api, network, walkId, token } = this.options;
    await this.tail;
    if (!network.isOnline()) return false;
    await this.flush();
    // A finished walk refuses answers, so waiting taps go first.
    if (this.remaining > 0 && !lastTry) return false;
    try {
      await withDeadline(CALL_TIMEOUT_MS, (signal) => api.finishWalk(walkId, token, body, { signal }));
      return true;
    } catch (error: unknown) {
      this.options.onError?.(error);
      return isFinalRefusal(error);
    }
  }

  private async keepFinishing(body: FinishRequest): Promise<void> {
    for (let attempt = 0; attempt < RETRY_DELAYS_MS.length;) {
      const online = this.options.network.isOnline();
      await this.waitForRetry(online ? RETRY_DELAYS_MS[attempt] : null);
      if (online) attempt += 1;
      if (await this.tryFinish(body, attempt === RETRY_DELAYS_MS.length)) {
        this.settleFinish();
        return;
      }
    }
    this.release();
  }

  private waitForRetry(ms: number | null): Promise<void> {
    return new Promise((resolve) => {
      const timer = ms === null ? null : setTimeout(() => this.wakeFinish?.(), ms);
      this.wakeFinish = () => {
        this.wakeFinish = null;
        if (timer !== null) clearTimeout(timer);
        resolve();
      };
    });
  }

  private scheduleRetry(): void {
    this.clearRetry();
    if (this.remaining === 0) {
      this.failures = 0;
      return;
    }
    if (this.closed || this.firstFinishAttempt || !this.options.network.isOnline()) return;
    const delay = RETRY_DELAYS_MS[Math.min(this.failures, RETRY_DELAYS_MS.length - 1)];
    this.failures += 1;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.flush();
    }, delay);
  }

  private clearRetry(): void {
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }

  private settleFinish(): void {
    this.options.onFinishSettled?.();
    this.release();
  }

  private release(): void {
    this.finishDone = true;
    this.clearRetry();
    this.unsubscribe();
  }
}
