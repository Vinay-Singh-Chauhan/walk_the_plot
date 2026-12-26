import type {
  Beat,
  ClueKey,
  ContentPack,
  EndingBeat,
  EvaluatorType,
  NarrationBeat,
  PackAudio,
  PackLines,
  PackSfx,
  PackSound,
  QuestionBeat,
} from '../api/contentPack.ts';

export const CLUE_KEYS: readonly ClueKey[] = ['POTHOLE', 'GARBAGE', 'STREETLIGHT', 'CLEAR'];
export const LINE_KEYS: readonly (keyof PackLines)[] = ['stop', 'thinking', 'safety', 'retry', 'tapPrompt'];
export const SFX_KEYS: readonly (keyof PackSfx)[] = ['chime', 'bell', 'footsteps'];

const PACK_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,79}$/;
const LANGUAGE_TAG_PATTERN = /^[a-z]{2,3}(-[A-Z]{2})?$/;
const BEAT_ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const RELATIVE_AUDIO_PATTERN = /^(?!\/)(?!.*\.\.)[A-Za-z0-9_./-]+\.(mp3|m4a|ogg|opus|wav)$/;
const SHA256_PATTERN = /^[0-9a-f]{64}$/;

const CLUE_KEY_SET = new Set<string>(CLUE_KEYS);
const LINE_KEY_SET = new Set<string>(LINE_KEYS);
const SFX_KEY_SET = new Set<string>(SFX_KEYS);
const ROOT_KEY_SET = new Set([
  'packId',
  'version',
  'title',
  'language',
  'mode',
  'evaluator',
  'firstBeat',
  'beats',
  'lines',
  'sfx',
]);
const BEAT_KEY_SET = new Set(['id', 'type', 'audio', 'next', 'question', 'clues']);
const AUDIO_KEY_SET = new Set(['file', 'caption', 'durationMs', 'sha256']);
const SOUND_KEY_SET = new Set(['file', 'durationMs', 'sha256']);

