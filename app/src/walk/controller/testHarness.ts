import { vi } from 'vitest';
import demoPack from '../../../public/packs/gayab-ghanti-demo-hi/v1/pack.json';
import type { AnswerResult, ApiClient, Summary, TapAnswer, VoiceAnswerInput } from '../../api/client.ts';
import type { ContentPack } from '../../api/contentPack.ts';
import { DemoMotionSource, DemoRecorder } from '../../demo/index.ts';
import { createInMemoryOfflineStore, type OfflineStore } from '../../offline/index.ts';
import { FakeAudioPlayer, FakeChimePlayer, FakeRecorder } from '../../platform/audio/index.ts';
import { ManualMotionSource } from '../../platform/motion/index.ts';
import { WakeLockManager, type GeoFix } from '../../story/index.ts';
import type { WalkPorts } from './ports.ts';
import type { WalkAccess, WalkEndInfo, WalkSession, WalkView } from './types.ts';
import { WalkController } from './walkController.ts';

export const DEMO_PACK = demoPack as unknown as ContentPack;
export const PACK_URL = '/packs/gayab-ghanti-demo-hi/v1/pack.json';

export const SESSION: WalkSession = {
  walkId: 'walk-1',
  token: 'token-1',
  packUrl: PACK_URL,
  packId: DEMO_PACK.packId,
  packVersion: DEMO_PACK.version,
  language: DEMO_PACK.language,
  isDemo: false,
};

export const GRANTED: WalkAccess = { motion: 'granted', microphone: 'granted', location: 'granted' };
export const DENIED: WalkAccess = { motion: 'denied', microphone: 'denied', location: 'denied' };

export function voiceResult(input: VoiceAnswerInput, over: Partial<AnswerResult> = {}): AnswerResult {
  return {
    answerId: 'answer-1',
    clientAnswerId: input.clientAnswerId,
    beatId: input.beatId,
    outcome: 'PROBLEM',
    transcript: 'gadda hai, light bhi band',
    findings: [
      { type: 'POTHOLE', confidence: 0.94, reportId: 'report-1' },
      { type: 'STREETLIGHT', confidence: 0.91, reportId: 'report-2' },
    ],
    clueKey: 'POTHOLE',
    echoAudioUrl: null,
    ...over,
  };
}

function tapResult(input: TapAnswer): AnswerResult {
  return {
    answerId: 'answer-tap',
    clientAnswerId: input.clientAnswerId,
    beatId: input.beatId,
    outcome: input.choice === 'CLEAR' ? 'CLEAR' : 'PROBLEM',
    transcript: null,
    findings: input.choice === 'CLEAR' ? [] : [{ type: input.choice, confidence: 1, reportId: 'report-tap' }],
    clueKey: input.choice,
    echoAudioUrl: null,
  };
}

export class FakeNetwork {
  online = true;
  readonly listeners = new Set<(online: boolean) => void>();
  isOnline = (): boolean => this.online;
  subscribe = (listener: (online: boolean) => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  set(online: boolean): void {
    this.online = online;
    for (const listener of [...this.listeners]) listener(online);
  }
}

export function createHarness(pack: ContentPack = DEMO_PACK, store: OfflineStore = createInMemoryOfflineStore()) {
  const log: string[] = [];
  const audio = new FakeAudioPlayer();
  const chime = new FakeChimePlayer();
  chime.setManualMode(true);
  const recorder = new FakeRecorder();
  const sensor = new ManualMotionSource();
  const network = new FakeNetwork();
  const calls = {
    voice: vi.fn(async (_walk: string, _token: string, input: VoiceAnswerInput) => {
      log.push('voice');
      return voiceResult(input);
    }),
    tap: vi.fn(async (_walk: string, _token: string, input: TapAnswer) => {
      log.push(`tap:${input.beatId}`);
      return tapResult(input);
    }),
    finish: vi.fn(async (walkId: string, _token: string, body: { steps: number; activeSeconds: number }) => {
      log.push('finish');
      return { walkId, ...body, clues: [], reports: [] } satisfies Summary;
    }),
  };
  const unlock = vi.fn();
  const disposeAudio = vi.fn();
  const createRecorder = vi.fn(() => recorder);
  const createSensorMotion = vi.fn(() => sensor);
  const readFix = vi.fn(async (): Promise<GeoFix | undefined> => ({ lat: 12.9, lng: 77.6, accuracyM: 9 }));
  const fetchPack = vi.fn(async () => pack);
  let id = 0;
  const ports: WalkPorts = {
    api: {
      submitVoiceAnswer: calls.voice,
      submitTapAnswer: calls.tap,
      finishWalk: calls.finish,
    } as unknown as ApiClient,
    store,
    network,
    fetchPack,
    createAudio: () => ({ player: audio, chime, unlock, dispose: disposeAudio }),
    createRecorder,
    createDemoRecorder: () => new DemoRecorder(),
    createSensorMotion,
    createSwitchMotion: () => new DemoMotionSource(),
    createWakeLock: () => new WakeLockManager({ navigator: {} }),
    readFix,
    now: () => Date.now(),
    createId: () => `id-${(id += 1)}`,
    rng: () => 0,
  };
  return {
    log,
    audio,
    chime,
    recorder,
    sensor,
    network,
    store,
    calls,
    ports,
    unlock,
    disposeAudio,
    createRecorder,
    createSensorMotion,
    readFix,
    fetchPack,
  };
}

export type Harness = ReturnType<typeof createHarness>;

export const settle = (ms = 0): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);

export function clipName(harness: Harness): string {
  return harness.audio.currentUrl?.split('/').at(-1) ?? '';
}

export async function finishClip(harness: Harness): Promise<void> {
  harness.audio.finishCurrent();
  await settle();
}

export function createWalk(
  harness: Harness,
  over: {
    session?: Partial<WalkSession>;
    access?: WalkAccess;
    resumeFromSaved?: boolean;
    showsAccusation?: boolean;
  } = {},
) {
  const onEnded = vi.fn<(info: WalkEndInfo) => void>();
  const walk = new WalkController(
    {
      session: { ...SESSION, ...over.session },
      access: over.access ?? GRANTED,
      resumeFromSaved: over.resumeFromSaved,
      showsAccusation: over.showsAccusation,
      onEnded,
    },
    harness.ports,
  );
  return { walk, onEnded, view: (): WalkView => walk.getView() };
}

export async function startWalk(harness: Harness, over: Parameters<typeof createWalk>[1] = {}) {
  const created = createWalk(harness, over);
  await created.walk.load();
  created.walk.start();
  await settle();
  return created;
}

/** Plays the intro and the question, up to the chime or the taps. */
export async function reachQuestionEnd(harness: Harness): Promise<void> {
  await finishClip(harness);
  await finishClip(harness);
}

export async function reachListening(harness: Harness): Promise<void> {
  await reachQuestionEnd(harness);
  harness.chime.finishCurrent();
  await settle();
}
