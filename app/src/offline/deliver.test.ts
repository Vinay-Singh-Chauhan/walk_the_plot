import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client.ts';
import { createInMemoryOfflineStore, deliverOwedWalks, enqueuePendingTap, type SavedWalkProgress } from './index.ts';

const walk = (over: Partial<SavedWalkProgress> = {}): SavedWalkProgress => ({
  walkId: 'w1',
  walkToken: 'token-1',
  packId: 'p',
  packVersion: 1,
  language: 'hi-IN',
  isDemo: false,
  lastCompletedBeatId: 'B1',
  currentBeatId: 'B2',
  steps: 420,
  activeSeconds: 95,
  acceptedBeats: [],
  completedBeats: ['B1'],
  findings: [],
  savedAt: 1,
  ended: true,
  finishOwed: true,
  ...over,
});

function setup(fail: { tap?: unknown; finish?: unknown } = {}) {
  const store = createInMemoryOfflineStore();
  const calls: string[] = [];
  const api = {
    submitTapAnswer: vi.fn(async (_walkId: string, _token: string, input: { clientAnswerId: string }) => {
      calls.push(input.clientAnswerId);
      if (fail.tap) throw fail.tap;
    }),
    finishWalk: vi.fn(async () => {
      calls.push('finish');
      if (fail.finish) throw fail.finish;
    }),
  };
  const tap = (clientAnswerId: string) =>
    enqueuePendingTap(store, { clientAnswerId, walkId: 'w1', beatId: 'Q1', clueKey: 'POTHOLE' });
  return { store, calls, api, tap, deliver: () => deliverOwedWalks(store, api as never) };
}

describe('deliverOwedWalks', () => {
  it('sends waiting taps in order, then the finish, and only once', async () => {
    const { store, calls, api, tap, deliver } = setup();
    await store.putWalk(walk());
    await tap('a1');
    await tap('a2');

    expect(await deliver()).toEqual({ delivered: ['w1'], remaining: 0 });
    expect(calls).toEqual(['a1', 'a2', 'finish']);
    expect(api.finishWalk).toHaveBeenCalledWith('w1', 'token-1', { steps: 420, activeSeconds: 95 }, expect.anything());
    expect(await store.listPendingTaps()).toEqual([]);

    expect(await deliver()).toEqual({ delivered: [], remaining: 0 });
    expect(calls).toHaveLength(3);
  });

  it('keeps everything when the network fails, and never finishes before the taps are in', async () => {
    const { store, calls, tap, deliver } = setup({ tap: new TypeError('offline') });
    await store.putWalk(walk());
    await tap('a1');
    expect(await deliver()).toEqual({ delivered: [], remaining: 1 });
    expect(calls).toEqual(['a1']);
    expect((await store.getWalk('w1'))?.finishOwed).toBe(true);
    expect(await store.listPendingTaps('w1')).toHaveLength(1);
  });

  it('stops asking when the server refuses for good', async () => {
    const { store, deliver } = setup({ finish: new ApiError(404, null) });
    await store.putWalk(walk());
    expect(await deliver()).toEqual({ delivered: ['w1'], remaining: 0 });
    expect((await store.getWalk('w1'))?.finishOwed).toBe(false);
  });

  it('leaves unfinished walks and delivered walks alone', async () => {
    const { store, calls, deliver } = setup();
    await store.putWalk(walk({ walkId: 'open', ended: false, finishOwed: false }));
    await store.putWalk(walk({ walkId: 'done', finishOwed: false }));
    expect(await deliver()).toEqual({ delivered: [], remaining: 0 });
    expect(calls).toEqual([]);
  });
});
