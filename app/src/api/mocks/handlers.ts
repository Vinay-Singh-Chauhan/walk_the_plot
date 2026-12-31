// MSW v2 handlers that serve contracts/examples for every path in
// contracts/openapi.yaml, so the app runs the full walk with no server.
//
// Pick the voice-answer result with ?mockAnswer=problem|clear|needs-tap|stop on
// the page URL, with setMockAnswerScenario(), or with worker.use(...needsTapHandlers).
import { delay, http, HttpResponse } from 'msw';
import { summarize } from '../../activity/records';
import type { components } from '../schema';
import * as ex from './examples';

type S = components['schemas'];

export type MockAnswerScenario = 'problem' | 'clear' | 'needs-tap' | 'stop';

const API = '*/api/v1';
const TOKEN_HEADER = 'X-Walk-Token';
const ANSWER_DELAY_MS = 700;
const ACCEPTED: ReadonlySet<S['Outcome']> = new Set(['PROBLEM', 'CLEAR', 'STOP']);
const SCENARIOS: readonly MockAnswerScenario[] = ['problem', 'clear', 'needs-tap', 'stop'];

let scenarioOverride: MockAnswerScenario | null = null;

export function setMockAnswerScenario(scenario: MockAnswerScenario | null): void {
  scenarioOverride = scenario;
}

function currentScenario(): MockAnswerScenario {
  if (scenarioOverride) return scenarioOverride;
  const fromUrl = new URLSearchParams(globalThis.location?.search ?? '').get('mockAnswer');
  return SCENARIOS.find((s) => s === fromUrl) ?? 'problem';
}

const SCENARIO_RESULT: Record<MockAnswerScenario, S['AnswerResult']> = {
  problem: ex.answerProblemTwoFindings,
  clear: ex.answerClear,
  'needs-tap': ex.answerNeedsTap,
  stop: ex.answerStop,
};

// ---------- In-memory walk state (per page load) ----------

interface MockWalk {
  token: string;
  finished: S['Summary'] | null;
  answers: Map<string, S['AnswerResult']>; // by clientAnswerId
  acceptedBeats: Set<string>;
}

const walks = new Map<string, MockWalk>();

// ---------- In-memory account (one per page load) ----------

type Day = S['WalkDay'];

interface MockAccount {
  heightCm: number | null;
  days: Map<string, Day>; // by "<deviceId> <date>"
  solvedCases: Set<string>;
}

const newAccount = (): MockAccount => ({ heightCm: null, days: new Map(), solvedCases: new Set() });
let account = newAccount();
const accountTokens = new Set<string>();

const accountBody = (): S['Account'] => ({ ...ex.account, heightCm: account.heightCm });
const signedIn = (request: Request) => accountTokens.has(request.headers.get('X-Account-Token') ?? '');
const accountUnauthorized = () => problem(401, 'ACCOUNT_TOKEN_INVALID', 'Sign in again');

