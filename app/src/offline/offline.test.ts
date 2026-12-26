import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client.ts';
import type { ContentPack } from '../api/contentPack.ts';
import type { AnswerResult } from '../api/client.ts';
import {
  WALK_EXPIRY_MS,
  bindOnlineSync,
  createInMemoryOfflineStore,
  createOfflineStore,
  enqueuePendingTap,
  flushPendingTaps,
  isIndexedDbAvailable,
  loadResumableWalk,
  makePackKey,
  markWalkEnded,
  savePackSnapshot,
  saveProgress,
  shouldFallbackVoiceToTap,
  toTapAnswer,
  type SavedWalkProgress,
} from './index.ts';

const SHA_A = 'a'.repeat(64);

function makePack(overrides: Partial<ContentPack> = {}): ContentPack {
  return {
    packId: 'gayab-ghanti',
    version: 1,
    title: 'Gayab Ghanti',
    language: 'hi-IN',
    mode: 'STREET_STORY',
    evaluator: 'STREET',
    firstBeat: 'B1',
    beats: [
      {
        id: 'B1',
        type: 'NARRATION',
        audio: { file: 'audio/b1.mp3', caption: 'Line 1', durationMs: 4000, sha256: SHA_A },
        next: 'Q1',
      },
      {
        id: 'Q1',
        type: 'QUESTION',
        audio: { file: 'audio/q1.mp3', caption: 'Question 1', durationMs: 3000, sha256: SHA_A },
        next: 'END',
        question: 'Aage raasta kaisa hai?',
        clues: {
          POTHOLE: [{ file: 'audio/p.mp3', caption: 'Pothole clue', durationMs: 2500, sha256: SHA_A }],
          GARBAGE: [{ file: 'audio/g.mp3', caption: 'Garbage clue', durationMs: 2500, sha256: SHA_A }],
          STREETLIGHT: [{ file: 'audio/s.mp3', caption: 'Light clue', durationMs: 2500, sha256: SHA_A }],
          CLEAR: [{ file: 'audio/c.mp3', caption: 'Clear clue', durationMs: 2500, sha256: SHA_A }],
        },
      },
      {
        id: 'END',
        type: 'ENDING',
        audio: { file: 'audio/end.mp3', caption: 'Ending', durationMs: 5000, sha256: SHA_A },
      },
    ],
    ...overrides,
  };
}

function makeProgress(overrides: Partial<SavedWalkProgress> = {}): SavedWalkProgress {
  return {
    walkId: '11111111-1111-4111-8111-111111111111',
    walkToken: 'tok-example-value',
    packId: 'gayab-ghanti',
    packVersion: 1,
    language: 'hi-IN',
    isDemo: false,
    lastCompletedBeatId: 'B1',
    currentBeatId: 'Q1',
    steps: 142,
    acceptedBeats: ['B1'],
    completedBeats: ['B1'],
    findings: [],
    savedAt: 1_000_000,
    ended: false,
    ...overrides,
  };
}

function makeAnswerResult(clientAnswerId: string, beatId: string): AnswerResult {
  return {
    answerId: '99999999-9999-4999-8999-999999999999',
    clientAnswerId,
    beatId,
    outcome: 'PROBLEM',
    transcript: null,
    findings: [{ type: 'POTHOLE', confidence: 1, reportId: '88888888-8888-4888-8888-888888888888' }],
    clueKey: 'POTHOLE',
    echoAudioUrl: null,
  };
}

