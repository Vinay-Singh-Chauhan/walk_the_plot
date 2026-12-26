import { ApiError, type ApiClient } from '../api/client.ts';
import { clearFinishOwed } from './resume.ts';
import { flushPendingTaps, toTapAnswer } from './syncQueue.ts';
import type { OfflineStore, SavedWalkProgress } from './types.ts';

const CALL_TIMEOUT_MS = 8000;

export interface DeliveryResult {
  /** Walks the server has now decided about. */
  readonly delivered: readonly string[];
  readonly remaining: number;
}

/** The server has decided about this request; sending it again cannot help. */
export function isFinalRefusal(error: unknown): boolean {
  return error instanceof ApiError && [400, 401, 404, 409, 413, 415, 422].includes(error.status);
}

async function deliver(store: OfflineStore, api: ApiClient, walk: SavedWalkProgress): Promise<boolean> {
  const { walkId, walkToken } = walk;
  const signal = () => AbortSignal.timeout(CALL_TIMEOUT_MS);
  try {
    // A finished walk refuses answers, so waiting taps go first.
    const taps = await flushPendingTaps(
      store,
      (tap) => api.submitTapAnswer(walkId, walkToken, toTapAnswer(tap), { signal: signal() }),
      { walkId, isConflict: isFinalRefusal },
    );
    if (taps.remaining > 0) return false;
    const body = { steps: walk.steps, activeSeconds: walk.activeSeconds ?? 0 };
    await api.finishWalk(walkId, walkToken, body, { signal: signal() });
  } catch (error: unknown) {
    if (!isFinalRefusal(error)) return false;
  }
  await clearFinishOwed(store, walkId);
  return true;
}

/** Finishes walks that ended while the server was out of reach and the app was then closed. */
export async function deliverOwedWalks(store: OfflineStore, api: ApiClient): Promise<DeliveryResult> {
  const owed = (await store.listWalks()).filter((walk) => walk.finishOwed);
  const delivered: string[] = [];
  for (const walk of owed.sort((a, b) => a.savedAt - b.savedAt)) {
    if (await deliver(store, api, walk)) delivered.push(walk.walkId);
  }
  return { delivered, remaining: owed.length - delivered.length };
}
