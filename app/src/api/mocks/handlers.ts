// MSW v2 handlers that serve contracts/examples for every path in
// contracts/openapi.yaml, so the app runs the full walk with no server.
//
// Pick the voice-answer result with ?mockAnswer=problem|clear|needs-tap|stop on
// the page URL, with setMockAnswerScenario(), or with worker.use(...needsTapHandlers).
import { delay, http, HttpResponse } from 'msw';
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

export function resetMockState(): void {
  walks.clear();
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
