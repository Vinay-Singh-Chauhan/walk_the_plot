// Tiny typed client for contracts/openapi.yaml. The walk token travels only in
// the X-Walk-Token header; this module never logs requests, tokens or bodies.
import type { components } from './schema';

type S = components['schemas'];

export type ProblemType = S['ProblemType'];
export type ClueKey = S['ClueKey'];
export type Outcome = S['Outcome'];
export type ReportStatus = S['ReportStatus'];
export type Problem = S['Problem'];
export type Health = S['Health'];
export type WalkStartRequest = S['WalkStartRequest'];
export type WalkStart = S['WalkStart'];
export type AnswerResult = S['AnswerResult'];
export type Finding = S['Finding'];
export type TapAnswer = S['TapAnswer'];
export type FinishRequest = S['FinishRequest'];
export type Summary = S['Summary'];
export type Report = S['Report'];
export type ReportPatch = S['ReportPatch'];
export type ComplaintRequest = S['ComplaintRequest'];
export type Complaint = S['Complaint'];
export type PublicReport = S['PublicReport'];
export type PublicReportList = S['PublicReportList'];
export type Handoff = S['Handoff'];
export type HandoffRedeemed = S['HandoffRedeemed'];

export const WALK_TOKEN_HEADER = 'X-Walk-Token';

/** A non-2xx reply. `problem` is the server's problem+json body, when it sent one. */
export class ApiError extends Error {
  readonly status: number;
  readonly problem: Problem | null;
  /** From the Retry-After header, when it was sent as seconds. */
  readonly retryAfterSeconds: number | null;

