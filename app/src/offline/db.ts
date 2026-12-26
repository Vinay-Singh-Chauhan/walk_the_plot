import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  OFFLINE_DB_NAME,
  OFFLINE_DB_VERSION,
  OfflineQueueError,
  type OfflineStore,
  type PackKey,
  type PackSnapshot,
  type PendingTapAnswer,
  type SavedWalkProgress,
} from './types.ts';

const FORBIDDEN_AUDIO_KEYS = ['audio', 'audioBlob', 'recording', 'blob', 'voice'] as const;

interface OfflineDbSchema extends DBSchema {
  walks: {
    key: string;
    value: SavedWalkProgress;
    indexes: { 'by-savedAt': number };
  };
  pendingTaps: {
    key: string;
    value: PendingTapAnswer;
    indexes: { 'by-seq': number; 'by-walkId': string };
  };
  packs: {
    key: string;
    value: PackSnapshot;
  };
}

function isBinaryPayload(value: unknown): boolean {
  if (typeof Blob !== 'undefined' && value instanceof Blob) return true;
  if (value instanceof ArrayBuffer) return true;
  if (ArrayBuffer.isView(value)) return true;
  return false;
}

/** Rejects voice/audio payloads and strips any unexpected keys before storage. */
export function sanitizePendingTap(tap: PendingTapAnswer): PendingTapAnswer {
  const record = tap as unknown as Record<string, unknown>;
  for (const key of FORBIDDEN_AUDIO_KEYS) {
    if (key in record && record[key] !== undefined) {
      throw new OfflineQueueError(`Voice recordings and audio blobs cannot be queued offline (found "${key}")`);
    }
  }
  for (const [key, value] of Object.entries(record)) {
    if (isBinaryPayload(value)) {
      throw new OfflineQueueError(`Binary audio/blob payload cannot be queued offline (found "${key}")`);
    }
  }

  const base: PendingTapAnswer = {
    clientAnswerId: tap.clientAnswerId,
    walkId: tap.walkId,
    beatId: tap.beatId,
    clueKey: tap.clueKey,
    createdAt: tap.createdAt,
    seq: tap.seq,
  };
  return {
    ...base,
    ...(tap.lat !== undefined ? { lat: tap.lat } : {}),
    ...(tap.lng !== undefined ? { lng: tap.lng } : {}),
    ...(tap.accuracyM !== undefined ? { accuracyM: tap.accuracyM } : {}),
  };
}

export function cloneWalk(walk: SavedWalkProgress): SavedWalkProgress {
  return {
    walkId: walk.walkId,
    walkToken: walk.walkToken,
    packId: walk.packId,
    packVersion: walk.packVersion,
    language: walk.language,
    isDemo: walk.isDemo,
    lastCompletedBeatId: walk.lastCompletedBeatId,
    currentBeatId: walk.currentBeatId,
    steps: walk.steps,
    acceptedBeats: [...walk.acceptedBeats],
    completedBeats: [...walk.completedBeats],
    findings: walk.findings.map((finding) => ({ ...finding })),
    savedAt: walk.savedAt,
    ended: walk.ended,
    ...(walk.activeSeconds !== undefined ? { activeSeconds: walk.activeSeconds } : {}),
    ...(walk.finishOwed !== undefined ? { finishOwed: walk.finishOwed } : {}),
  };
}

export function clonePackSnapshot(snapshot: PackSnapshot): PackSnapshot {
  const pack =
    typeof structuredClone === 'function'
      ? structuredClone(snapshot.pack)
      : (JSON.parse(JSON.stringify(snapshot.pack)) as PackSnapshot['pack']);
  return {
    key: snapshot.key,
    pack,
    cachedAt: snapshot.cachedAt,
  };
}

function comparePendingTaps(a: PendingTapAnswer, b: PendingTapAnswer): number {
  if (a.seq !== b.seq) return a.seq - b.seq;
  if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
  return a.clientAnswerId.localeCompare(b.clientAnswerId);
}

export function isIndexedDbAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

export function openOfflineDb(dbName: string = OFFLINE_DB_NAME): Promise<IDBPDatabase<OfflineDbSchema>> {
  return openDB<OfflineDbSchema>(dbName, OFFLINE_DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('walks')) {
        const walks = db.createObjectStore('walks', { keyPath: 'walkId' });
        walks.createIndex('by-savedAt', 'savedAt');
      }
      if (!db.objectStoreNames.contains('pendingTaps')) {
        const taps = db.createObjectStore('pendingTaps', { keyPath: 'clientAnswerId' });
        taps.createIndex('by-seq', 'seq');
        taps.createIndex('by-walkId', 'walkId');
      }
      if (!db.objectStoreNames.contains('packs')) {
        db.createObjectStore('packs', { keyPath: 'key' });
      }
    },
  });
}

class IndexedDbOfflineStore implements OfflineStore {
  private readonly dbPromise: Promise<IDBPDatabase<OfflineDbSchema>>;
  private lastSeq: number | null = null;

  constructor(dbName: string) {
    this.dbPromise = openOfflineDb(dbName);
  }

  async putWalk(walk: SavedWalkProgress): Promise<void> {
    const db = await this.dbPromise;
    await db.put('walks', cloneWalk(walk));
  }

