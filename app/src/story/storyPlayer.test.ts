import { afterEach, describe, expect, it, vi } from 'vitest';
import samplePack from '../../../contracts/examples/sample-pack.json';
import { resolveContentPack, validateContentPack } from './packLoader.ts';
import {
  StoryPlayer,
  type AnswerResponse,
  type ApiPort,
  type AudioPlayOptions,
  type AudioPort,
  type PersistencePort,
  type RecordOptions,
  type RecordResult,
  type RecorderPort,
  type VoiceAnswerSubmission,
} from './storyPlayer.ts';
import { SPEECH_TIMEOUT_MS, STOP_LINE_DELAY_MS } from '../walk/state/index.ts';

interface PlayCall {
  url: string;
  options?: AudioPlayOptions;
}

function createFakeAudio() {
  const plays: PlayCall[] = [];
  const preloads: string[] = [];
  let currentTime = 0;
  let paused = false;
  let stopped = false;

  const port: AudioPort = {
    play(url, options) {
      paused = false;
      stopped = false;
      currentTime = options?.resumeFrom ?? 0;
      plays.push({ url, options });
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
    },
    stop() {
      stopped = true;
    },
    async preload(url) {
      preloads.push(url);
    },
    getCurrentTime() {
      return currentTime;
    },
  };

  return {
    port,
    plays,
    preloads,
    get lastPlay() {
      return plays[plays.length - 1];
    },
    setCurrentTime(seconds: number) {
      currentTime = seconds;
    },
    finishLast() {
      plays[plays.length - 1]?.options?.onEnded?.();
    },
    get paused() {
      return paused;
    },
    get stopped() {
      return stopped;
    },
  };
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createFakeRecorder() {
  const calls: RecordOptions[] = [];
  let stopCount = 0;
  let current = createDeferred<RecordResult>();

  const port: RecorderPort = {
    record(options) {
      calls.push(options);
      current = createDeferred<RecordResult>();
      return current.promise;
    },
    stop() {
      stopCount += 1;
    },
  };

  return {
    port,
    calls,
    get stopCount() {
      return stopCount;
    },
    resolveWith(reason: RecordResult['reason'] = 'SILENCE') {
      current.resolve({ blob: new Blob(['audio'], { type: 'audio/webm' }), reason });
    },
    rejectWith(error: unknown) {
      current.reject(error);
    },
  };
}

function createFakeApi(overrides?: Partial<ApiPort>) {
  const voiceCalls: VoiceAnswerSubmission[] = [];
  const api: ApiPort = {
    submitVoiceAnswer:
      overrides?.submitVoiceAnswer ??
      vi.fn(async (input: VoiceAnswerSubmission): Promise<AnswerResponse> => {
        voiceCalls.push(input);
        return {
          outcome: 'PROBLEM',
          clueKey: 'POTHOLE',
          findings: [{ type: 'POTHOLE', confidence: 0.94, reportId: 'r-1' }],
          echoAudioUrl: 'https://api.example.com/echo/1.mp3',
        };
      }),
    submitTapAnswer:
      overrides?.submitTapAnswer ??
      vi.fn(async () => ({
        outcome: 'CLEAR' as const,
        clueKey: 'CLEAR' as const,
        findings: [],
      })),
    finishWalk: overrides?.finishWalk ?? vi.fn(async () => ({})),
  };
  return { api, voiceCalls };
}

function createFakePersistence() {
  const progress: Array<{ beatId: string; reason: string; positionSeconds: number; ending: boolean }> = [];
  const queuedTaps: Array<{ beatId: string; choice: string; clientAnswerId: string; language: string }> = [];
  const port: PersistencePort = {
    saveProgress(snapshot) {
      progress.push({
        beatId: snapshot.beatId,
        reason: snapshot.reason,
        positionSeconds: snapshot.positionSeconds,
        ending: snapshot.ending,
      });
    },
    enqueueTapAnswer(answer) {
      queuedTaps.push({
        beatId: answer.beatId,
        choice: answer.choice,
        clientAnswerId: answer.clientAnswerId,
        language: answer.language,
      });
    },
  };
  return { port, progress, queuedTaps };
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

function loadSamplePack() {
  return resolveContentPack(validateContentPack(samplePack), 'https://cdn.example.com/sample');
}

describe('StoryPlayer', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('plays the full sample pack from READY through ENDING without waiting on echoAudioUrl', async () => {
    vi.useFakeTimers();
    const pack = loadSamplePack();
    const audio = createFakeAudio();
    const recorder = createFakeRecorder();
    const { api, voiceCalls } = createFakeApi();
    const persistence = createFakePersistence();
    const onOpenReview = vi.fn();

    const player = new StoryPlayer({
      pack,
      walkId: 'walk-1',
      audio: audio.port,
      recorder: recorder.port,
      api,
      persistence: persistence.port,
      onOpenReview,
      rng: () => 0,
    });

    await player.prepare();
    expect(audio.preloads).toContain('https://cdn.example.com/sample/audio/sample/b1.mp3');
    expect(audio.preloads).toContain('https://cdn.example.com/sample/audio/sample/q1.mp3');
    expect(audio.preloads).toContain('https://cdn.example.com/sample/audio/sample/b2.mp3');
    expect(player.getState().status).toBe('READY');

    await player.start();
    expect(player.getState().status).toBe('PLAYING');
    expect(audio.lastPlay.url).toBe('https://cdn.example.com/sample/audio/sample/b1.mp3');

    // B1 finishes -> Q1 ASKING
    audio.finishLast();
    expect(player.getState().status).toBe('ASKING');
    expect(audio.lastPlay.url).toBe('https://cdn.example.com/sample/audio/sample/q1.mp3');

    // Q1 finishes -> chime plays, recording has NOT started yet (S2)
    audio.finishLast();
    expect(player.getState().status).toBe('ASKING');
    expect(player.getState().askingStage).toBe('CHIME');
    expect(audio.lastPlay.url).toBe('https://cdn.example.com/sample/audio/sample/chime.mp3');
    expect(recorder.calls).toHaveLength(0);

    // Chime finishes -> LISTENING starts recording
    audio.finishLast();
    expect(player.getState().status).toBe('LISTENING');
    expect(recorder.calls).toHaveLength(1);

    // Recording ends -> THINKING plays filler and calls API with pack.language
    recorder.resolveWith('SILENCE');
    await flushMicrotasks();

    expect(voiceCalls).toHaveLength(1);
    expect(voiceCalls[0].language).toBe('hi-IN');

    // Clue plays immediately even though response included echoAudioUrl
    expect(player.getState().status).toBe('PLAYING');
    expect(player.getState().playingKind).toBe('CLUE');
    expect(audio.plays.some((p) => p.url.endsWith('think_1.mp3'))).toBe(true);
    expect(audio.lastPlay.url).toBe('https://cdn.example.com/sample/audio/sample/q1_pothole_1.mp3');

    // Clue finishes -> B2
    audio.finishLast();
    expect(player.getState().currentBeatId).toBe('B2');
    expect(audio.lastPlay.url).toBe('https://cdn.example.com/sample/audio/sample/b2.mp3');

    // B2 finishes -> END
    audio.finishLast();
    expect(player.getState().currentBeatId).toBe('END');
    expect(audio.lastPlay.url).toBe('https://cdn.example.com/sample/audio/sample/end.mp3');

    // END finishes -> ENDING / done
    audio.finishLast();
    await flushMicrotasks();
    expect(player.getState().status).toBe('ENDING');
    expect(player.getState().done).toBe(true);
    expect(onOpenReview).toHaveBeenCalledWith('COMPLETED');
    expect(api.finishWalk).toHaveBeenCalledWith(
      expect.objectContaining({
        walkId: 'walk-1',
        language: 'hi-IN',
      }),
    );
    expect(persistence.progress.some((p) => p.ending)).toBe(true);

    await player.dispose();
  });

  it('opens TAP_ANSWER after 5s speech timeout and ignores late reply', async () => {
    vi.useFakeTimers();
    const pack = loadSamplePack();
    const audio = createFakeAudio();
    const recorder = createFakeRecorder();
    const deferred = createDeferred<AnswerResponse>();
    const { api } = createFakeApi({
      submitVoiceAnswer: vi.fn(() => deferred.promise),
    });

    const player = new StoryPlayer({
      pack,
      walkId: 'walk-timeout',
      audio: audio.port,
      recorder: recorder.port,
      api,
      rng: () => 0,
    });

    await player.start();
    audio.finishLast(); // B1 -> Q1
    audio.finishLast(); // Q1 -> chime
    audio.finishLast(); // chime -> LISTENING
    recorder.resolveWith('SILENCE');
    await flushMicrotasks();

    expect(player.getState().status).toBe('THINKING');

    vi.advanceTimersByTime(SPEECH_TIMEOUT_MS);
    expect(player.getState().status).toBe('TAP_ANSWER');
    expect(player.getState().tapReason).toBe('TIMEOUT');

    // Late voice reply arrives after timeout -> ignored
    deferred.resolve({
      outcome: 'PROBLEM',
      clueKey: 'GARBAGE',
      findings: [{ type: 'GARBAGE', confidence: 0.9, reportId: 'r-late' }],
    });
    await flushMicrotasks();
    expect(player.getState().status).toBe('TAP_ANSWER');
    expect(player.getState().findings).toHaveLength(0);

    // User taps POTHOLE -> plays POTHOLE clue
    player.submitTap('POTHOLE');
    await flushMicrotasks();
    expect(player.getState().status).toBe('PLAYING');
    expect(player.getState().activeClueKey).toBe('POTHOLE');
    expect(audio.lastPlay.url).toBe('https://cdn.example.com/sample/audio/sample/q1_pothole_1.mp3');

    await player.dispose();
  });

  it('preserves exact audio position across pause/resume and stop line interruption', async () => {
    vi.useFakeTimers();
    const pack = loadSamplePack();
    const audio = createFakeAudio();
    const recorder = createFakeRecorder();
    const { api } = createFakeApi();

    const player = new StoryPlayer({
      pack,
      walkId: 'walk-pos',
      audio: audio.port,
      recorder: recorder.port,
      api,
      rng: () => 0,
    });

    await player.start();
    audio.setCurrentTime(3.75);

    await player.pause('USER');
    expect(player.getState().status).toBe('PAUSED');
    expect(audio.paused).toBe(true);

    await player.resume();
    expect(player.getState().status).toBe('PLAYING');
    expect(audio.lastPlay.url).toBe('https://cdn.example.com/sample/audio/sample/b1.mp3');
    expect(audio.lastPlay.options?.resumeFrom).toBeCloseTo(3.75, 2);

    // Now test STOPPED -> stop line plays -> STEPS_WALKING resumes B1 at saved position
    audio.setCurrentTime(4.5);
    player.dispatch({ type: 'WALK_STOPPED' });
    expect(player.getState().status).toBe('STOPPED');

    vi.advanceTimersByTime(STOP_LINE_DELAY_MS);
    expect(audio.lastPlay.url).toBe('https://cdn.example.com/sample/audio/sample/stop_1.mp3');

    player.dispatch({ type: 'STEPS_WALKING', steps: 10 });
    expect(player.getState().status).toBe('PLAYING');
    expect(audio.lastPlay.url).toBe('https://cdn.example.com/sample/audio/sample/b1.mp3');
    expect(audio.lastPlay.options?.resumeFrom).toBeCloseTo(4.5, 2);

    await player.dispose();
  });

  it('pauses audio/recording, saves progress, and releases wake lock on visibilitychange hidden', async () => {
    let visibilityState: DocumentVisibilityState = 'visible';
    const listeners = new Set<() => void>();
    const fakeDoc = {
      get visibilityState() {
        return visibilityState;
      },
      addEventListener: (_type: 'visibilitychange', fn: () => void) => listeners.add(fn),
      removeEventListener: (_type: 'visibilitychange', fn: () => void) => listeners.delete(fn),
    };
    const release = vi.fn(async () => undefined);
    const fakeWakeNav = {
      wakeLock: {
        request: vi.fn(async () => ({
          released: false,
          release,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        })),
      },
    };

    const pack = loadSamplePack();
    const audio = createFakeAudio();
    const recorder = createFakeRecorder();
    const { api } = createFakeApi();
    const persistence = createFakePersistence();

    const player = new StoryPlayer({
      pack,
      walkId: 'walk-vis',
      audio: audio.port,
      recorder: recorder.port,
      api,
      persistence: persistence.port,
      document: fakeDoc,
      navigator: fakeWakeNav,
    });

    await player.start();
    audio.setCurrentTime(2.1);

    visibilityState = 'hidden';
    for (const listener of listeners) {
      listener();
    }
    await flushMicrotasks();

    expect(player.getState().status).toBe('PAUSED');
    expect(player.getState().pauseReason).toBe('BACKGROUND');
    expect(audio.paused).toBe(true);
    expect(release).toHaveBeenCalledTimes(1);
    expect(persistence.progress.some((p) => p.reason === 'PAUSED' && p.positionSeconds === 2.1)).toBe(true);

    await player.dispose();
  });

  it('falls back to taps offline and queues tap answers via persistence hook', async () => {
    const pack = loadSamplePack();
    const audio = createFakeAudio();
    const recorder = createFakeRecorder();
    const { api } = createFakeApi();
    const persistence = createFakePersistence();

    const player = new StoryPlayer({
      pack,
      walkId: 'walk-offline',
      audio: audio.port,
      recorder: recorder.port,
      api,
      persistence: persistence.port,
      online: false,
      rng: () => 0,
    });

    await player.start();
    audio.finishLast(); // B1 -> Q1
    audio.finishLast(); // Q1 -> TAP_ANSWER (offline)

    expect(player.getState().status).toBe('TAP_ANSWER');
    expect(player.getState().tapReason).toBe('OFFLINE');

    player.submitTap('STREETLIGHT', 'client-tap-1');
    await flushMicrotasks();

    expect(api.submitTapAnswer).not.toHaveBeenCalled();
    expect(persistence.queuedTaps).toEqual([
      {
        beatId: 'Q1',
        choice: 'STREETLIGHT',
        clientAnswerId: 'client-tap-1',
        language: 'hi-IN',
      },
    ]);
    expect(player.getState().status).toBe('PLAYING');
    expect(audio.lastPlay.url).toBe('https://cdn.example.com/sample/audio/sample/q1_light_1.mp3');

    await player.dispose();
  });

  it('ignores a stale Q1 voice reply after advancing to Q2', async () => {
    vi.useFakeTimers();
    const baseAudio = (name: string) => ({
      file: `audio/${name}.mp3`,
      caption: `Caption ${name}`,
      durationMs: 1000,
      sha256: '2'.repeat(64),
    });
    const cluesFor = (prefix: string) => ({
      POTHOLE: [baseAudio(`${prefix}_p`)],
      GARBAGE: [baseAudio(`${prefix}_g`)],
      STREETLIGHT: [baseAudio(`${prefix}_l`)],
      CLEAR: [baseAudio(`${prefix}_c`)],
    });
    const twoQPack = resolveContentPack(
      validateContentPack({
        packId: 'two-q',
        version: 1,
        language: 'en-IN',
        mode: 'STREET_STORY',
        evaluator: 'STREET',
        firstBeat: 'Q1',
        beats: [
          { id: 'Q1', type: 'QUESTION', audio: baseAudio('q1'), clues: cluesFor('q1'), next: 'Q2' },
          { id: 'Q2', type: 'QUESTION', audio: baseAudio('q2'), clues: cluesFor('q2'), next: 'END' },
          { id: 'END', type: 'ENDING', audio: baseAudio('end') },
        ],
        sfx: {
          chime: { file: 'audio/chime.mp3', durationMs: 300, sha256: '3'.repeat(64) },
        },
      }),
      'https://cdn.example.com/two-q',
    );

    const q1Deferred = createDeferred<AnswerResponse>();
    const q2Deferred = createDeferred<AnswerResponse>();
    let callNum = 0;
    const { api } = createFakeApi({
      submitVoiceAnswer: vi.fn(() => {
        callNum += 1;
        return callNum === 1 ? q1Deferred.promise : q2Deferred.promise;
      }),
    });

    const audio = createFakeAudio();
    const recorder = createFakeRecorder();

    const player = new StoryPlayer({
      pack: twoQPack,
      walkId: 'walk-stale',
      audio: audio.port,
      recorder: recorder.port,
      api,
      rng: () => 0,
    });

    await player.start();
    // Q1 -> chime -> LISTENING -> THINKING
    audio.finishLast();
    audio.finishLast();
    recorder.resolveWith('SILENCE');
    await flushMicrotasks();
    expect(player.getState().status).toBe('THINKING');

    // User taps CLEAR on Q1 before voice reply arrives -> plays Q1 clear clue
    player.submitTap('CLEAR');
    await flushMicrotasks();
    expect(player.getState().playingKind).toBe('CLUE');

    // Clue finishes -> Q2 starts -> chime -> LISTENING -> THINKING
    audio.finishLast();
    expect(player.getState().currentBeatId).toBe('Q2');
    audio.finishLast(); // Q2 -> chime
    audio.finishLast(); // chime -> LISTENING
    recorder.resolveWith('SILENCE');
    await flushMicrotasks();
    expect(player.getState().currentBeatId).toBe('Q2');
    expect(player.getState().status).toBe('THINKING');

    // Stale Q1 voice reply finally arrives -> MUST be ignored!
    q1Deferred.resolve({
      outcome: 'PROBLEM',
      clueKey: 'POTHOLE',
      findings: [{ type: 'POTHOLE', confidence: 0.99, reportId: 'stale-q1' }],
    });
    await flushMicrotasks();

    expect(player.getState().currentBeatId).toBe('Q2');
    expect(player.getState().status).toBe('THINKING');
    expect(player.getState().findings).toHaveLength(0);

    // Real Q2 reply arrives -> accepted cleanly
    q2Deferred.resolve({
      outcome: 'PROBLEM',
      clueKey: 'GARBAGE',
      findings: [{ type: 'GARBAGE', confidence: 0.91, reportId: 'real-q2' }],
    });
    await flushMicrotasks();

    expect(player.getState().currentBeatId).toBe('Q2');
    expect(player.getState().status).toBe('PLAYING');
    expect(player.getState().activeClueKey).toBe('GARBAGE');
    expect(player.getState().findings).toHaveLength(1);
    expect(player.getState().findings[0].reportId).toBe('real-q2');

    await player.dispose();
  });
});
