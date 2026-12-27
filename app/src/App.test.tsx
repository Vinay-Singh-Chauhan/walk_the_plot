import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App.tsx';
import { AppRoot } from './app/AppRoot.tsx';
import { createRouter } from './app/router.ts';
import type { AppServices } from './app/services.ts';
import { ApiError, type ApiClient, type Report } from './api/client.ts';
import * as i18n from './i18n/index.ts';
import { createInMemoryOfflineStore, type SavedWalkProgress } from './offline/index.ts';
import type { UseWalkOptions, WalkActions, WalkEndInfo, WalkView } from './walk/controller/index.ts';

const walk = vi.hoisted(() => ({
  options: null as unknown,
  view: {} as Record<string, unknown>,
  actions: {} as Record<string, unknown>,
}));

vi.mock('./i18n/index.ts', { spy: true });
vi.mock('./walk/controller/index.ts', () => ({
  useWalk: (options: unknown) => {
    walk.options = options;
    return { view: walk.view, actions: walk.actions };
  },
}));

const TOKEN = 'token-token-token-token-token-token';
const REPORT_ID = '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed';

const options = () => walk.options as UseWalkOptions;
const actions = () => walk.actions as unknown as WalkActions;
const setView = (over: Partial<WalkView>) => Object.assign(walk.view, over);

const report: Report = {
  id: REPORT_ID,
  type: 'POTHOLE',
  lat: 28.6,
  lng: 77.2,
  accuracyM: 12,
  note: null,
  status: 'DRAFT',
  isDemo: false,
  createdAt: '2026-12-26T10:00:00Z',
  version: 0,
};

const saved: SavedWalkProgress = {
  walkId: 'w-saved',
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
  savedAt: Date.now(),
  ended: false,
};

const finished: WalkEndInfo = { reason: 'COMPLETED', steps: 10, activeSeconds: 60, cluesCount: 1, draftsCount: 1 };

const problem = (status: number, code: string) =>
  new ApiError(status, { type: 'https://x.test/e', title: 'x', status, code, requestId: 'r' });