describe('offline walk resume', () => {
  it('reopening the app resumes from the last completed beat', async () => {
    const store = createInMemoryOfflineStore();
    const pack = makePack({ language: 'ta-IN', version: 2 });
    const progress = makeProgress({
      packVersion: 2,
      language: 'ta-IN',
      lastCompletedBeatId: 'Q1',
      currentBeatId: 'END',
      steps: 318,
      acceptedBeats: ['B1', 'Q1'],
      completedBeats: ['B1', 'Q1'],
      findings: [{ type: 'POTHOLE', confidence: 0.95, reportId: 'rep-1' }],
      savedAt: 5_000_000,
    });

    await saveProgress(store, progress, pack);

    const resumed = await loadResumableWalk(store, 5_000_000 + 60_000);
    expect(resumed).not.toBeNull();
    expect(resumed?.progress.lastCompletedBeatId).toBe('Q1');
    expect(resumed?.progress.currentBeatId).toBe('END');
    expect(resumed?.progress.steps).toBe(318);
    expect(resumed?.progress.packId).toBe('gayab-ghanti');
    expect(resumed?.progress.packVersion).toBe(2);
    expect(resumed?.progress.language).toBe('ta-IN');
    expect(resumed?.progress.findings).toEqual([{ type: 'POTHOLE', confidence: 0.95, reportId: 'rep-1' }]);
    expect(resumed?.pack).toEqual(pack);
    expect(resumed?.pendingTapCount).toBe(0);
  });

  it('keeps the pinned pack version intact even when a newer version is saved', async () => {
    const store = createInMemoryOfflineStore();
    const v1 = makePack({ version: 1, title: 'Version 1' });
    const v2 = makePack({ version: 2, title: 'Version 2' });

    await saveProgress(store, makeProgress({ packVersion: 1, savedAt: 1000 }), v1);
    await savePackSnapshot(store, v2, 2000);

    const resumed = await loadResumableWalk(store, 3000);
    expect(resumed?.pack?.version).toBe(1);
    expect(resumed?.pack?.title).toBe('Version 1');
    expect((await store.getPack(makePackKey('gayab-ghanti', 2)))?.pack.title).toBe('Version 2');
  });

  it('preserves an already-pinned immutable pack snapshot when saved again', async () => {
    const store = createInMemoryOfflineStore();
    const original = makePack({ version: 1, title: 'Original v1' });
    const mutated = makePack({ version: 1, title: 'Tampered v1' });

    await savePackSnapshot(store, original, 1000);
    await savePackSnapshot(store, mutated, 2000);

    expect((await store.getPack(makePackKey('gayab-ghanti', 1)))?.pack.title).toBe('Original v1');
  });

  it('rejects saving a pack whose id or version does not match the walk snapshot', async () => {
    const store = createInMemoryOfflineStore();
    const wrongVersion = makePack({ version: 9 });

    await expect(saveProgress(store, makeProgress({ packVersion: 1 }), wrongVersion)).rejects.toThrow(/pack/i);
  });

  it('returns null for walks that are ended or expired past 24 hours', async () => {
    const store = createInMemoryOfflineStore();
    const savedAt = 10_000_000;

    await saveProgress(store, makeProgress({ walkId: 'w-expired', savedAt }), makePack());
    expect(await loadResumableWalk(store, savedAt + WALK_EXPIRY_MS)).not.toBeNull();
    expect(await loadResumableWalk(store, savedAt + WALK_EXPIRY_MS + 1)).toBeNull();

    const freshStore = createInMemoryOfflineStore();
    await saveProgress(
      freshStore,
      makeProgress({ walkId: 'w-ended', savedAt: savedAt + 5000, ended: true }),
      makePack(),
    );
    expect(await loadResumableWalk(freshStore, savedAt + 6000)).toBeNull();
  });

  it('selects the most recently saved unfinished walk', async () => {
    const store = createInMemoryOfflineStore();
    const v1 = makePack({ version: 1 });
    const v2 = makePack({ version: 2, language: 'mr-IN' });

    await saveProgress(store, makeProgress({ walkId: 'w-old', savedAt: 1000, packVersion: 1 }), v1);
    await saveProgress(
      store,
      makeProgress({ walkId: 'w-new', savedAt: 2000, packVersion: 2, language: 'mr-IN', lastCompletedBeatId: 'B1' }),
      v2,
    );

    const resumed = await loadResumableWalk(store, 2500);
    expect(resumed?.progress.walkId).toBe('w-new');
    expect(resumed?.progress.language).toBe('mr-IN');
    expect(resumed?.pack?.version).toBe(2);
  });

  it('markWalkEnded clears obsolete pack pin only when no active walk still needs it', async () => {
    const store = createInMemoryOfflineStore();
    const v1 = makePack({ version: 1 });
    const v2 = makePack({ version: 2 });

    await saveProgress(store, makeProgress({ walkId: 'w1', packVersion: 1, savedAt: 1000 }), v1);
    await saveProgress(store, makeProgress({ walkId: 'w2', packVersion: 1, savedAt: 1500 }), v1);
    await savePackSnapshot(store, v2, 2000);

    // Ending w1 keeps v1 because w2 is still active on v1.
    await markWalkEnded(store, 'w1', 2500);
    expect(await store.getPack(makePackKey('gayab-ghanti', 1))).toBeDefined();
    expect(await store.getPack(makePackKey('gayab-ghanti', 2))).toBeDefined();

    // Ending w2 frees v1, while leaving preloaded v2 untouched.
    await markWalkEnded(store, 'w2', 3000);
    expect(await store.getPack(makePackKey('gayab-ghanti', 1))).toBeUndefined();
    expect(await store.getPack(makePackKey('gayab-ghanti', 2))).toBeDefined();
    expect((await store.getWalk('w2'))?.ended).toBe(true);
    expect(await loadResumableWalk(store, 3100)).toBeNull();
  });

  it('does not mutate stored progress when caller mutates input arrays afterwards', async () => {
    const store = createInMemoryOfflineStore();
    const progress = makeProgress({ completedBeats: ['B1'], acceptedBeats: ['B1'], findings: [] });
    await saveProgress(store, progress);

    (progress.completedBeats as string[]).push('Q1');
    const loaded = await store.getWalk(progress.walkId);
    expect(loaded?.completedBeats).toEqual(['B1']);
  });
});

