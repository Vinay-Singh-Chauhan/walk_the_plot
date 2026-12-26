import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getLocaleMeta } from '../i18n/index.ts';
import { WALK_EXPIRY_MS, createInMemoryOfflineStore, type SavedWalkProgress } from '../offline/index.ts';
import {
  PACK_STORAGE_KEY,
  findCredentials,
  findStoryLanguage,
  loadResumeOffer,
  packUrlFor,
  resumeSession,
  startSession,
} from './session.ts';

const TOKEN = 'token-token-token-token-token-token';
const NOW = 1_800_000_000_000;

const started = {
  walkId: 'w1',
  token: TOKEN,
  packUrl: '/packs/p/1/pack.json',
  packId: 'p',
  packVersion: 1,
  isDemo: false,
};

const progress = (over: Partial<SavedWalkProgress> = {}): SavedWalkProgress => ({
  walkId: 'w1',
  walkToken: TOKEN,
  packId: 'p',
  packVersion: 1,
  language: 'hi-IN',
  isDemo: false,
  lastCompletedBeatId: 'B1',
  currentBeatId: 'B2',
  steps: 42,
  acceptedBeats: [],
  completedBeats: ['B1'],
  findings: [],
  savedAt: NOW,
  ended: false,
  ...over,
});

beforeEach(() => localStorage.clear());

describe('startSession', () => {
  it('sends the language and the demo flag and keeps the token out of storage', async () => {
    const startWalk = vi.fn().mockResolvedValue(started);
    const live = await startSession({ startWalk }, { language: 'hi-IN', demo: true }, localStorage);
    expect(startWalk.mock.calls[0][0]).toEqual({ language: 'hi-IN', demo: true });
    expect(live).toMatchObject({ walk: { walkId: 'w1', language: 'hi-IN' }, resumed: false, ended: null });
    expect(JSON.stringify({ ...localStorage })).not.toContain(TOKEN);
  });

  it("prefers the pack's own language", async () => {
    const startWalk = vi.fn().mockResolvedValue({ ...started, language: 'ta-IN' });
    expect((await startSession({ startWalk }, { language: 'hi-IN', demo: false })).walk.language).toBe('ta-IN');
  });

  it('still starts when storage is full', async () => {
    const setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
    const startWalk = vi.fn().mockResolvedValue(started);
    await expect(startSession({ startWalk }, { language: 'hi-IN', demo: false }, { setItem })).resolves.toBeTruthy();
  });
});

describe('resume', () => {
  it('uses the remembered pack address, else the published pattern', () => {
    expect(packUrlFor('p', 2, localStorage)).toBe('/packs/p/v2/pack.json');
    localStorage.setItem(PACK_STORAGE_KEY, JSON.stringify({ packId: 'p', packVersion: 2, packUrl: '/x.json' }));
    expect(packUrlFor('p', 2, localStorage)).toBe('/x.json');
    expect(packUrlFor('p', 3, localStorage)).toBe('/packs/p/v3/pack.json');
    localStorage.setItem(PACK_STORAGE_KEY, '{broken');
    expect(packUrlFor('p', 2, localStorage)).toBe('/packs/p/v2/pack.json');
  });

  it('rebuilds a session from saved progress', () => {
    expect(resumeSession(progress({ isDemo: true }))).toMatchObject({
      resumed: true,
      ended: null,
      walk: { walkId: 'w1', token: TOKEN, isDemo: true, packUrl: '/packs/p/v1/pack.json' },
    });
  });

  it('offers only unfinished walks, and nothing when the store fails', async () => {
    const store = createInMemoryOfflineStore();
    await store.putWalk(progress({ walkId: 'done', ended: true, savedAt: NOW + 5 }));
    expect(await loadResumeOffer(store, NOW)).toBeNull();
    await store.putWalk(progress());
    expect((await loadResumeOffer(store, NOW))?.walkId).toBe('w1');
    vi.spyOn(store, 'listWalks').mockRejectedValue(new Error('blocked'));
    expect(await loadResumeOffer(store, NOW)).toBeNull();
  });
});

describe('findCredentials', () => {
  it('uses the live session first', async () => {
    const live = resumeSession(progress({ walkId: 'live' }));
    expect(await findCredentials(live, createInMemoryOfflineStore(), NOW)).toEqual({ walkId: 'live', token: TOKEN });
  });

  it('falls back to the latest saved walk within 24 hours, finished or not', async () => {
    const store = createInMemoryOfflineStore();
    await store.putWalk(progress({ walkId: 'old', savedAt: NOW - WALK_EXPIRY_MS - 1 }));
    expect(await findCredentials(null, store, NOW)).toBeNull();
    await store.putWalk(progress({ walkId: 'a', savedAt: NOW - 10 }));
    await store.putWalk(progress({ walkId: 'b', savedAt: NOW - 5, ended: true }));
    expect((await findCredentials(null, store, NOW))?.walkId).toBe('b');
  });
});

describe('findStoryLanguage', () => {
  const en = getLocaleMeta('en');
  const hi = getLocaleMeta('hi');

  it('names another language only when its pack is really there', async () => {
    const fetchImpl = vi.fn(async () => Response.json({ language: 'hi-IN' }));
    expect(await findStoryLanguage([en, hi], 'en-IN', fetchImpl)).toBe(hi);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('is not fooled by the single-page fallback or a dead network', async () => {
    const html = async () => new Response('<!doctype html>', { status: 200 });
    expect(await findStoryLanguage([en, hi], 'en-IN', html)).toBeNull();
    const dead = async () => Promise.reject(new TypeError('Failed to fetch'));
    expect(await findStoryLanguage([en, hi], 'en-IN', dead)).toBeNull();
  });
});