  async getWalk(walkId: string): Promise<SavedWalkProgress | undefined> {
    const db = await this.dbPromise;
    const found = await db.get('walks', walkId);
    return found ? cloneWalk(found) : undefined;
  }

  async listWalks(): Promise<SavedWalkProgress[]> {
    const db = await this.dbPromise;
    const rows = await db.getAll('walks');
    return rows.map(cloneWalk);
  }

  async deleteWalk(walkId: string): Promise<void> {
    const db = await this.dbPromise;
    await db.delete('walks', walkId);
  }

  async putPendingTap(tap: PendingTapAnswer): Promise<void> {
    const clean = sanitizePendingTap(tap);
    if (this.lastSeq !== null && clean.seq > this.lastSeq) {
      this.lastSeq = clean.seq;
    }
    const db = await this.dbPromise;
    await db.put('pendingTaps', clean);
  }

  async listPendingTaps(walkId?: string): Promise<PendingTapAnswer[]> {
    const db = await this.dbPromise;
    const rows =
      walkId !== undefined
        ? await db.getAllFromIndex('pendingTaps', 'by-walkId', walkId)
        : await db.getAllFromIndex('pendingTaps', 'by-seq');
    return rows.map((row) => ({ ...row })).sort(comparePendingTaps);
  }

  async deletePendingTap(clientAnswerId: string): Promise<void> {
    const db = await this.dbPromise;
    await db.delete('pendingTaps', clientAnswerId);
  }

  async getNextTapSeq(): Promise<number> {
    if (this.lastSeq === null) {
      const existing = await this.listPendingTaps();
      let max = 0;
      for (const tap of existing) {
        if (tap.seq > max) max = tap.seq;
      }
      this.lastSeq = max;
    }
    this.lastSeq += 1;
    return this.lastSeq;
  }

  async putPack(snapshot: PackSnapshot): Promise<void> {
    const db = await this.dbPromise;
    await db.put('packs', clonePackSnapshot(snapshot));
  }

  async getPack(key: PackKey): Promise<PackSnapshot | undefined> {
    const db = await this.dbPromise;
    const found = await db.get('packs', key);
    return found ? clonePackSnapshot(found) : undefined;
  }

  async listPacks(): Promise<PackSnapshot[]> {
    const db = await this.dbPromise;
    const rows = await db.getAll('packs');
    return rows.map(clonePackSnapshot);
  }

  async deletePack(key: PackKey): Promise<void> {
    const db = await this.dbPromise;
    await db.delete('packs', key);
  }

  close(): void {
    void this.dbPromise.then((db) => db.close()).catch(() => undefined);
  }
}

/** Graceful in-memory fallback for tests and environments without IndexedDB. */
export class InMemoryOfflineStore implements OfflineStore {
  private readonly walks = new Map<string, SavedWalkProgress>();
  private readonly pendingTaps = new Map<string, PendingTapAnswer>();
  private readonly packs = new Map<string, PackSnapshot>();
  private lastSeq = 0;

  async putWalk(walk: SavedWalkProgress): Promise<void> {
    this.walks.set(walk.walkId, cloneWalk(walk));
  }

  async getWalk(walkId: string): Promise<SavedWalkProgress | undefined> {
    const found = this.walks.get(walkId);
    return found ? cloneWalk(found) : undefined;
  }

  async listWalks(): Promise<SavedWalkProgress[]> {
    return [...this.walks.values()].map(cloneWalk);
  }

  async deleteWalk(walkId: string): Promise<void> {
    this.walks.delete(walkId);
  }

  async putPendingTap(tap: PendingTapAnswer): Promise<void> {
    const clean = sanitizePendingTap(tap);
    if (clean.seq > this.lastSeq) {
      this.lastSeq = clean.seq;
    }
    this.pendingTaps.set(clean.clientAnswerId, clean);
  }

  async listPendingTaps(walkId?: string): Promise<PendingTapAnswer[]> {
    const rows: PendingTapAnswer[] = [];
    for (const tap of this.pendingTaps.values()) {
      if (walkId === undefined || tap.walkId === walkId) {
        rows.push({ ...tap });
      }
    }
    return rows.sort(comparePendingTaps);
  }

  async deletePendingTap(clientAnswerId: string): Promise<void> {
    this.pendingTaps.delete(clientAnswerId);
  }

  async getNextTapSeq(): Promise<number> {
    this.lastSeq += 1;
    return this.lastSeq;
  }

  async putPack(snapshot: PackSnapshot): Promise<void> {
    this.packs.set(snapshot.key, clonePackSnapshot(snapshot));
  }

  async getPack(key: PackKey): Promise<PackSnapshot | undefined> {
    const found = this.packs.get(key);
    return found ? clonePackSnapshot(found) : undefined;
  }

  async listPacks(): Promise<PackSnapshot[]> {
    return [...this.packs.values()].map(clonePackSnapshot);
  }

  async deletePack(key: PackKey): Promise<void> {
    this.packs.delete(key);
  }

  close(): void {
    // Nothing to close for in-memory storage.
  }
}

export function createInMemoryOfflineStore(): OfflineStore {
  return new InMemoryOfflineStore();
}

/** Uses IndexedDB when available and falls back to an in-memory store otherwise. */
export function createOfflineStore(dbName: string = OFFLINE_DB_NAME): OfflineStore {
  return isIndexedDbAvailable() ? new IndexedDbOfflineStore(dbName) : new InMemoryOfflineStore();
}