describe('offline pending tap queue', () => {
  it('replays pending taps strictly in order with original clientAnswerId and never stores audio blobs', async () => {
    const store = createInMemoryOfflineStore();
    const tap1 = await enqueuePendingTap(store, {
      clientAnswerId: 'cid-1',
      walkId: 'w1',
      beatId: 'Q1',
      clueKey: 'POTHOLE',
      lat: 28.61,
      lng: 77.21,
      accuracyM: 8,
      createdAt: 100,
    });
    const tap2 = await enqueuePendingTap(store, {
      clientAnswerId: 'cid-2',
      walkId: 'w1',
      beatId: 'Q2',
      clueKey: 'STREETLIGHT',
      createdAt: 200,
    });

    expect(tap1.seq).toBeLessThan(tap2.seq);
    expect(toTapAnswer(tap1)).toEqual({
      clientAnswerId: 'cid-1',
      beatId: 'Q1',
      choice: 'POTHOLE',
      lat: 28.61,
      lng: 77.21,
      accuracyM: 8,
    });

    // Runtime guard: audio blobs or recording fields must never enter IndexedDB.
    await expect(
      enqueuePendingTap(store, {
        clientAnswerId: 'cid-bad',
        walkId: 'w1',
        beatId: 'Q3',
        clueKey: 'GARBAGE',
        audio: new Blob(['fake-audio'], { type: 'audio/webm' }),
      } as never),
    ).rejects.toThrow(/audio|blob/i);

    expect(await store.listPendingTaps()).toHaveLength(2);

    const received: Array<{ id: string; clueKey: string }> = [];
    const result = await flushPendingTaps(store, async (tap) => {
      received.push({ id: tap.clientAnswerId, clueKey: tap.clueKey });
      expect('audio' in tap).toBe(false);
      expect('audioBlob' in tap).toBe(false);
      expect('recording' in tap).toBe(false);
      return makeAnswerResult(tap.clientAnswerId, tap.beatId);
    });

    expect(received).toEqual([
      { id: 'cid-1', clueKey: 'POTHOLE' },
      { id: 'cid-2', clueKey: 'STREETLIGHT' },
    ]);
    expect(result.sent).toEqual(['cid-1', 'cid-2']);
    expect(result.conflicts).toEqual([]);
    expect(result.remaining).toBe(0);
    expect(result.stoppedOnError).toBeNull();
    expect(await store.listPendingTaps()).toEqual([]);
  });

  it('pauses on transient failure without losing remaining taps', async () => {
    const store = createInMemoryOfflineStore();
    await enqueuePendingTap(store, { clientAnswerId: 'cid-1', walkId: 'w1', beatId: 'Q1', clueKey: 'POTHOLE' });
    await enqueuePendingTap(store, { clientAnswerId: 'cid-2', walkId: 'w1', beatId: 'Q2', clueKey: 'GARBAGE' });
    await enqueuePendingTap(store, { clientAnswerId: 'cid-3', walkId: 'w1', beatId: 'Q3', clueKey: 'CLEAR' });

    const networkError = new TypeError('Failed to fetch');
    const calls: string[] = [];
    const paused = vi.fn();

    const firstFlush = await flushPendingTaps(
      store,
      async (tap) => {
        calls.push(tap.clientAnswerId);
        if (tap.clientAnswerId === 'cid-2') throw networkError;
      },
      { onPaused: paused },
    );

    expect(calls).toEqual(['cid-1', 'cid-2']);
    expect(firstFlush.sent).toEqual(['cid-1']);
    expect(firstFlush.remaining).toBe(2);
    expect(firstFlush.stoppedOnError).toBe(networkError);
    expect(paused).toHaveBeenCalledTimes(1);

    const remaining = await store.listPendingTaps();
    expect(remaining.map((t) => t.clientAnswerId)).toEqual(['cid-2', 'cid-3']);
  });

  it('drops a duplicate on permanent 409 conflict and continues flushing', async () => {
    const store = createInMemoryOfflineStore();
    await enqueuePendingTap(store, { clientAnswerId: 'cid-1', walkId: 'w1', beatId: 'Q1', clueKey: 'POTHOLE' });
    await enqueuePendingTap(store, { clientAnswerId: 'cid-2', walkId: 'w1', beatId: 'Q2', clueKey: 'CLEAR' });

    const synced: Array<{ id: string; outcome: string }> = [];
    const res = await flushPendingTaps(
      store,
      async (tap) => {
        if (tap.clientAnswerId === 'cid-1') {
          throw new ApiError(409, {
            type: 'https://walktheplot.app/errors/answer-already-accepted',
            title: 'Already accepted',
            status: 409,
            code: 'ANSWER_ALREADY_ACCEPTED',
            requestId: 'req-1',
          });
        }
      },
      { onSynced: (tap, outcome) => synced.push({ id: tap.clientAnswerId, outcome }) },
    );

    expect(res.sent).toEqual(['cid-2']);
    expect(res.conflicts).toEqual(['cid-1']);
    expect(res.remaining).toBe(0);
    expect(res.stoppedOnError).toBeNull();
    expect(synced).toEqual([
      { id: 'cid-1', outcome: 'conflict' },
      { id: 'cid-2', outcome: 'sent' },
    ]);
    expect(await store.listPendingTaps()).toEqual([]);
  });

  it('serializes concurrent flush calls without double-sending', async () => {
    const store = createInMemoryOfflineStore();
    await enqueuePendingTap(store, { clientAnswerId: 'cid-1', walkId: 'w1', beatId: 'Q1', clueKey: 'POTHOLE' });
    await enqueuePendingTap(store, { clientAnswerId: 'cid-2', walkId: 'w1', beatId: 'Q2', clueKey: 'GARBAGE' });

    let inFlight = 0;
    let maxInFlight = 0;
    const sentIds: string[] = [];

    const sendFn = async (tap: { clientAnswerId: string }) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 15));
      sentIds.push(tap.clientAnswerId);
      inFlight -= 1;
    };

    const [r1, r2] = await Promise.all([flushPendingTaps(store, sendFn), flushPendingTaps(store, sendFn)]);

    expect(maxInFlight).toBe(1);
    expect(sentIds).toEqual(['cid-1', 'cid-2']);
    expect([...r1.sent, ...r2.sent]).toEqual(['cid-1', 'cid-2']);
    expect(await store.listPendingTaps()).toEqual([]);
  });

  it('does not hammer the server on overlapping flush after a transient failure', async () => {
    const store = createInMemoryOfflineStore();
    await enqueuePendingTap(store, { clientAnswerId: 'cid-1', walkId: 'w1', beatId: 'Q1', clueKey: 'POTHOLE' });

    let attempts = 0;
    const sendFn = async () => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      throw new Error('503 Service Unavailable');
    };

    const [r1, r2] = await Promise.all([flushPendingTaps(store, sendFn), flushPendingTaps(store, sendFn)]);

    expect(attempts).toBe(1);
    expect(r1.stoppedOnError).toBeInstanceOf(Error);
    expect(r2.skippedAsBusy).toBe(true);
    expect(await store.listPendingTaps()).toHaveLength(1);
  });

  it('binds to online events and unsubscribes cleanly', async () => {
    const store = createInMemoryOfflineStore();
    await enqueuePendingTap(store, { clientAnswerId: 'cid-1', walkId: 'w1', beatId: 'Q1', clueKey: 'CLEAR' });

    const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
    const fakeTarget = {
      addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
        let set = listeners.get(type);
        if (!set) {
          set = new Set();
          listeners.set(type, set);
        }
        set.add(listener);
      },
      removeEventListener(type: string, listener: EventListenerOrEventListenerObject) {
        listeners.get(type)?.delete(listener);
      },
    };

    const onResult = vi.fn();
    const sent: string[] = [];
    const unsubscribe = bindOnlineSync(
      store,
      async (tap) => {
        sent.push(tap.clientAnswerId);
      },
      { target: fakeTarget, onResult },
    );

    const handlers = [...(listeners.get('online') ?? [])];
    expect(handlers).toHaveLength(1);
    for (const h of handlers) {
      if (typeof h === 'function') h(new Event('online'));
    }

    await vi.waitFor(() => expect(onResult).toHaveBeenCalledTimes(1));
    expect(sent).toEqual(['cid-1']);

    unsubscribe();
    expect(listeners.get('online')?.size ?? 0).toBe(0);
  });
});

describe('offline voice fallback and store factory', () => {
  it('shouldFallbackVoiceToTap returns true when offline and false when online', () => {
    expect(shouldFallbackVoiceToTap(false)).toBe(true);
    expect(shouldFallbackVoiceToTap(true)).toBe(false);
  });

  it('falls back to in-memory store when IndexedDB is unavailable', async () => {
    expect(isIndexedDbAvailable()).toBe(false);
    const store = createOfflineStore();
    await saveProgress(store, makeProgress());
    expect((await loadResumableWalk(store, 1_000_000 + 10))?.progress.lastCompletedBeatId).toBe('B1');
    store.close();
  });
});