export class PackValidationError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid content pack: ${issues.join('; ')}`);
    this.name = 'PackValidationError';
    this.issues = issues;
  }
}

export interface ResolvedPackAudio extends PackAudio {
  readonly url: string;
}

export interface ResolvedPackSound extends PackSound {
  readonly url: string;
}

export interface ResolvedNarrationBeat extends Omit<NarrationBeat, 'audio'> {
  readonly audio: ResolvedPackAudio;
}

export interface ResolvedQuestionBeat extends Omit<QuestionBeat, 'audio' | 'clues'> {
  readonly audio: ResolvedPackAudio;
  readonly clues?: Partial<Record<ClueKey, ResolvedPackAudio[]>>;
}

export interface ResolvedEndingBeat extends Omit<EndingBeat, 'audio'> {
  readonly audio: ResolvedPackAudio;
}

export type ResolvedBeat = ResolvedNarrationBeat | ResolvedQuestionBeat | ResolvedEndingBeat;

export interface ResolvedPackLines {
  readonly stop?: readonly ResolvedPackAudio[];
  readonly thinking?: readonly ResolvedPackAudio[];
  readonly safety?: readonly ResolvedPackAudio[];
  readonly retry?: readonly ResolvedPackAudio[];
  readonly tapPrompt?: readonly ResolvedPackAudio[];
}

export interface ResolvedPackSfx {
  readonly chime?: ResolvedPackSound;
  readonly bell?: ResolvedPackSound;
  readonly footsteps?: ResolvedPackSound;
}

export interface ResolvedContentPack {
  readonly packId: string;
  readonly version: number;
  readonly title?: string;
  readonly language: string;
  readonly mode: 'STREET_STORY';
  readonly evaluator: EvaluatorType;
  readonly firstBeat: string;
  readonly baseUrl: string;
  readonly beats: readonly ResolvedBeat[];
  readonly beatsById: Readonly<Record<string, ResolvedBeat>>;
  readonly lines?: ResolvedPackLines;
  readonly sfx?: ResolvedPackSfx;
}

export interface LoadPackOptions {
  readonly baseUrl?: string;
  readonly fetchImpl?: typeof fetch;
  readonly signal?: AbortSignal;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function checkAllowedKeys(
  obj: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  path: string,
  issues: string[],
): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
      issues.push(`${path}: unexpected property "${key}"`);
    }
  }
}

function validateSound(value: unknown, path: string, issues: string[]): value is PackSound {
  if (!isPlainObject(value)) {
    issues.push(`${path}: must be an object`);
    return false;
  }
  checkAllowedKeys(value, SOUND_KEY_SET, path, issues);

  let ok = true;
  if (typeof value.file !== 'string' || !RELATIVE_AUDIO_PATTERN.test(value.file)) {
    issues.push(`${path}.file: must be a safe relative audio path`);
    ok = false;
  }
  if (typeof value.durationMs !== 'number' || !Number.isInteger(value.durationMs) || value.durationMs < 1) {
    issues.push(`${path}.durationMs: must be a positive integer`);
    ok = false;
  }
  if (typeof value.sha256 !== 'string' || !SHA256_PATTERN.test(value.sha256)) {
    issues.push(`${path}.sha256: must be a 64-character lowercase hex digest`);
    ok = false;
  }
  return ok;
}

function validateAudio(value: unknown, path: string, issues: string[]): value is PackAudio {
  if (!isPlainObject(value)) {
    issues.push(`${path}: must be an object`);
    return false;
  }
  checkAllowedKeys(value, AUDIO_KEY_SET, path, issues);

  let ok = true;
  if (typeof value.file !== 'string' || !RELATIVE_AUDIO_PATTERN.test(value.file)) {
    issues.push(`${path}.file: must be a safe relative audio path`);
    ok = false;
  }
  if (typeof value.caption !== 'string' || value.caption.length === 0) {
    issues.push(`${path}.caption: must be a non-empty string`);
    ok = false;
  }
  if (typeof value.durationMs !== 'number' || !Number.isInteger(value.durationMs) || value.durationMs < 1) {
    issues.push(`${path}.durationMs: must be a positive integer`);
    ok = false;
  }
  if (typeof value.sha256 !== 'string' || !SHA256_PATTERN.test(value.sha256)) {
    issues.push(`${path}.sha256: must be a 64-character lowercase hex digest`);
    ok = false;
  }
  return ok;
}

function validateAudioList(value: unknown, path: string, issues: string[]): value is PackAudio[] {
  if (!Array.isArray(value) || value.length === 0) {
    issues.push(`${path}: must be a non-empty array`);
    return false;
  }
  let ok = true;
  for (let i = 0; i < value.length; i += 1) {
    if (!validateAudio(value[i], `${path}[${i}]`, issues)) {
      ok = false;
    }
  }
  return ok;
}

function validateBeat(value: unknown, index: number, evaluator: string | null, issues: string[]): void {
  const path = `beats[${index}]`;
  if (!isPlainObject(value)) {
    issues.push(`${path}: must be an object`);
    return;
  }
  checkAllowedKeys(value, BEAT_KEY_SET, path, issues);

  if (typeof value.id !== 'string' || !BEAT_ID_PATTERN.test(value.id)) {
    issues.push(`${path}.id: must match BeatId pattern`);
  }

  const beatType = value.type;
  if (beatType !== 'NARRATION' && beatType !== 'QUESTION' && beatType !== 'ENDING') {
    issues.push(`${path}.type: must be NARRATION, QUESTION, or ENDING`);
  }

  validateAudio(value.audio, `${path}.audio`, issues);

  if (beatType === 'ENDING') {
    if ('next' in value && value.next !== undefined) {
      issues.push(`${path}.next: ENDING beat must not have next`);
    }
    if ('clues' in value && value.clues !== undefined) {
      issues.push(`${path}.clues: ENDING beat must not have clues`);
    }
    if ('question' in value && value.question !== undefined) {
      issues.push(`${path}.question: ENDING beat must not have question`);
    }
    return;
  }

  if (beatType === 'NARRATION') {
    if (typeof value.next !== 'string' || !BEAT_ID_PATTERN.test(value.next)) {
      issues.push(`${path}.next: NARRATION beat must have a valid next BeatId`);
    }
    if ('clues' in value && value.clues !== undefined) {
      issues.push(`${path}.clues: NARRATION beat must not have clues`);
    }
    if ('question' in value && value.question !== undefined) {
      issues.push(`${path}.question: NARRATION beat must not have question`);
    }
    return;
  }

  if (beatType === 'QUESTION') {
    if (typeof value.next !== 'string' || !BEAT_ID_PATTERN.test(value.next)) {
      issues.push(`${path}.next: QUESTION beat must have a valid next BeatId`);
    }
    if ('question' in value && value.question !== undefined) {
      if (typeof value.question !== 'string' || value.question.length === 0) {
        issues.push(`${path}.question: must be a non-empty string`);
      }
    }
    if (value.clues !== undefined) {
      if (!isPlainObject(value.clues)) {
        issues.push(`${path}.clues: must be an object`);
      } else {
        for (const key of Object.keys(value.clues)) {
          if (!CLUE_KEY_SET.has(key)) {
            issues.push(`${path}.clues: unknown clue key "${key}"`);
          } else {
            validateAudioList(value.clues[key], `${path}.clues.${key}`, issues);
          }
        }
      }
    }
    if (evaluator === 'STREET') {
      const clues = isPlainObject(value.clues) ? value.clues : {};
      for (const key of CLUE_KEYS) {
        if (!Array.isArray(clues[key]) || clues[key].length === 0) {
          issues.push(`${path}.clues.${key}: STREET question is missing clue key ${key}`);
        }
      }
    }
  }
}

function validateGraph(firstBeat: string, beats: readonly Beat[], issues: string[]): void {
  const byId = new Map<string, Beat>();
  for (const beat of beats) {
    if (byId.has(beat.id)) {
      issues.push(`duplicate beat id "${beat.id}"`);
    } else {
      byId.set(beat.id, beat);
    }
  }

  if (!byId.has(firstBeat)) {
    issues.push(`firstBeat "${firstBeat}" does not resolve to a beat`);
  }

  for (const beat of beats) {
    if (beat.type !== 'ENDING' && !byId.has(beat.next)) {
      issues.push(`beat "${beat.id}" next "${beat.next}" does not resolve to a beat`);
    }
  }

  const reportedCycles = new Set<string>();
  const checked = new Set<string>();
  const starts = byId.has(firstBeat) ? [firstBeat, ...byId.keys()] : [...byId.keys()];

  for (const start of starts) {
    if (checked.has(start)) continue;
    const path: string[] = [];
    let currentId: string | undefined = start;
    while (currentId !== undefined && byId.has(currentId)) {
      const cycleStart = path.indexOf(currentId);
      if (cycleStart !== -1) {
        const cycle = path.slice(cycleStart);
        const key = [...cycle].sort().join(',');
        if (!reportedCycles.has(key)) {
          reportedCycles.add(key);
          issues.push(`cycle detected: ${[...cycle, currentId].join(' -> ')}`);
        }
        break;
      }
      path.push(currentId);
      const beat = byId.get(currentId);
      if (!beat || beat.type === 'ENDING') break;
      currentId = beat.next;
    }
    for (const id of path) {
      checked.add(id);
    }
  }

  const reachable = new Set<string>();
  let cursor: string | undefined = byId.has(firstBeat) ? firstBeat : undefined;
  while (cursor !== undefined && byId.has(cursor) && !reachable.has(cursor)) {
    reachable.add(cursor);
    const beat = byId.get(cursor);
    if (!beat || beat.type === 'ENDING') break;
    cursor = beat.next;
  }
  for (const id of byId.keys()) {
    if (!reachable.has(id)) {
      issues.push(`beat "${id}" is not reachable from firstBeat`);
    }
  }
}

export function validateContentPack(raw: unknown): ContentPack {
  const issues: string[] = [];
  if (!isPlainObject(raw)) {
    throw new PackValidationError(['content pack must be a JSON object']);
  }

  checkAllowedKeys(raw, ROOT_KEY_SET, 'pack', issues);

  if (typeof raw.packId !== 'string' || !PACK_ID_PATTERN.test(raw.packId)) {
    issues.push('packId: must match pack identifier pattern');
  }
  if (typeof raw.version !== 'number' || !Number.isInteger(raw.version) || raw.version < 1) {
    issues.push('version: must be an integer >= 1');
  }
  if (raw.title !== undefined && (typeof raw.title !== 'string' || raw.title.length === 0)) {
    issues.push('title: must be a non-empty string when present');
  }
  if (typeof raw.language !== 'string' || !LANGUAGE_TAG_PATTERN.test(raw.language)) {
    issues.push('language: must be a valid BCP 47 tag');
  }
  if (raw.mode !== 'STREET_STORY') {
    issues.push('mode: must be STREET_STORY');
  }
  const evaluator = raw.evaluator === 'STREET' || raw.evaluator === 'EXAM' ? raw.evaluator : null;
  if (evaluator === null) {
    issues.push('evaluator: must be STREET or EXAM');
  }
  if (typeof raw.firstBeat !== 'string' || !BEAT_ID_PATTERN.test(raw.firstBeat)) {
    issues.push('firstBeat: must be a valid BeatId');
  }

  if (!Array.isArray(raw.beats) || raw.beats.length === 0) {
    issues.push('beats: must be a non-empty array');
  } else {
    for (let i = 0; i < raw.beats.length; i += 1) {
      validateBeat(raw.beats[i], i, evaluator, issues);
    }
  }

  if (raw.lines !== undefined) {
    if (!isPlainObject(raw.lines)) {
      issues.push('lines: must be an object when present');
    } else {
      for (const key of Object.keys(raw.lines)) {
        if (!LINE_KEY_SET.has(key)) {
          issues.push(`lines: unknown key "${key}"`);
        } else {
          validateAudioList(raw.lines[key], `lines.${key}`, issues);
        }
      }
    }
  }

  if (raw.sfx !== undefined) {
    if (!isPlainObject(raw.sfx)) {
      issues.push('sfx: must be an object when present');
    } else {
      for (const key of Object.keys(raw.sfx)) {
        if (!SFX_KEY_SET.has(key)) {
          issues.push(`sfx: unknown key "${key}"`);
        } else {
          validateSound(raw.sfx[key], `sfx.${key}`, issues);
        }
      }
    }
  }

  if (issues.length > 0) {
    throw new PackValidationError(issues);
  }

  const pack = raw as unknown as ContentPack;
  validateGraph(pack.firstBeat, pack.beats, issues);
  if (issues.length > 0) {
    throw new PackValidationError(issues);
  }

  return pack;
}

export function derivePackBaseUrl(packUrl: string): string {
  const clean = packUrl.split('?')[0]?.split('#')[0] ?? packUrl;
  const slashIndex = clean.lastIndexOf('/');
  if (slashIndex === -1) {
    return '';
  }
  return clean.slice(0, slashIndex);
}

export function resolveAssetUrl(baseUrl: string, relativePath: string): string {
  if (!RELATIVE_AUDIO_PATTERN.test(relativePath)) {
    throw new PackValidationError([`unsafe or invalid asset path "${relativePath}"`]);
  }
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  if (normalizedBase.length === 0) {
    return relativePath;
  }
  return `${normalizedBase}/${relativePath}`;
}

function resolveAudio(baseUrl: string, audio: PackAudio): ResolvedPackAudio {
  return {
    ...audio,
    url: resolveAssetUrl(baseUrl, audio.file),
  };
}

function resolveSound(baseUrl: string, sound: PackSound): ResolvedPackSound {
  return {
    ...sound,
    url: resolveAssetUrl(baseUrl, sound.file),
  };
}

function resolveLines(baseUrl: string, lines: PackLines | undefined): ResolvedPackLines | undefined {
  if (!lines) return undefined;
  const resolved: {
    stop?: readonly ResolvedPackAudio[];
    thinking?: readonly ResolvedPackAudio[];
    safety?: readonly ResolvedPackAudio[];
    retry?: readonly ResolvedPackAudio[];
    tapPrompt?: readonly ResolvedPackAudio[];
  } = {};

  for (const key of LINE_KEYS) {
    const list = lines[key];
    if (list) {
      resolved[key] = list.map((item) => resolveAudio(baseUrl, item));
    }
  }
  return resolved;
}

function resolveSfx(baseUrl: string, sfx: PackSfx | undefined): ResolvedPackSfx | undefined {
  if (!sfx) return undefined;
  const resolved: {
    chime?: ResolvedPackSound;
    bell?: ResolvedPackSound;
    footsteps?: ResolvedPackSound;
  } = {};

  for (const key of SFX_KEYS) {
    const sound = sfx[key];
    if (sound) {
      resolved[key] = resolveSound(baseUrl, sound);
    }
  }
  return resolved;
}

export function resolveContentPack(pack: ContentPack, packBaseUrl: string): ResolvedContentPack {
  const normalizedBase = packBaseUrl.replace(/\/+$/, '');
  const beats: ResolvedBeat[] = [];
  const beatsById: Record<string, ResolvedBeat> = {};

  for (const beat of pack.beats) {
    let resolvedBeat: ResolvedBeat;
    if (beat.type === 'QUESTION') {
      const clues: Partial<Record<ClueKey, ResolvedPackAudio[]>> = {};
      if (beat.clues) {
        for (const key of CLUE_KEYS) {
          const variants = beat.clues[key];
          if (variants) {
            clues[key] = variants.map((item) => resolveAudio(normalizedBase, item));
          }
        }
      }
      resolvedBeat = {
        id: beat.id,
        type: 'QUESTION',
        next: beat.next,
        ...(beat.question !== undefined ? { question: beat.question } : {}),
        audio: resolveAudio(normalizedBase, beat.audio),
        ...(beat.clues ? { clues } : {}),
      };
    } else if (beat.type === 'NARRATION') {
      resolvedBeat = {
        ...beat,
        audio: resolveAudio(normalizedBase, beat.audio),
      };
    } else {
      resolvedBeat = {
        ...beat,
        audio: resolveAudio(normalizedBase, beat.audio),
      };
    }
    beats.push(resolvedBeat);
    beatsById[resolvedBeat.id] = resolvedBeat;
  }

  return {
    packId: pack.packId,
    version: pack.version,
    ...(pack.title !== undefined ? { title: pack.title } : {}),
    language: pack.language,
    mode: pack.mode,
    evaluator: pack.evaluator,
    firstBeat: pack.firstBeat,
    baseUrl: normalizedBase,
    beats,
    beatsById,
    ...(pack.lines ? { lines: resolveLines(normalizedBase, pack.lines) } : {}),
    ...(pack.sfx ? { sfx: resolveSfx(normalizedBase, pack.sfx) } : {}),
  };
}

export async function loadContentPack(packUrl: string, options: LoadPackOptions = {}): Promise<ResolvedContentPack> {
  const doFetch = options.fetchImpl ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));
  const response = await doFetch(packUrl, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: options.signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to load content pack from ${packUrl}: HTTP ${response.status}`);
  }

  const raw: unknown = await response.json();
  const validated = validateContentPack(raw);
  const baseUrl = options.baseUrl ?? derivePackBaseUrl(packUrl);
  return resolveContentPack(validated, baseUrl);
}
