import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  ActivityLog,
  DEFAULT_SETTINGS,
  InMemoryActivityStore,
  addDays,
  emptyDay,
  localDate,
  readSettings,
  summarize,
  writeSettings,
  type DayRecord,
} from '../activity/index.ts';
import { createApiClient } from '../api/client.ts';
import { handlers, resetMockState } from '../api/mocks/handlers.ts';
import { markSolved, readSolved } from '../cases/index.ts';
import { Account } from './account.ts';
import { AndroidGoogleSignIn, FakeGoogleSignIn, createGoogleSignIn, type IdTokenResult } from './google.ts';
import { historyRanges, otherDevices, unsentDays, withOthers } from './merge.ts';
import { ACCOUNT_STORAGE_KEY, readAccount } from './saved.ts';

const server = setupServer(...handlers);
const api = createApiClient({ baseUrl: 'http://localhost' });
const NOW = new Date(2026, 11, 31, 12).getTime();
const TODAY = localDate(NOW);

class MemoryStorage implements Storage {
  private readonly items = new Map<string, string>();
  get length() {
    return this.items.size;
  }
  clear = () => this.items.clear();
  getItem = (key: string) => this.items.get(key) ?? null;
  key = (index: number) => [...this.items.keys()][index] ?? null;
  removeItem = (key: string) => void this.items.delete(key);
  setItem = (key: string, value: string) => void this.items.set(key, value);
}

/** One phone with its own storage; all phones use the same Google account. */
function phone(google = new FakeGoogleSignIn(), store = new InMemoryActivityStore()) {
  const storage = new MemoryStorage();
  const log = new ActivityLog(
    store,
    () => null,
    () => NOW,
  );
  const onSolved = vi.fn();
  const account = new Account({ api, google, log, storage, now: () => NOW, onSolved });
  const walk = async (seconds: number, daysAgo = 0) => {
    const at = NOW - daysAgo * 86_400_000;
    await log.addActivity({ from: at - seconds * 1000, to: at, steps: seconds * 2, activeSeconds: seconds });
    await log.endWalk(seconds, at);
  };
  const shown = async () => summarize(account.view(await log.read()), TODAY, 0.7);
  return { storage, store, log, account, onSolved, walk, shown };
}

async function signedIn(from = phone()) {
  await from.account.signIn();
  await from.account.sync();
  return from;
}

const day = (date: string, seconds: number, extra: Partial<DayRecord> = {}): DayRecord => ({
  ...emptyDay(date),
  steps: seconds * 2,
  activeSeconds: seconds,
  walks: 1,
  longestWalkSeconds: seconds,
  ...extra,
});

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetMockState();
});
afterAll(() => server.close());

