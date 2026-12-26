import { ApiError, type AnswerResult, type TapAnswer } from '../api/client.ts';
import { sanitizePendingTap } from './db.ts';
import type { OfflineStore, PendingTapAnswer, PendingTapInput } from './types.ts';

export type TapSendFn = (tap: PendingTapAnswer) => Promise<AnswerResult | undefined> | Promise<void>;

export interface FlushOptions {
  /** Restrict flushing to one walk; omits to flush all waiting taps in order. */
  readonly walkId?: string;
  /** Override conflict detection (default treats HTTP 409 as already accepted). */
  readonly isConflict?: (error: unknown) => boolean;
  /** Invoked after a tap is sent or cleared as a permanent 409 conflict. */
  readonly onSynced?: (tap: PendingTapAnswer, outcome: 'sent' | 'conflict') => void;
  /** Invoked when flushing stops on a transient error. */
  readonly onPaused?: (tap: PendingTapAnswer, error: unknown) => void;
}

export interface FlushResult {
  readonly sent: readonly string[];
  readonly conflicts: readonly string[];
  readonly remaining: number;
  readonly stoppedOnError: unknown | null;
  readonly skippedAsBusy: boolean;
}

export interface OnlineEventTarget {
  addEventListener(type: 'online', listener: EventListenerOrEventListenerObject): void;
  removeEventListener(type: 'online', listener: EventListenerOrEventListenerObject): void;
}

export interface BindOnlineSyncOptions extends FlushOptions {
  readonly target?: OnlineEventTarget;
  readonly onResult?: (result: FlushResult) => void;
  readonly onError?: (error: unknown) => void;
}

const activeFlushes = new WeakMap<OfflineStore, Promise<FlushResult>>();
const lastFlushFailed = new WeakMap<OfflineStore, boolean>();

function defaultIsConflict(error: unknown): boolean {
  if (error instanceof ApiError) return error.status === 409;
  if (typeof error === 'object' && error !== null && 'status' in error) {
    return (error as { status: unknown }).status === 409;
  }
  return false;
}

/** Converts a queued tap record into the exact `TapAnswer` request body from openapi.yaml. */
export function toTapAnswer(tap: PendingTapAnswer): TapAnswer {
  const body: TapAnswer = {
    clientAnswerId: tap.clientAnswerId,
    beatId: tap.beatId,
    choice: tap.clueKey,
  };
  return {
    ...body,
    ...(tap.lat !== undefined ? { lat: tap.lat } : {}),
    ...(tap.lng !== undefined ? { lng: tap.lng } : {}),
    ...(tap.accuracyM !== undefined ? { accuracyM: tap.accuracyM } : {}),
  };
}

/** Persists a waiting tap answer with a strictly monotonic sequence number. */
export async function enqueuePendingTap(store: OfflineStore, input: PendingTapInput): Promise<PendingTapAnswer> {
  // Validate before consuming a sequence number so rejected audio payloads leave state untouched.
  sanitizePendingTap({
    ...input,
    createdAt: input.createdAt ?? 0,
    seq: 0,
  });

  const seq = await store.getNextTapSeq();
  const record = sanitizePendingTap({
    ...input,
    createdAt: input.createdAt ?? Date.now(),
    seq,
  });
  await store.putPendingTap(record);
  return record;
}

async function runFlushPass(store: OfflineStore, sendFn: TapSendFn, opts: FlushOptions): Promise<FlushResult> {
  const isConflict = opts.isConflict ?? defaultIsConflict;
  const queue = await store.listPendingTaps(opts.walkId);
  const sent: string[] = [];
  const conflicts: string[] = [];

  for (let i = 0; i < queue.length; i += 1) {
    const tap = queue[i];
    if (!tap) continue;

    try {
      await sendFn(tap);
      await store.deletePendingTap(tap.clientAnswerId);
      sent.push(tap.clientAnswerId);
      opts.onSynced?.(tap, 'sent');
    } catch (error) {
      if (isConflict(error)) {
        await store.deletePendingTap(tap.clientAnswerId);
        conflicts.push(tap.clientAnswerId);
        opts.onSynced?.(tap, 'conflict');
        continue;
      }

      lastFlushFailed.set(store, true);
      opts.onPaused?.(tap, error);
      return {
        sent,
        conflicts,
        remaining: queue.length - i,
        stoppedOnError: error,
        skippedAsBusy: false,
      };
    }
  }

  lastFlushFailed.set(store, false);
  return {
    sent,
    conflicts,
    remaining: 0,
    stoppedOnError: null,
    skippedAsBusy: false,
  };
}

/**
 * Replays waiting taps strictly in order using their original `clientAnswerId`.
 * Concurrent calls on the same store serialize safely to prevent double-sends.
 */
export function flushPendingTaps(
  store: OfflineStore,
  sendFn: TapSendFn,
  opts: FlushOptions = {},
): Promise<FlushResult> {
  const previous = activeFlushes.get(store);
  const ref: { task?: Promise<FlushResult> } = {};
  const task: Promise<FlushResult> = (async (): Promise<FlushResult> => {
    try {
      if (previous) {
        await previous.catch(() => undefined);
        if (lastFlushFailed.get(store)) {
          const remaining = (await store.listPendingTaps(opts.walkId)).length;
          return {
            sent: [],
            conflicts: [],
            remaining,
            stoppedOnError: null,
            skippedAsBusy: true,
          };
        }
      }
      return await runFlushPass(store, sendFn, opts);
    } finally {
      if (activeFlushes.get(store) === ref.task) {
        activeFlushes.delete(store);
        lastFlushFailed.delete(store);
      }
    }
  })();

  ref.task = task;
  activeFlushes.set(store, task);
  return task;
}

/** Wires the browser `online` event to flush pending taps and returns an unsubscribe callback. */
export function bindOnlineSync(store: OfflineStore, sendFn: TapSendFn, opts: BindOnlineSyncOptions = {}): () => void {
  const target = opts.target ?? (typeof window !== 'undefined' ? window : undefined);
  if (!target) {
    return () => undefined;
  }

  const handleOnline = (): void => {
    flushPendingTaps(store, sendFn, opts).then(
      (result) => opts.onResult?.(result),
      (error: unknown) => opts.onError?.(error),
    );
  };

  target.addEventListener('online', handleOnline);
  return () => {
    target.removeEventListener('online', handleOnline);
  };
}
