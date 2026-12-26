import type { ContentPack } from '../api/contentPack.ts';
import {
  OfflineQueueError,
  WALK_EXPIRY_MS,
  makePackKey,
  type OfflineStore,
  type PackSnapshot,
  type ResumableWalk,
  type SavedWalkProgress,
} from './types.ts';

function isWalkActive(walk: SavedWalkProgress, now: number): boolean {
  return !walk.ended && now - walk.savedAt <= WALK_EXPIRY_MS;
}

/**
 * Stores a versioned content-pack snapshot under `${packId}@${version}`.
 * Published versions are immutable and older versions stay intact for active walks.
 */
export async function savePackSnapshot(
  store: OfflineStore,
  pack: ContentPack,
  cachedAt: number = Date.now(),
): Promise<PackSnapshot> {
  const key = makePackKey(pack.packId, pack.version);
  const existing = await store.getPack(key);
  if (existing) return existing;

  const snapshot: PackSnapshot = { key, pack, cachedAt };
  await store.putPack(snapshot);
  return snapshot;
}

/**
 * Persists walk progress after each completed beat. When `pack` is provided,
 * it is verified against `packId`/`packVersion` and pinned alongside the walk.
 */
export async function saveProgress(
  store: OfflineStore,
  snapshot: SavedWalkProgress,
  pack?: ContentPack,
): Promise<void> {
  if (pack) {
    if (pack.packId !== snapshot.packId || pack.version !== snapshot.packVersion) {
      throw new OfflineQueueError(
        `Pack mismatch: expected ${snapshot.packId}@${snapshot.packVersion} but received ${pack.packId}@${pack.version}`,
      );
    }
    await savePackSnapshot(store, pack, snapshot.savedAt);
  }
  await store.putWalk(snapshot);
}

/**
 * Returns the most recently saved unfinished walk (within 24 hours) together
 * with its pinned content pack and waiting tap count, or `null` when none exists.
 */
export async function loadResumableWalk(store: OfflineStore, now: number = Date.now()): Promise<ResumableWalk | null> {
  const walks = await store.listWalks();
  const active = walks
    .filter((walk) => isWalkActive(walk, now))
    .sort((a, b) => (b.savedAt !== a.savedAt ? b.savedAt - a.savedAt : a.walkId.localeCompare(b.walkId)));

  const latest = active[0];
  if (!latest) return null;

  const packSnapshot = await store.getPack(makePackKey(latest.packId, latest.packVersion));
  const pendingTaps = await store.listPendingTaps(latest.walkId);

  return {
    progress: latest,
    pack: packSnapshot?.pack ?? null,
    pendingTapCount: pendingTaps.length,
  };
}

/**
 * Marks a walk as ended and deletes its pinned pack snapshot if no other
 * active, unexpired walk still references that exact pack version.
 */
export async function markWalkEnded(
  store: OfflineStore,
  walkId: string,
  now: number = Date.now(),
): Promise<SavedWalkProgress | null> {
  const existing = await store.getWalk(walkId);
  if (!existing) return null;

  const updated: SavedWalkProgress = {
    ...existing,
    ended: true,
    savedAt: now,
  };
  await store.putWalk(updated);

  const packKey = makePackKey(existing.packId, existing.packVersion);
  const allWalks = await store.listWalks();
  const stillNeeded = allWalks.some(
    (walk) => isWalkActive(walk, now) && makePackKey(walk.packId, walk.packVersion) === packKey,
  );
  if (!stillNeeded) {
    await store.deletePack(packKey);
  }

  return updated;
}

/** The server has confirmed or refused the finish, so nothing is left to send. */
export async function clearFinishOwed(store: OfflineStore, walkId: string): Promise<void> {
  const walk = await store.getWalk(walkId);
  if (walk?.finishOwed) await store.putWalk({ ...walk, finishOwed: false });
}

/** When offline, voice answers cannot be transcribed, so the app asks for a tap instead. */
export function shouldFallbackVoiceToTap(isOnline: boolean): boolean {
  return !isOnline;
}