describe('Account', () => {
  it('starts signed out and sends nothing', async () => {
    const seen = vi.fn();
    server.events.on('request:start', seen);
    const { account, walk } = phone();
    const stop = account.follow();
    await walk(700);
    await account.sync();
    stop();
    server.events.removeAllListeners();
    expect(account.getState().signedIn).toBe(false);
    expect(seen).not.toHaveBeenCalled();
  });

  it('signs in, shows the email and backs up what is already on the phone', async () => {
    const a = phone();
    await a.walk(700);
    await signedIn(a);
    expect(a.account.getState()).toMatchObject({ signedIn: true, email: 'walker@example.com', sync: 'synced' });
    const token = readAccount(a.storage)?.token ?? '';
    expect((await api.listDays(token, TODAY, TODAY)).days[0]).toMatchObject({ steps: 1400, activeSeconds: 700 });
  });

  it('adds up two phones without counting any step twice, however often they sync', async () => {
    const a = phone();
    await a.walk(400);
    await signedIn(a);
    const b = phone();
    await b.walk(300);
    await signedIn(b);
    for (const p of [a, b, a, b, a]) await p.account.sync();
    for (const p of [a, b]) {
      expect((await p.shown()).totals).toMatchObject({ steps: 1400, activeSeconds: 700, walks: 2 });
      // Ten minutes together make a walk day.
      expect((await p.shown()).currentStreak).toBe(1);
      expect((await p.shown()).bests.longestWalkSeconds).toBe(400);
    }
    // The phone's own record stays its own.
    expect((await a.log.read())[TODAY]).toMatchObject({ steps: 800 });
  });

  it('counts a walk that is not backed up yet', async () => {
    const a = await signedIn();
    const b = phone();
    await b.walk(300);
    await signedIn(b);
    await a.account.sync();
    await a.walk(400);
    expect((await a.shown()).totals.steps).toBe(1400);
  });

  it('backs up again when a walk ends, but not on every step', async () => {
    const a = await signedIn();
    const stop = a.account.follow();
    await a.log.read();
    const sync = vi.spyOn(a.account, 'sync');
    await a.log.addActivity({ from: NOW - 60_000, to: NOW, steps: 100, activeSeconds: 60 });
    expect(sync).not.toHaveBeenCalled();
    await a.log.endWalk(60, NOW);
    expect(sync).toHaveBeenCalledTimes(1);
    stop();
  });

  it('uploads a day only when it changed', async () => {
    const a = phone();
    await a.walk(700);
    await signedIn(a);
    const putDays = vi.spyOn(api, 'putDays');
    await a.account.sync();
    expect(putDays).not.toHaveBeenCalled();
    await a.walk(60);
    await a.account.sync();
    expect(putDays).toHaveBeenCalledTimes(1);
    putDays.mockRestore();
  });

  it('sends a long history in parts of 100 days', async () => {
    const a = phone();
    await a.store.putDays(Array.from({ length: 250 }, (_, i) => day(addDays(TODAY, -i), 600)));
    const putDays = vi.spyOn(api, 'putDays');
    await signedIn(a);
    expect(putDays.mock.calls.map(([, , days]) => days.length)).toEqual([100, 100, 50]);
    putDays.mockRestore();
  });

  it('brings solved cases to a new phone, and never loses one', async () => {
    const a = phone();
    markSolved(a.storage, [], 'gayab-ghanti');
    await signedIn(a);
    const b = phone();
    await signedIn(b);
    expect(readSolved(b.storage)).toEqual(['gayab-ghanti']);
    expect(b.onSolved).toHaveBeenLastCalledWith(['gayab-ghanti']);
    markSolved(b.storage, ['gayab-ghanti'], 'ulti-ghadi');
    await b.account.sync();
    await a.account.sync();
    expect(readSolved(a.storage)).toEqual(['gayab-ghanti', 'ulti-ghadi']);
  });

  it('ignores solved cases this app version does not know', async () => {
    const a = await signedIn();
    await api.addProgress(readAccount(a.storage)?.token ?? '', ['from-the-future']);
    await a.account.sync();
    expect(a.account.getState().sync).toBe('synced');
    expect(readSolved(a.storage)).toEqual([]);
  });

  it('takes the height to a new phone, and a change or removal back', async () => {
    const a = phone();
    writeSettings(a.storage, { ...DEFAULT_SETTINGS, heightCm: 168 });
    await signedIn(a);
    const b = await signedIn();
    expect(readSettings(b.storage).heightCm).toBe(168);
    expect(b.account.getState().heightRevision).toBe(1);
    writeSettings(b.storage, { ...readSettings(b.storage), heightCm: null });
    b.account.heightChanged();
    await b.account.sync();
    await a.account.sync();
    expect(readSettings(a.storage).heightCm).toBeNull();
  });

  it('keeps reminders when a height arrives', async () => {
    const a = phone();
    writeSettings(a.storage, { ...DEFAULT_SETTINGS, heightCm: 180 });
    await signedIn(a);
    const b = phone();
    const reminder = { id: 'r1', weekdays: [1], hour: 7, minute: 0, enabled: true };
    writeSettings(b.storage, { ...DEFAULT_SETTINGS, reminders: [reminder] });
    await signedIn(b);
    expect(readSettings(b.storage)).toMatchObject({ heightCm: 180, reminders: [reminder] });
  });

  it('signs out without losing anything on the phone, and can sign in again', async () => {
    const a = phone();
    await a.walk(700);
    await signedIn(a);
    const token = readAccount(a.storage)?.token ?? '';
    await a.account.signOut();
    expect(a.storage.getItem(ACCOUNT_STORAGE_KEY)).toBeNull();
    await expect(api.getAccount(token)).rejects.toMatchObject({ status: 401 });
    expect((await a.shown()).totals.steps).toBe(1400);
    await signedIn(a);
    expect((await a.shown()).totals.steps).toBe(1400);
  });

  it('uses a new device ID after the phone is cleared, so old steps come back once', async () => {
    const a = phone();
    await a.walk(700);
    await signedIn(a);
    const before = readAccount(a.storage)?.deviceId;
    await a.account.signOut();
    await a.log.clear();
    await a.walk(60);
    await signedIn(a);
    expect(readAccount(a.storage)?.deviceId).not.toBe(before);
    expect((await a.shown()).totals).toMatchObject({ steps: 1520, walks: 2 });
  });

  it('deletes the account and keeps the phone', async () => {
    const a = phone();
    await a.walk(700);
    await signedIn(a);
    await a.account.deleteAccount();
    expect(a.account.getState()).toMatchObject({ signedIn: false, busy: false, notice: 'deleted' });
    expect((await a.shown()).totals.steps).toBe(1400);
    const b = await signedIn();
    expect((await b.shown()).totals.steps).toBe(0);
  });

  it('copies nothing when the walker signs in only to delete', async () => {
    const a = phone();
    await a.walk(700);
    const putDays = vi.spyOn(api, 'putDays');
    await a.account.signIn({ sync: false });
    expect(a.account.getState()).toMatchObject({ signedIn: true, sync: 'idle' });
    await a.account.deleteAccount();
    expect(a.account.getState().notice).toBe('deleted');
    expect(putDays).not.toHaveBeenCalled();
    putDays.mockRestore();
  });

  it('stays signed in when deleting fails', async () => {
    const a = await signedIn();
    server.use(http.delete('*/api/v1/me', () => HttpResponse.error()));
    await a.account.deleteAccount();
    expect(a.account.getState()).toMatchObject({ signedIn: true, busy: false, notice: 'deleteFailed' });
  });

  it('asks for a new sign-in once the session has ended', async () => {
    const a = phone();
    await a.walk(700);
    await signedIn(a);
    await api.signOut(readAccount(a.storage)?.token ?? '');
    await a.account.sync();
    expect(a.account.getState()).toMatchObject({ signedIn: false, notice: 'expired', sync: 'idle' });
    expect((await a.shown()).totals.steps).toBe(1400);
  });

  it('keeps going offline and catches up later', async () => {
    const a = await signedIn();
    server.use(http.all('*/api/v1/me*', () => HttpResponse.error()));
    await a.walk(700);
    await a.account.sync();
    expect(a.account.getState()).toMatchObject({ signedIn: true, sync: 'failed' });
    server.resetHandlers();
    await a.account.sync();
    expect(a.account.getState().sync).toBe('synced');
    const b = await signedIn();
    expect((await b.shown()).totals.steps).toBe(1400);
  });

  it('drops a reply that arrives after signing out', async () => {
    const a = phone();
    await a.walk(700);
    await a.account.signIn();
    const running = a.account.sync();
    await a.account.signOut();
    await running;
    expect(a.account.getState()).toMatchObject({ signedIn: false, sync: 'idle', others: {} });
    expect(a.storage.getItem(ACCOUNT_STORAGE_KEY)).toBeNull();
  });

  it.each<[IdTokenResult, string | null]>([
    [{ status: 'cancelled' }, null],
    [{ status: 'unavailable' }, 'unavailable'],
  ])('handles %o from Google', async (result, notice) => {
    const { account } = phone(new FakeGoogleSignIn('', result));
    await account.signIn();
    expect(account.getState()).toMatchObject({ signedIn: false, busy: false, notice });
  });

  it.each([
    [503, 'unavailable'],
    [401, 'failed'],
  ])('explains a %i from our server', async (status, notice) => {
    server.use(http.post('*/api/v1/auth/google', () => new HttpResponse(null, { status })));
    const { account } = phone();
    await account.signIn();
    expect(account.getState()).toMatchObject({ signedIn: false, busy: false, notice });
  });

  it('is still signed in after the app opens again, and survives broken storage', async () => {
    const a = await signedIn();
    const reopened = new Account({ api, google: new FakeGoogleSignIn(), log: a.log, storage: a.storage });
    expect(reopened.getState()).toMatchObject({ signedIn: true, email: 'walker@example.com' });
    a.storage.setItem(ACCOUNT_STORAGE_KEY, '{oops');
    expect(readAccount(a.storage)).toBeNull();
  });
});

