import type { ContentPack } from '../api/contentPack.ts';
import type { BeatId, ClueKey, RecordedFinding } from '../walk/state/types.ts';

/** Unfinished walks expire after 24 hours (PRD: database & resume rules). */
export const WALK_EXPIRY_MS = 24 * 60 * 60 * 1000;

export const OFFLINE_DB_NAME = 'walk-the-plot-offline';
export const OFFLINE_DB_VERSION = 1;

export type PackKey = `${string}@${number}`;

export function makePackKey(packId: string, version: number): PackKey {
  return `${packId}@${version}`;
}

/** Snapshot of an in-progress (or ended) walk stored locally for resume. */
export interface SavedWalkProgress {
  readonly walkId: string;
  readonly walkToken: string;
  readonly packId: string;
  readonly packVersion: number;
  /** BCP 47 language tag from the content pack; never hardcoded. */
  readonly language: string;
  readonly isDemo: boolean;
  readonly lastCompletedBeatId: BeatId | null;
  readonly currentBeatId: BeatId;
  readonly steps: number;
  readonly acceptedBeats: readonly BeatId[];
  readonly completedBeats: readonly BeatId[];
  readonly findings: readonly RecordedFinding[];
  /** Epoch milliseconds when this snapshot was saved. */
  readonly savedAt: number;
  readonly ended: boolean;
  /** Missing in records saved by older versions. */
  readonly activeSeconds?: number;
  /** The walk ended, but the server has not confirmed the finish yet. */
  readonly finishOwed?: boolean;
}

/** Waiting tap answer persisted for ordered replay; never holds audio blobs. */
export interface PendingTapAnswer {
  /** Client-generated UUID sent as `clientAnswerId` for server idempotency. */
  readonly clientAnswerId: string;
  readonly walkId: string;
  readonly beatId: BeatId;
  readonly clueKey: ClueKey;
  readonly lat?: number;
  readonly lng?: number;
  readonly accuracyM?: number;
  /** Epoch milliseconds when the tap was queued. */
  readonly createdAt: number;
  /** Strictly increasing sequence number used to replay taps in order. */
  readonly seq: number;
}

/** Input accepted when enqueueing a waiting tap answer. */
export interface PendingTapInput {
  readonly clientAnswerId: string;
  readonly walkId: string;
  readonly beatId: BeatId;
  readonly clueKey: ClueKey;
  readonly lat?: number;
  readonly lng?: number;
  readonly accuracyM?: number;
  readonly createdAt?: number;
}

/** Immutable content-pack snapshot pinned by `packId@version`. */
export interface PackSnapshot {
  readonly key: PackKey;
  readonly pack: ContentPack;
  readonly cachedAt: number;
}

export interface ResumableWalk {
  readonly progress: SavedWalkProgress;
  readonly pack: ContentPack | null;
  readonly pendingTapCount: number;
}

export interface OfflineStore {
  putWalk(walk: SavedWalkProgress): Promise<void>;
  getWalk(walkId: string): Promise<SavedWalkProgress | undefined>;
  listWalks(): Promise<SavedWalkProgress[]>;
  deleteWalk(walkId: string): Promise<void>;

  putPendingTap(tap: PendingTapAnswer): Promise<void>;
  listPendingTaps(walkId?: string): Promise<PendingTapAnswer[]>;
  deletePendingTap(clientAnswerId: string): Promise<void>;
  getNextTapSeq(): Promise<number>;

  putPack(snapshot: PackSnapshot): Promise<void>;
  getPack(key: PackKey): Promise<PackSnapshot | undefined>;
  listPacks(): Promise<PackSnapshot[]>;
  deletePack(key: PackKey): Promise<void>;

  close(): void;
}

export class OfflineQueueError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OfflineQueueError';
  }
}
