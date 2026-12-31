import { http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApiClient, type WalkDay } from './client';
import { handlers, resetMockState } from './mocks/handlers';

const server = setupServer(...handlers);
const api = createApiClient({ baseUrl: 'http://localhost' });
const PHONE = '11111111-1111-4111-8111-111111111111';
const TABLET = '22222222-2222-4222-8222-222222222222';

const day = (date: string, activeSeconds: number, extra: Partial<WalkDay> = {}): WalkDay => ({
  date,
  steps: activeSeconds * 2,
  activeSeconds,
  walks: 1,
  casesSolved: 0,
  longestWalkSeconds: activeSeconds,
  ...extra,
});

async function signIn(): Promise<string> {
  return (await api.signInWithGoogle('mock-id-token')).token;
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetMockState();
});
afterAll(() => server.close());

describe('account calls', () => {
  it('sends the token only in X-Account-Token', async () => {
    const token = await signIn();
    let seen: Request | null = null;
    server.use(
      http.get('*/api/v1/me', ({ request }) => {
        seen = request;
      }),
    );
    await api.getAccount(token);
    const request = seen as unknown as Request;
    expect(request.headers.get('X-Account-Token')).toBe(token);
    expect(request.headers.get('X-Walk-Token')).toBeNull();
    expect(request.url).not.toContain(token);
  });

  it('adds two devices together, and a repeated upload changes nothing', async () => {
    const token = await signIn();
    await api.putDays(token, PHONE, [day('2026-12-31', 400)]);
    await api.putDays(token, PHONE, [day('2026-12-31', 400)]);
    const merged = await api.putDays(token, TABLET, [day('2026-12-31', 300)]);
    expect(merged.days).toEqual([day('2026-12-31', 700, { walks: 2, longestWalkSeconds: 400 })]);
  });

  it('never lets an older upload shrink a day', async () => {
    const token = await signIn();
    await api.putDays(token, PHONE, [day('2026-12-31', 700)]);
    expect((await api.putDays(token, PHONE, [day('2026-12-31', 200)])).days).toEqual([day('2026-12-31', 700)]);
  });

  it('lists only the days asked for and counts the streak from the phone’s date', async () => {
    const token = await signIn();
    await api.putDays(token, PHONE, [day('2026-12-31', 700), day('2026-12-29', 900), day('2026-12-30', 600)]);
    const { days } = await api.listDays(token, '2026-12-30', '2026-12-31');
    expect(days.map((d) => d.date)).toEqual(['2026-12-30', '2026-12-31']);
    const summary = await api.getActivitySummary(token, '2027-01-01');
    expect(summary.today).toBeNull();
    expect(summary.currentStreak).toBe(3);
    expect(summary.bests.bestDay).toEqual({ date: '2026-12-29', steps: 1800 });
  });

  it('keeps every solved case', async () => {
    const token = await signIn();
    await api.addProgress(token, ['gayab-ghanti']);
    expect((await api.addProgress(token, ['ulti-ghadi'])).solvedCases).toEqual(['gayab-ghanti', 'ulti-ghadi']);
    expect((await api.getProgress(token)).solvedCases).toHaveLength(2);
  });

  it('changes and removes the height', async () => {
    const token = await signIn();
    expect((await api.updateAccount(token, { heightCm: 168 })).heightCm).toBe(168);
    expect((await api.updateAccount(token, { heightCm: null })).heightCm).toBeNull();
  });

  it('refuses the token after signing out, but keeps the record', async () => {
    const token = await signIn();
    await api.addProgress(token, ['gayab-ghanti']);
    await api.signOut(token);
    await expect(api.getAccount(token)).rejects.toMatchObject({ status: 401, code: 'ACCOUNT_TOKEN_INVALID' });
    expect((await api.getProgress(await signIn())).solvedCases).toEqual(['gayab-ghanti']);
  });

  it('starts empty after the account is deleted', async () => {
    const token = await signIn();
    await api.putDays(token, PHONE, [day('2026-12-31', 700)]);
    await api.deleteAccount(token);
    await expect(api.getAccount(token)).rejects.toMatchObject({ status: 401 });
    expect((await api.listDays(await signIn(), '2026-12-01', '2026-12-31')).days).toEqual([]);
  });
});