function setup(path = '/', api: Partial<Record<keyof ApiClient, unknown>> = {}) {
  window.history.replaceState(null, '', path);
  const client = {
    startWalk: vi.fn(async ({ demo, language }: { demo: boolean; language: string }) => ({
      walkId: 'w1',
      token: TOKEN,
      packUrl: '/packs/p/v1/pack.json',
      packId: 'p',
      packVersion: 1,
      isDemo: demo,
      language,
    })),
    getSummary: vi.fn(async () => ({ walkId: 'w1', steps: 1, activeSeconds: 1, clues: [], reports: [report] })),
    listPublicReports: vi.fn(async () => ({ reports: [] })),
    ...(api as object),
  };
  const services: AppServices = {
    api: client as unknown as ApiClient,
    store: createInMemoryOfflineStore(),
    router: createRouter(),
    storage: localStorage,
  };
  return { services, client, show: () => render(<AppRoot services={services} />) };
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

async function walkToStart() {
  click('Start walking');
  await screen.findByRole('heading', { name: 'Allow access to walk' });
  click('Continue');
  fireEvent.click(screen.getByRole('checkbox'));
  click('Start the case');
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('wtp.opening', 'seen');
  walk.view = {
    phase: 'ready',
    status: 'READY',
    caption: '',
    captionLine: 0,
    voiceLevel: 0,
    secondsRemaining: null,
    walking: false,
    cadenceSpm: 0,
    steps: 0,
    activeSeconds: 0,
    beatIndex: 0,
    beatTotal: 4,
    cluesCount: 0,
    draftsCount: 0,
    clue: null,
    tapReason: null,
    manualSwitch: false,
    online: true,
    queuedCount: 0,
    wakeLockActive: false,
    screenOffWorks: false,
    error: null,
  };
  walk.actions = Object.fromEntries(
    'start pause resume end setWalking submitTap finishSpeaking useTapInstead continueAfterClue retry'
      .split(' ')
      .map((name) => [name, vi.fn()]),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('App', () => {
  it('opens on the welcome screen', () => {
    window.history.replaceState(null, '', '/');
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Walk to move the story.' })).toBeInTheDocument();
  });

  it('starts a walk with the chosen language and passes the session to the controller', async () => {
    const { client, show } = setup();
    show();
    click('Change the language. Now: English');
    click(/हिन्दी/);
    await waitFor(() => expect(localStorage.getItem('wtp.locale')).toBe('hi'));
    click('Bhasha badlo. Abhi: हिन्दी');
    click(/^English/);
    await screen.findByRole('button', { name: 'Start walking' });
    await walkToStart();
    expect(client.startWalk.mock.calls[0][0]).toEqual({ language: 'en-IN', demo: false, case: 'gayab-ghanti' });
    expect(window.location.pathname).toBe('/walk');
    expect(options()).toMatchObject({
      session: { walkId: 'w1', isDemo: false },
      access: { motion: 'pending', microphone: 'pending', location: 'pending' },
      resumeFromSaved: false,
    });
    expect(window.location.href + JSON.stringify({ ...localStorage })).not.toContain(TOKEN);
    click('Start walking');
    expect(actions().start).toHaveBeenCalledTimes(1);
  });

  it('continues when every permission is denied', async () => {
    const { show } = setup();
    show();
    click('Start walking');
    await screen.findByRole('heading', { name: 'Allow access to walk' });
    vi.stubGlobal('DeviceMotionEvent', { requestPermission: async () => 'denied' });
    for (const [index, name] of ['Allow motion', 'Allow microphone', 'Allow location'].entries()) {
      click(name);
      await waitFor(() => expect(screen.getAllByText('Blocked')).toHaveLength(index + 1));
    }
    click('Continue without access');
    fireEvent.click(screen.getByRole('checkbox'));
    click('Start the case');
    expect(options().access).toEqual({ motion: 'denied', microphone: 'denied', location: 'denied' });
  });

  it('offers a published story language when the chosen one has none', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ language: 'hi-IN' }));
    const { client, services, show } = setup();
    client.startWalk.mockRejectedValueOnce(problem(400, 'LANGUAGE_NOT_AVAILABLE'));
    show();
    click('Start walking');
    fireEvent.click(await screen.findByRole('button', { name: 'Continue · हिन्दी' }));
    // Still English on screen: only the story changes language.
    await screen.findByRole('heading', { name: 'Allow access to walk' });
    expect(client.startWalk.mock.calls.map(([input]) => input.language)).toEqual(['en-IN', 'hi-IN']);
    expect(services.router.current().name).toBe('permissions');
  });

  it('shows a failed start and retries it', async () => {
    const { client, show } = setup();
    client.startWalk.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    show();
    click('Start walking');
    await screen.findByText('Cannot reach the server. Check your connection.');
    click('Try again');
    await screen.findByRole('heading', { name: 'Allow access to walk' });
  });

  it.each(['/walk', '/permissions'])('sends a refreshed %s home, where resume is offered', async (path) => {
    const { services, show } = setup(path);
    await services.store.putWalk(saved);
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Resume walk' }));
    expect(window.location.pathname).toBe('/permissions');
    click('Continue');
    fireEvent.click(screen.getByRole('checkbox'));
    click('Start the case');
    expect(options()).toMatchObject({ session: { walkId: 'w-saved' }, resumeFromSaved: true });
  });

  it('starts a demo straight from its link and ends it with a phone code', async () => {
    const { client, show } = setup('/demo');
    show();
    await screen.findByRole('button', { name: 'Start walking' });
    expect(client.startWalk).toHaveBeenCalledTimes(1);
    expect(client.startWalk.mock.calls[0][0]).toMatchObject({ demo: true });
    click('Walk');
    expect(actions().setWalking).toHaveBeenCalledWith(true);
    act(() => options().onEnded(finished));
    expect(await screen.findByAltText('QR code to open Walk the Plot on a phone')).toBeInTheDocument();
  });

  it('shows transcript, clue and report side by side in the demo only', async () => {
    setView({
      phase: 'active',
      status: 'PLAYING',
      clue: { key: 'POTHOLE', line: 'Line', findings: ['POTHOLE'], transcript: 'bada gadda hai' },
    });
    const { show } = setup('/demo');
    show();
    expect(await screen.findByText('bada gadda hai')).toBeInTheDocument();
    click('Keep walking');
    expect(actions().continueAfterClue).toHaveBeenCalled();
  });

  it('closes the case after a finished walk, then opens review', async () => {
    const { show } = setup();
    show();
    await walkToStart();
    act(() => options().onEnded(finished));
    expect(screen.getByRole('heading', { name: 'The Missing Bell' })).toBeInTheDocument();
    expect(localStorage.getItem('wtp.cases')).toBe('["gayab-ghanti"]');
    click('Review report drafts');
    expect(await screen.findByRole('heading', { name: 'Pothole draft' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/review');
  });

  it('opens the next case once one is solved, and remembers it', async () => {
    const { client, show } = setup();
    show();
    await walkToStart();
    act(() => options().onEnded(finished));
    click('Go to case 2');
    expect(screen.getByRole('button', { name: /^Case 2 of 5: The Backward Clock/ })).toBeInTheDocument();
    click('Start walking');
    await screen.findByRole('heading', { name: 'Allow access to walk' });
    expect(client.startWalk.mock.calls[1][0]).toMatchObject({ case: 'ulti-ghadi' });
  });

  it('does not count the desk demo as a solved case', async () => {
    const { show } = setup('/demo');
    show();
    await screen.findByRole('button', { name: 'Start walking' });
    act(() => options().onEnded(finished));
    expect(localStorage.getItem('wtp.cases')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Go to case 2' })).toBeNull();
  });

  it('keeps the old language when the new one cannot be fetched', async () => {
    const { show } = setup();
    vi.spyOn(i18n, 'loadLocale').mockResolvedValue(false);
    show();
    click('Change the language. Now: English');
    click(/বাংলা/);
    expect(await screen.findByText('Cannot reach the server. Check your connection.')).toBeInTheDocument();
    expect(localStorage.getItem('wtp.locale')).toBeNull();
  });

  it('goes straight to review when the walk ends early', async () => {
    const { show } = setup();
    show();
    await walkToStart();
    act(() => options().onEnded({ ...finished, reason: 'ENDED_EARLY' }));
    expect(await screen.findByRole('heading', { name: 'Review your drafts' })).toBeInTheDocument();
  });
});

describe('Review page', () => {
  it('confirms with the version, and reloads after a conflict', async () => {
    const newer = { ...report, version: 3 };
    const patchReport = vi
      .fn()
      .mockRejectedValueOnce(problem(409, 'STALE_VERSION'))
      .mockResolvedValueOnce({ ...newer, status: 'CONFIRMED', version: 4 });
    const { services, client, show } = setup('/review', { patchReport });
    await services.store.putWalk({ ...saved, ended: true });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm report' }));
    client.getSummary.mockResolvedValue({ walkId: 'w1', steps: 1, activeSeconds: 1, clues: [], reports: [newer] });
    await screen.findByText('This draft changed elsewhere. Refresh and check again.');
    await waitFor(() => expect(client.getSummary).toHaveBeenCalledTimes(2));
    click('Confirm report');
    fireEvent.click(await screen.findByRole('button', { name: 'Draft complaint' }));
    expect(patchReport.mock.calls.map((call) => call[2].version)).toEqual([0, 3]);
    expect(patchReport.mock.calls[0][1]).toBe(TOKEN);
    expect(window.location.pathname).toBe(`/complaint/${REPORT_ID}`);
  });

  it('says so when this device has no walk, and never claims the street was clear', async () => {
    const { show } = setup('/review');
    show();
    expect(await screen.findByText('We could not find this walk. Start a new one.')).toBeInTheDocument();
    expect(screen.queryByText('No problem drafts from this walk')).toBeNull();
    click('Back');
    expect(window.location.pathname).toBe('/');
  });
});

describe('Complaint page', () => {
  it('writes the complaint and explains a refusal', async () => {
    const createComplaint = vi
      .fn()
      .mockRejectedValueOnce(problem(409, 'REPORT_NOT_CONFIRMED'))
      .mockResolvedValueOnce({ text: 'Please repair it.', language: 'en' });
    const { services, show } = setup(`/complaint/${REPORT_ID}`, { createComplaint });
    await services.store.putWalk(saved);
    show();
    await screen.findByText('Reported on 26 Dec 2026');
    click('Write complaint');
    await screen.findByText('Confirm this report first, then write the complaint.');
    click('Write complaint');
    expect(await screen.findByDisplayValue('Please repair it.')).toBeInTheDocument();
    expect(createComplaint).toHaveBeenLastCalledWith(REPORT_ID, TOKEN, { language: 'en' }, expect.anything());
  });
});

describe('Map page', () => {
  it('shows an error instead of an empty street, then recovers', async () => {
    const listPublicReports = vi.fn().mockRejectedValueOnce(new TypeError('x')).mockResolvedValue({ reports: [] });
    const { show } = setup('/map', { listPublicReports });
    show();
    await screen.findByText('Cannot reach the server. Check your connection.');
    expect(screen.queryByText('No confirmed reports here yet')).toBeNull();
    click('Reload map');
    expect(await screen.findByText('No confirmed reports here yet')).toBeInTheDocument();
  });
});