  constructor(status: number, problem: Problem | null, retryAfterSeconds: number | null = null) {
    super(problem ? `${problem.code}: ${problem.title}` : `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
    this.retryAfterSeconds = retryAfterSeconds;
  }

  get code(): string | null {
    return this.problem?.code ?? null;
  }
}

export interface VoiceAnswerInput {
  audio: Blob;
  /** Defaults to answer.<subtype> from the blob type. */
  filename?: string;
  clientAnswerId: string;
  beatId: string;
  lat?: number;
  lng?: number;
  accuracyM?: number;
}

/** [minLng, minLat, maxLng, maxLat] */
export type BBox = readonly [number, number, number, number];

export interface CallOptions {
  signal?: AbortSignal;
}

export interface ApiClientOptions {
  /** Origin of the API; empty means same origin. Defaults to VITE_API_BASE. */
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

type Expect = 'json' | 'blob-or-empty' | 'empty';

interface RequestSpec {
  method: 'GET' | 'POST' | 'PATCH';
  path: string;
  token?: string;
  json?: unknown;
  form?: FormData;
  expect?: Expect;
  signal?: AbortSignal;
}

function readEnvBase(): string {
  const value: unknown = import.meta.env.VITE_API_BASE;
  return typeof value === 'string' ? value : '';
}

const seg = (value: string): string => encodeURIComponent(value);

function extensionFor(type: string): string {
  const subtype = type.split(';')[0]?.split('/')[1];
  return subtype && /^[a-z0-9.+-]+$/i.test(subtype) ? subtype : 'bin';
}

async function readProblem(res: Response): Promise<Problem | null> {
  const type = res.headers.get('Content-Type') ?? '';
  if (!type.includes('json')) return null;
  try {
    const body: unknown = await res.json();
    if (body && typeof body === 'object' && 'code' in body && 'status' in body) return body as Problem;
  } catch {
    // body was not JSON; fall through
  }
  return null;
}

function readRetryAfter(res: Response): number | null {
  const seconds = Number.parseInt(res.headers.get('Retry-After') ?? '', 10);
  return seconds > 0 ? seconds : null;
}

export function createApiClient(options: ApiClientOptions = {}) {
  const base = `${(options.baseUrl ?? readEnvBase()).replace(/\/+$/, '')}/api/v1`;
  const doFetch = options.fetchImpl ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));

  async function call<T>(spec: RequestSpec): Promise<T> {
    const headers = new Headers({ Accept: 'application/json, application/problem+json' });
    if (spec.token) headers.set(WALK_TOKEN_HEADER, spec.token);
    let body: BodyInit | undefined;
    if (spec.form) {
      body = spec.form;
    } else if (spec.json !== undefined) {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(spec.json);
    }
    if (spec.expect === 'blob-or-empty') headers.set('Accept', 'audio/mpeg, application/problem+json');

    const res = await doFetch(`${base}${spec.path}`, {
      method: spec.method,
      headers,
      body,
      signal: spec.signal,
      credentials: 'omit',
      cache: 'no-store',
    });

    if (!res.ok) throw new ApiError(res.status, await readProblem(res), readRetryAfter(res));
    if (spec.expect === 'blob-or-empty') {
      return (res.status === 204 ? null : await res.blob()) as T;
    }
    if (spec.expect === 'empty') return undefined as T;
    return (await res.json()) as T;
  }

  return {
    health: (opts: CallOptions = {}) => call<Health>({ method: 'GET', path: '/health', ...opts }),

    startWalk: (input: WalkStartRequest = {}, opts: CallOptions = {}) =>
      call<WalkStart>({ method: 'POST', path: '/walks', json: input, ...opts }),

    /** Sarvam trouble comes back as 200 with outcome NEEDS_TAP, not as an error. */
    submitVoiceAnswer: (walkId: string, token: string, input: VoiceAnswerInput, opts: CallOptions = {}) => {
      const form = new FormData();
      form.append('audio', input.audio, input.filename ?? `answer.${extensionFor(input.audio.type)}`);
      form.append('clientAnswerId', input.clientAnswerId);
      form.append('beatId', input.beatId);
      if (input.lat !== undefined) form.append('lat', String(input.lat));
      if (input.lng !== undefined) form.append('lng', String(input.lng));
      if (input.accuracyM !== undefined) form.append('accuracyM', String(input.accuracyM));
      return call<AnswerResult>({ method: 'POST', path: `/walks/${seg(walkId)}/answers`, token, form, ...opts });
    },

    submitTapAnswer: (walkId: string, token: string, input: TapAnswer, opts: CallOptions = {}) =>
      call<AnswerResult>({ method: 'POST', path: `/walks/${seg(walkId)}/answers/tap`, token, json: input, ...opts }),

    /** Echo line audio, or null (204) when the recorded clue should be used. */
    getEchoAudio: (walkId: string, token: string, answerId: string, opts: CallOptions = {}) =>
      call<Blob | null>({
        method: 'GET',
        path: `/walks/${seg(walkId)}/answers/${seg(answerId)}/echo`,
        token,
        expect: 'blob-or-empty',
        ...opts,
      }),

    finishWalk: (walkId: string, token: string, input: FinishRequest, opts: CallOptions = {}) =>
      call<Summary>({ method: 'POST', path: `/walks/${seg(walkId)}/finish`, token, json: input, ...opts }),

    getSummary: (walkId: string, token: string, opts: CallOptions = {}) =>
      call<Summary>({ method: 'GET', path: `/walks/${seg(walkId)}/summary`, token, ...opts }),

    patchReport: (reportId: string, token: string, patch: ReportPatch, opts: CallOptions = {}) =>
      call<Report>({ method: 'PATCH', path: `/reports/${seg(reportId)}`, token, json: patch, ...opts }),

    createComplaint: (reportId: string, token: string, input: ComplaintRequest, opts: CallOptions = {}) =>
      call<Complaint>({ method: 'POST', path: `/reports/${seg(reportId)}/complaint`, token, json: input, ...opts }),

    /** Public: confirmed, non-demo reports, at most 200. */
    listPublicReports: (bbox: BBox, opts: CallOptions = {}) =>
      call<PublicReportList>({ method: 'GET', path: `/reports?bbox=${bbox.join(',')}`, ...opts }),

    createHandoff: (walkId: string, token: string, opts: CallOptions = {}) =>
      call<Handoff>({ method: 'POST', path: `/walks/${seg(walkId)}/handoff`, token, ...opts }),

    redeemHandoff: (code: string, opts: CallOptions = {}) =>
      call<HandoffRedeemed>({ method: 'POST', path: '/handoffs/redeem', json: { code }, ...opts }),

    /** Closed test on Google Play. Never says whether the email was already on the list. */
    signUpTester: (email: string, opts: CallOptions = {}) =>
      call<undefined>({ method: 'POST', path: '/testers', json: { email }, expect: 'empty', ...opts }),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

/** Client for VITE_API_BASE (empty means same origin). */
export const api: ApiClient = createApiClient();