/** Counts from all devices added up, oldest day first. */
function mergedDays(): Day[] {
  const byDate = new Map<string, Day>();
  for (const day of account.days.values()) {
    const sum = byDate.get(day.date);
    byDate.set(
      day.date,
      sum
        ? {
            date: day.date,
            steps: sum.steps + day.steps,
            activeSeconds: Math.min(sum.activeSeconds + day.activeSeconds, 86_400),
            walks: sum.walks + day.walks,
            casesSolved: sum.casesSolved + day.casesSolved,
            longestWalkSeconds: Math.max(sum.longestWalkSeconds, day.longestWalkSeconds),
          }
        : day,
    );
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** One device's day only grows, so an old upload that arrives late changes nothing. */
function saveDay(deviceId: string, day: Day): void {
  const key = `${deviceId} ${day.date}`;
  const old = account.days.get(key) ?? day;
  account.days.set(key, {
    date: day.date,
    steps: Math.max(old.steps, day.steps),
    activeSeconds: Math.max(old.activeSeconds, day.activeSeconds),
    walks: Math.max(old.walks, day.walks),
    casesSolved: Math.max(old.casesSolved, day.casesSolved),
    longestWalkSeconds: Math.max(old.longestWalkSeconds, day.longestWalkSeconds),
  });
}

function activitySummary(today: string): S['ActivitySummary'] {
  const book = Object.fromEntries(mergedDays().map((day) => [day.date, { ...day, updatedAt: 0 }]));
  const { totals, week, bests, currentStreak } = summarize(book, today, 1);
  const totalsBody = (t: typeof totals): S['ActivityTotals'] => ({
    steps: t.steps,
    activeSeconds: t.activeSeconds,
    walks: t.walks,
    casesSolved: t.casesSolved,
    walkDays: t.walkDays,
  });
  return {
    today: mergedDays().find((day) => day.date === today) ?? null,
    currentStreak,
    totals: totalsBody(totals),
    week: totalsBody(week),
    bests: { ...bests, bestDay: bests.bestDay && { date: bests.bestDay.date, steps: bests.bestDay.steps } },
  };
}

export function resetMockState(): void {
  walks.clear();
  account = newAccount();
  accountTokens.clear();
  scenarioOverride = null;
}

function problem(status: number, code: string, title: string) {
  const body: S['Problem'] = {
    type: `https://walktheplot.app/errors/${code.toLowerCase().replace(/_/g, '-')}`,
    title,
    status,
    code,
    requestId: `req_mock_${Math.random().toString(16).slice(2, 8)}`,
  };
  return HttpResponse.json(body, { status, headers: { 'Content-Type': 'application/problem+json' } });
}

const unauthorized = () => problem(401, 'WALK_TOKEN_INVALID', 'Walk token is missing or wrong');

/** Returns the walk if the token matches. Unknown walk IDs accept any token, so a page reload keeps working. */
function authorize(request: Request, walkId: string): MockWalk | null {
  const token = request.headers.get(TOKEN_HEADER);
  if (!token) return null;
  let walk = walks.get(walkId);
  if (!walk) {
    walk = { token, finished: null, answers: new Map(), acceptedBeats: new Set() };
    walks.set(walkId, walk);
  }
  return walk.token === token ? walk : null;
}

function hasToken(request: Request): boolean {
  return Boolean(request.headers.get(TOKEN_HEADER));
}

function acceptAnswer(walk: MockWalk, result: S['AnswerResult']) {
  const saved = walk.answers.get(result.clientAnswerId);
  if (saved) return HttpResponse.json(saved);
  if (walk.finished) return problem(409, 'WALK_FINISHED', 'This walk has finished');
  if (walk.acceptedBeats.has(result.beatId)) {
    return HttpResponse.json(ex.error409, { status: 409, headers: { 'Content-Type': 'application/problem+json' } });
  }
  walk.answers.set(result.clientAnswerId, result);
  if (ACCEPTED.has(result.outcome)) walk.acceptedBeats.add(result.beatId);
  return HttpResponse.json(result);
}

function withFreshIds(base: S['AnswerResult'], clientAnswerId: string, beatId: string): S['AnswerResult'] {
  return {
    ...base,
    answerId: crypto.randomUUID(),
    clientAnswerId,
    beatId,
    findings: base.findings.map((f) => ({ ...f })),
  };
}

function tapResult(input: S['TapAnswer']): S['AnswerResult'] {
  if (input.choice === 'CLEAR') {
    return { ...withFreshIds(ex.answerClear, input.clientAnswerId, input.beatId), transcript: null };
  }
  return {
    answerId: crypto.randomUUID(),
    clientAnswerId: input.clientAnswerId,
    beatId: input.beatId,
    outcome: 'PROBLEM',
    transcript: null,
    findings: [{ type: input.choice, confidence: 1, reportId: crypto.randomUUID() }],
    clueKey: input.choice,
    echoAudioUrl: null,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BEAT_ID = /^[A-Za-z0-9_-]{1,40}$/;
const CLUE_KEYS: readonly S['ClueKey'][] = ['POTHOLE', 'GARBAGE', 'STREETLIGHT', 'CLEAR'];

// ---------- Silent audio for the sample pack ----------

/** A silent 8 kHz mono WAV of the given length, so the player can run the sample pack. */
function silentWav(durationMs: number): ArrayBuffer {
  const sampleRate = 8000;
  const samples = Math.max(1, Math.round((sampleRate * durationMs) / 1000));
  const buffer = new ArrayBuffer(44 + samples);
  const view = new DataView(buffer);
  const ascii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + samples, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true); // byte rate
  view.setUint16(32, 1, true); // block align
  view.setUint16(34, 8, true); // bits per sample
  ascii(36, 'data');
  view.setUint32(40, samples, true);
  new Uint8Array(buffer, 44).fill(128); // 8-bit silence
  return buffer;
}

function packAudioDurations(): Map<string, number> {
  const durations = new Map<string, number>();
  for (const beat of ex.samplePack.beats) {
    durations.set(beat.audio.file, beat.audio.durationMs);
    if (beat.type === 'QUESTION') {
      for (const clips of Object.values(beat.clues ?? {})) {
        for (const clip of clips ?? []) durations.set(clip.file, clip.durationMs);
      }
    }
  }
  for (const clips of Object.values(ex.samplePack.lines ?? {})) {
    for (const clip of clips ?? []) durations.set(clip.file, clip.durationMs);
  }
  for (const sound of Object.values(ex.samplePack.sfx ?? {})) {
    if (sound) durations.set(sound.file, sound.durationMs);
  }
  return durations;
}

const PACK_PATH = `/packs/${ex.samplePack.packId}/v${ex.samplePack.version}`;

// ---------- Handlers ----------

export const handlers = [
  http.get(`${API}/health`, () => HttpResponse.json(ex.health)),

  http.post(`${API}/walks`, async ({ request }) => {
    let isDemo = false;
    try {
      const body = (await request.json()) as S['WalkStartRequest'] | null;
      isDemo = body?.demo === true;
    } catch {
      // body is optional
    }
    const walkId = crypto.randomUUID();
    const token = `mock-walk-token-${crypto.randomUUID()}`;
    walks.set(walkId, { token, finished: null, answers: new Map(), acceptedBeats: new Set() });
    const res: S['WalkStart'] = { language: 'hi-IN', ...ex.walkStart, walkId, token, isDemo };
    return HttpResponse.json(res, { status: 201 });
  }),

  http.post(`${API}/walks/:id/answers`, async ({ request, params }) => {
    const walk = authorize(request, String(params.id));
    if (!walk) return unauthorized();
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return problem(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send the answer as multipart/form-data');
    }
    const clientAnswerId = form.get('clientAnswerId');
    const beatId = form.get('beatId');
    const audio = form.get('audio');
    if (typeof clientAnswerId !== 'string' || !UUID.test(clientAnswerId)) {
      return problem(400, 'INVALID_CLIENT_ANSWER_ID', 'clientAnswerId must be a UUID');
    }
    if (typeof beatId !== 'string' || !BEAT_ID.test(beatId))
      return problem(400, 'INVALID_BEAT_ID', 'beatId is invalid');
    if (!(audio instanceof Blob) || audio.size === 0) return problem(400, 'AUDIO_MISSING', 'audio is missing');
    if (audio.size > 1024 * 1024) return problem(413, 'AUDIO_TOO_LARGE', 'Audio is larger than 1 MB');
    await delay(ANSWER_DELAY_MS);
    return acceptAnswer(walk, withFreshIds(SCENARIO_RESULT[currentScenario()], clientAnswerId, beatId));
  }),

  http.post(`${API}/walks/:id/answers/tap`, async ({ request, params }) => {
    const walk = authorize(request, String(params.id));
    if (!walk) return unauthorized();
    const body = (await request.json().catch(() => null)) as S['TapAnswer'] | null;
    if (
      !body ||
      typeof body.clientAnswerId !== 'string' ||
      !UUID.test(body.clientAnswerId) ||
      typeof body.beatId !== 'string' ||
      !BEAT_ID.test(body.beatId) ||
      !CLUE_KEYS.includes(body.choice)
    ) {
      return problem(400, 'INVALID_TAP_ANSWER', 'clientAnswerId, beatId and choice are required');
    }
    return acceptAnswer(walk, tapResult(body));
  }),

  http.get(`${API}/walks/:id/answers/:answerId/echo`, ({ request, params }) => {
    if (!authorize(request, String(params.id))) return unauthorized();
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(`${API}/walks/:id/finish`, async ({ request, params }) => {
    const walkId = String(params.id);
    const walk = authorize(request, walkId);
    if (!walk) return unauthorized();
    if (walk.finished) return HttpResponse.json(walk.finished);
    const body = (await request.json().catch(() => null)) as S['FinishRequest'] | null;
    walk.finished = {
      ...ex.summary,
      walkId,
      steps: body?.steps ?? ex.summary.steps,
      activeSeconds: body?.activeSeconds ?? ex.summary.activeSeconds,
    };
    return HttpResponse.json(walk.finished);
  }),

  http.get(`${API}/walks/:id/summary`, ({ request, params }) => {
    const walkId = String(params.id);
    const walk = authorize(request, walkId);
    if (!walk) return unauthorized();
    return HttpResponse.json(walk.finished ?? { ...ex.summary, walkId });
  }),

  http.post(`${API}/walks/:id/handoff`, ({ request, params }) => {
    if (!authorize(request, String(params.id))) return unauthorized();
    return HttpResponse.json(ex.handoff, { status: 201 });
  }),

  http.post(`${API}/handoffs/redeem`, async ({ request }) => {
    const body = (await request.json().catch(() => null)) as S['HandoffRedeemRequest'] | null;
    if (body?.code !== ex.handoff.code) return problem(404, 'HANDOFF_NOT_FOUND', 'This code is not valid');
    return HttpResponse.json(ex.handoffRedeemed);
  }),

  http.post(`${API}/testers`, async ({ request }) => {
    const body = (await request.json().catch(() => null)) as S['TesterSignup'] | null;
    if (!body?.email.includes('@')) return problem(400, 'INVALID_EMAIL', 'Enter a valid email address');
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(`${API}/auth/google`, async ({ request }) => {
    const body = (await request.json().catch(() => null)) as S['GoogleSignIn'] | null;
    if (!body?.idToken) return problem(400, 'INVALID_SIGN_IN', 'idToken is required');
    const token = `mock-account-token-${crypto.randomUUID()}`;
    accountTokens.add(token);
    return HttpResponse.json({ ...ex.accountSession, token, account: accountBody() });
  }),

  http.post(`${API}/auth/logout`, ({ request }) => {
    if (!signedIn(request)) return accountUnauthorized();
    accountTokens.delete(request.headers.get('X-Account-Token') ?? '');
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(`${API}/me`, ({ request }) =>
    signedIn(request) ? HttpResponse.json(accountBody()) : accountUnauthorized(),
  ),

  http.patch(`${API}/me`, async ({ request }) => {
    if (!signedIn(request)) return accountUnauthorized();
    const body = (await request.json().catch(() => null)) as S['AccountPatch'] | null;
    if (body?.heightCm === undefined) return problem(400, 'INVALID_ACCOUNT_PATCH', 'heightCm is required');
    account.heightCm = body.heightCm;
    return HttpResponse.json(accountBody());
  }),

  http.delete(`${API}/me`, ({ request }) => {
    if (!signedIn(request)) return accountUnauthorized();
    account = newAccount();
    accountTokens.clear();
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(`${API}/me/days`, ({ request }) => {
    if (!signedIn(request)) return accountUnauthorized();
    const query = new URL(request.url).searchParams;
    const from = query.get('from');
    const to = query.get('to');
    if (!from || !to || from > to) return problem(400, 'INVALID_DATE_RANGE', 'from and to are required, in order');
    return HttpResponse.json({ days: mergedDays().filter((day) => day.date >= from && day.date <= to) });
  }),

  http.put(`${API}/me/days`, async ({ request }) => {
    if (!signedIn(request)) return accountUnauthorized();
    const body = (await request.json().catch(() => null)) as S['DeviceDays'] | null;
    if (!body || !UUID.test(body.deviceId) || !body.days?.length || body.days.length > 100) {
      return problem(400, 'INVALID_DAYS', 'deviceId and 1 to 100 days are required');
    }
    for (const day of body.days) saveDay(body.deviceId, day);
    const dates = new Set(body.days.map((day) => day.date));
    return HttpResponse.json({ days: mergedDays().filter((day) => dates.has(day.date)) });
  }),

  http.get(`${API}/me/summary`, ({ request }) => {
    if (!signedIn(request)) return accountUnauthorized();
    const today = new URL(request.url).searchParams.get('today');
    if (!today) return problem(400, 'INVALID_DATE', 'today is required');
    return HttpResponse.json(activitySummary(today));
  }),

  http.get(`${API}/me/progress`, ({ request }) =>
    signedIn(request) ? HttpResponse.json({ solvedCases: [...account.solvedCases] }) : accountUnauthorized(),
  ),

  http.put(`${API}/me/progress`, async ({ request }) => {
    if (!signedIn(request)) return accountUnauthorized();
    const body = (await request.json().catch(() => null)) as S['CaseProgress'] | null;
    if (!Array.isArray(body?.solvedCases)) return problem(400, 'INVALID_PROGRESS', 'solvedCases is required');
    for (const id of body.solvedCases) account.solvedCases.add(id);
    return HttpResponse.json({ solvedCases: [...account.solvedCases] });
  }),

  http.get(`${API}/reports`, ({ request }) => {
    const bbox = new URL(request.url).searchParams.get('bbox') ?? '';
    const parts = bbox.split(',').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
      return problem(400, 'INVALID_BBOX', 'bbox must be minLng,minLat,maxLng,maxLat');
    }
    return HttpResponse.json(ex.mapReports);
  }),

  http.patch(`${API}/reports/:id`, async ({ request, params }) => {
    if (!hasToken(request)) return unauthorized();
    const patch = (await request.json().catch(() => null)) as S['ReportPatch'] | null;
    if (!patch || typeof patch.version !== 'number') return problem(400, 'INVALID_REPORT_PATCH', 'version is required');
    const draft = ex.summary.reports.find((r) => r.id === params.id) ?? ex.report;
    const updated: S['Report'] = {
      ...draft,
      id: String(params.id),
      type: patch.type ?? draft.type,
      lat: patch.lat ?? draft.lat,
      lng: patch.lng ?? draft.lng,
      note: patch.note !== undefined ? patch.note : draft.note,
      status: patch.status ?? draft.status,
      version: patch.version + 1,
    };
    if (updated.status === 'DELETED') {
      updated.lat = null;
      updated.lng = null;
      updated.accuracyM = null;
      updated.note = null;
    }
    return HttpResponse.json(updated);
  }),

  http.post(`${API}/reports/:id/complaint`, async ({ request }) => {
    if (!hasToken(request)) return unauthorized();
    const body = (await request.json().catch(() => null)) as S['ComplaintRequest'] | null;
    if (body?.language === 'en') {
      const en: S['Complaint'] = {
        language: 'en',
        text:
          'Sir/Madam, on 26 December 2026 a large pothole was seen on the road in front of the community hall gate. ' +
          'Location: 28.6131, 77.2297. Please inspect this spot and repair the pothole. Thank you.\n\n' +
          'Google Maps: https://www.google.com/maps/search/?api=1&query=28.6131,77.2297',
      };
      return HttpResponse.json(en);
    }
    return HttpResponse.json(ex.complaint);
  }),

  // Static sample pack and silent stand-ins for its audio files.
  http.get(`*${PACK_PATH}/pack.json`, () => HttpResponse.json(ex.samplePack)),

  http.get(`*${PACK_PATH}/audio/*`, ({ request }) => {
    const path = new URL(request.url).pathname;
    const file = path.slice(path.indexOf(`${PACK_PATH}/`) + PACK_PATH.length + 1);
    const durationMs = packAudioDurations().get(file);
    if (durationMs === undefined) return new HttpResponse(null, { status: 404 });
    return HttpResponse.arrayBuffer(silentWav(durationMs), { headers: { 'Content-Type': 'audio/wav' } });
  }),
];

/** Voice answers always come back NEEDS_TAP: `worker.use(...needsTapHandlers)`. */
export const needsTapHandlers = [
  http.post(`${API}/walks/:id/answers`, async ({ request }) => {
    if (!hasToken(request)) return unauthorized();
    const form = await request.formData().catch(() => null);
    const clientAnswerId = form?.get('clientAnswerId');
    const beatId = form?.get('beatId');
    await delay(ANSWER_DELAY_MS);
    return HttpResponse.json(
      withFreshIds(
        ex.answerNeedsTap,
        typeof clientAnswerId === 'string' ? clientAnswerId : ex.answerNeedsTap.clientAnswerId,
        typeof beatId === 'string' ? beatId : ex.answerNeedsTap.beatId,
      ),
    );
  }),
];