describe('merging', () => {
  it('skips days that have not come anywhere yet, so a wrong clock cannot block the rest', () => {
    const book = { [TODAY]: day(TODAY, 600), '2027-06-01': day('2027-06-01', 600) };
    expect(unsentDays(book, {}, NOW).map((d) => d.date)).toEqual([TODAY]);
  });

  it('keeps counts inside the limits of the server', () => {
    expect(unsentDays({ [TODAY]: day(TODAY, 86_400, { steps: 9e9, walks: 5000 }) }, {}, NOW)[0]).toMatchObject({
      steps: 345_600,
      walks: 1000,
    });
  });

  it('never shows less than this phone walked', () => {
    const mine = day(TODAY, 600);
    const others = otherDevices([{ ...mine, steps: 100 }], { [TODAY]: mine });
    expect(withOthers({ [TODAY]: mine }, others)[TODAY]).toMatchObject({ steps: 1200, activeSeconds: 600 });
  });

  it('asks for all history in ranges of at most 366 days', () => {
    const ranges = historyRanges(new Date(2028, 5, 1).getTime());
    expect(ranges).toEqual([
      { from: '2026-12-01', to: '2027-12-02' },
      { from: '2027-12-03', to: '2028-06-02' },
    ]);
  });
});

describe('Google sign-in', () => {
  it('is off without a client ID and made up with mocks', () => {
    const base = { apiBase: '', bundledPacks: null };
    expect(createGoogleSignIn({ ...base, useMocks: false, googleClientId: '' })).toBeNull();
    expect(createGoogleSignIn({ ...base, useMocks: true, googleClientId: '' })).toBeInstanceOf(FakeGoogleSignIn);
    expect(createGoogleSignIn({ ...base, useMocks: false, googleClientId: 'web-id' })?.kind).toBe('widget');
  });

  it('asks Android for a token meant for our web client ID', async () => {
    const signIn = vi.fn().mockResolvedValue({ idToken: 'a.b.c' });
    const signOut = vi.fn().mockResolvedValue(undefined);
    const google = new AndroidGoogleSignIn('web-id', { signIn, signOut });
    expect(await google.getIdToken()).toEqual({ status: 'token', idToken: 'a.b.c' });
    expect(signIn).toHaveBeenCalledWith({ clientId: 'web-id' });
    signIn.mockRejectedValueOnce({ code: 'CANCELLED' });
    expect(await google.getIdToken()).toEqual({ status: 'cancelled' });
    signIn.mockRejectedValueOnce({ code: 'UNAVAILABLE' });
    expect(await google.getIdToken()).toEqual({ status: 'unavailable' });
    signIn.mockRejectedValueOnce(new Error('broken'));
    await expect(google.getIdToken()).rejects.toThrow('broken');
  });
});
