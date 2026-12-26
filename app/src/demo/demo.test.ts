import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AnswerResult } from '../api/client.ts';
import { StepDetector } from '../walk/steps/index.ts';
import {
  DEFAULT_DEMO_PACK_SLUG,
  DEFAULT_DEMO_STREET,
  DEMO_RECORDER_MAX_MS,
  DemoMotionSource,
  DemoRecorder,
  buildDemoAnswerResult,
  buildPhoneWalkUrl,
  buildSideBySideComparison,
  demoPackUrl,
  generateHandoffQrDataUrl,
  resolveSampleTranscript,
} from './index.ts';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('DemoMotionSource', () => {
  it('grants access without permissions and toggles walking state', async () => {
    const source = new DemoMotionSource();
    await expect(source.requestAccess()).resolves.toBe('granted');
    expect(source.isWalking()).toBe(false);
    expect(source.toggle()).toBe(true);
    expect(source.isWalking()).toBe(true);
    expect(source.toggle()).toBe(false);
    expect(source.isWalking()).toBe(false);
  });

  it('drives StepDetector to walking when started and stopped 4 s after stopping', () => {
    vi.useFakeTimers();
    const detector = new StepDetector();
    const source = new DemoMotionSource({
      sampleIntervalMs: 50,
      cadenceSpm: 110,
      now: () => Date.now(),
    });

    const stopListening = source.start((t, x, y, z) => {
      detector.push(t, x, y, z);
    });

    source.setWalking(true);
    vi.advanceTimersByTime(3000);
    expect(detector.isWalking(Date.now())).toBe(true);
    expect(detector.getStepCount()).toBeGreaterThanOrEqual(3);

    source.setWalking(false);
    vi.advanceTimersByTime(4500);
    expect(detector.isWalking(Date.now())).toBe(false);
    expect(detector.isStopped(Date.now())).toBe(true);

    const stepsBeforeUnsub = detector.getStepCount();
    stopListening();
    source.setWalking(true);
    vi.advanceTimersByTime(2000);
    expect(detector.getStepCount()).toBe(stepsBeforeUnsub);
  });

  it('clamps cadence and rejects non-finite values', () => {
    const source = new DemoMotionSource();
    source.setCadenceSpm(240);
    expect(source.getCadenceSpm()).toBe(180);
    source.setCadenceSpm(10);
    expect(source.getCadenceSpm()).toBe(60);
    expect(() => source.setCadenceSpm(Number.NaN)).toThrow(RangeError);
  });

  it('emits flat gravity [0, 9.81, 0] while stopped', () => {
    vi.useFakeTimers();
    const samples: Array<[number, number, number]> = [];
    const source = new DemoMotionSource({ sampleIntervalMs: 50, now: () => Date.now() });
    const unsub = source.start((_t, x, y, z) => {
      samples.push([x, y, z]);
    });

    vi.advanceTimersByTime(150);
    unsub();

    expect(samples.length).toBeGreaterThanOrEqual(3);
    for (const [x, y, z] of samples) {
      expect(x).toBe(0);
      expect(y).toBe(9.81);
      expect(z).toBe(0);
    }
  });
});

describe('DemoRecorder', () => {
  it('pulses onLevel in [0, 1] and resolves a valid Blob with zero mic permissions', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', {});

    const levels: number[] = [];
    const recorder = new DemoRecorder({ durationMs: 600, levelIntervalMs: 60 });
    const promise = recorder.record({
      maxMs: 5000,
      silenceMs: 1200,
      onLevel: (level) => levels.push(level),
    });

    vi.advanceTimersByTime(600);
    const blob = await promise;

    expect(blob).toBeInstanceOf(Blob);
    expect(blob.size).toBeGreaterThan(44);
    expect(blob.type).toBe('audio/wav');
    expect(levels.length).toBeGreaterThan(3);
    expect(levels.every((value) => value >= 0 && value <= 1)).toBe(true);
    expect(levels.some((value) => value > 0.2)).toBe(true);
    expect(levels.at(-1)).toBe(0);
  });

  it('resolves immediately when stop() is called', async () => {
    vi.useFakeTimers();
    const recorder = new DemoRecorder({ durationMs: 5000, levelIntervalMs: 50 });
    const levels: number[] = [];

    const promise = recorder.record({
      maxMs: 10000,
      silenceMs: 1500,
      onLevel: (level) => levels.push(level),
    });

    vi.advanceTimersByTime(150);
    recorder.stop();

    const blob = await promise;
    expect(blob.size).toBeGreaterThan(0);
    const countAfterStop = levels.length;
    vi.advanceTimersByTime(500);
    expect(levels.length).toBe(countAfterStop);
  });

  it('rejects on pre-aborted and mid-recording AbortSignal', async () => {
    vi.useFakeTimers();
    const recorder = new DemoRecorder({ durationMs: 2000, levelIntervalMs: 50 });

    const alreadyAborted = new AbortController();
    alreadyAborted.abort();
    await expect(
      recorder.record({ maxMs: 5000, silenceMs: 1000, signal: alreadyAborted.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });

    const controller = new AbortController();
    const promise = recorder.record({ maxMs: 5000, silenceMs: 1000, signal: controller.signal });
    vi.advanceTimersByTime(100);
    controller.abort();
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('clamps maxMs to DEMO_RECORDER_MAX_MS', async () => {
    vi.useFakeTimers();
    const recorder = new DemoRecorder({ durationMs: 30000, levelIntervalMs: 1000 });
    let finished = false;
    const promise = recorder.record({ maxMs: 60000, silenceMs: 1500 }).then((blob) => {
      finished = true;
      return blob;
    });

    vi.advanceTimersByTime(DEMO_RECORDER_MAX_MS - 1);
    expect(finished).toBe(false);
    vi.advanceTimersByTime(1);
    const blob = await promise;
    expect(blob.size).toBeGreaterThan(0);
    expect(finished).toBe(true);
  });
});

describe('demoConfig', () => {
  it('provides a neutral default street and validates demo pack URLs', () => {
    expect(DEFAULT_DEMO_STREET.accuracyM).toBeLessThanOrEqual(50);
    expect(DEFAULT_DEMO_STREET.labelKey).toBe('demo.sampleStreet');
    expect(demoPackUrl(DEFAULT_DEMO_PACK_SLUG, 1)).toBe('/packs/gayab-ghanti-demo/v1/pack.json');
    expect(demoPackUrl('sample-demo-ta', 2)).toBe('/packs/sample-demo-ta/v2/pack.json');
    expect(() => demoPackUrl('   ', 1)).toThrow(RangeError);
    expect(() => demoPackUrl('sample', 0)).toThrow(RangeError);
  });

  it('builds AnswerResults and resolves caller-supplied transcripts by language', () => {
    const transcripts = {
      'en-IN': {
        MULTI: 'There is a pothole and a dark streetlight.',
      },
    };
    expect(resolveSampleTranscript('MULTI', 'en-IN', transcripts)).toBe('There is a pothole and a dark streetlight.');
    expect(resolveSampleTranscript('MULTI', 'ta-IN', transcripts)).toBeNull();

    const multi = buildDemoAnswerResult('MULTI', {
      answerId: 'ans-1',
      clientAnswerId: 'cli-1',
      beatId: 'Q1',
      language: 'en-IN',
      transcriptsByLanguage: transcripts,
    });
    expect(multi.outcome).toBe('PROBLEM');
    expect(multi.clueKey).toBe('POTHOLE');
    expect(multi.findings).toHaveLength(2);
    expect(multi.transcript).toBe('There is a pothole and a dark streetlight.');

    const clear = buildDemoAnswerResult('CLEAR', {
      answerId: 'ans-2',
      clientAnswerId: 'cli-2',
      beatId: 'Q1',
    });
    expect(clear.outcome).toBe('CLEAR');
    expect(clear.clueKey).toBe('CLEAR');
    expect(clear.findings).toHaveLength(0);
  });
});

describe('qrCode', () => {
  it('generates a PNG data URL QR code for https URLs and rejects unsafe schemes', async () => {
    const dataUrl = await generateHandoffQrDataUrl('https://walktheplot.example/?lang=en-IN');
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);

    await expect(generateHandoffQrDataUrl('javascript:alert(1)')).rejects.toThrow();
    await expect(generateHandoffQrDataUrl('data:text/html,hi')).rejects.toThrow();
    await expect(generateHandoffQrDataUrl('not-a-url')).rejects.toThrow();
  });

  it('builds phone walk URLs with optional lang/pack and never includes tokens', () => {
    const url = buildPhoneWalkUrl('https://walktheplot.example', {
      lang: 'ta-IN',
      path: '/walk',
      pack: 'demo-pack',
    });
    expect(url).toBe('https://walktheplot.example/walk?lang=ta-IN&pack=demo-pack');

    const stripped = buildPhoneWalkUrl('https://walktheplot.example/?token=secret#frag', { lang: 'en-IN' });
    expect(stripped).toBe('https://walktheplot.example/?lang=en-IN');
    expect(stripped).not.toContain('token');
    expect(stripped).not.toContain('secret');

    expect(() => buildPhoneWalkUrl('https://walktheplot.example', { path: '//evil.example' })).toThrow();
    expect(() => buildPhoneWalkUrl('javascript:void(0)')).toThrow();
  });
});

describe('buildSideBySideComparison', () => {
  it('maps a multi-finding PROBLEM result with isDemo: true', () => {
    const result: AnswerResult = {
      answerId: 'a1',
      clientAnswerId: 'c1',
      beatId: 'Q1',
      outcome: 'PROBLEM',
      transcript: 'Large pothole and streetlight out',
      findings: [
        { type: 'POTHOLE', confidence: 0.94, reportId: 'r1' },
        { type: 'STREETLIGHT', confidence: 0.91, reportId: 'r2' },
      ],
      clueKey: 'POTHOLE',
      echoAudioUrl: null,
    };

    const view = buildSideBySideComparison(result);
    expect(view.isDemo).toBe(true);
    expect(view.outcome).toBe('PROBLEM');
    expect(view.transcript).toBe('Large pothole and streetlight out');
    expect(view.transcriptFromFallback).toBe(false);
    expect(view.clue).toEqual({ key: 'POTHOLE', hasClue: true });
    expect(view.needsTap).toBe(false);
    expect(view.isClear).toBe(false);
    expect(view.reports).toEqual([
      { reportId: 'r1', type: 'POTHOLE', confidence: 0.94, isDemo: true },
      { reportId: 'r2', type: 'STREETLIGHT', confidence: 0.91, isDemo: true },
    ]);
  });

  it('maps CLEAR results with zero reports', () => {
    const result: AnswerResult = {
      answerId: 'a2',
      clientAnswerId: 'c2',
      beatId: 'Q1',
      outcome: 'CLEAR',
      transcript: 'Street looks clear',
      findings: [],
      clueKey: 'CLEAR',
      echoAudioUrl: null,
    };

    const view = buildSideBySideComparison(result);
    expect(view.isDemo).toBe(true);
    expect(view.isClear).toBe(true);
    expect(view.needsTap).toBe(false);
    expect(view.clue).toEqual({ key: 'CLEAR', hasClue: true });
    expect(view.reports).toEqual([]);
  });

  it('maps NEEDS_TAP results and applies fallback transcript when missing', () => {
    const result: AnswerResult = {
      answerId: 'a3',
      clientAnswerId: 'c3',
      beatId: 'Q1',
      outcome: 'NEEDS_TAP',
      transcript: null,
      findings: [],
      clueKey: null,
      echoAudioUrl: null,
    };

    const view = buildSideBySideComparison(result, 'Sample spoken line');
    expect(view.isDemo).toBe(true);
    expect(view.needsTap).toBe(true);
    expect(view.isClear).toBe(false);
    expect(view.transcript).toBe('Sample spoken line');
    expect(view.transcriptFromFallback).toBe(true);
    expect(view.clue).toEqual({ key: null, hasClue: false });
    expect(view.reports).toEqual([]);
  });
});

describe('12-language rule', () => {
  it('contains no hardcoded default Hindi locale or Devanagari text in app/src/demo/', () => {
    const files = import.meta.glob('./*.ts', { query: '?raw', import: 'default', eager: true }) as Record<
      string,
      string
    >;
    const defaultLocalePattern = new RegExp(`hi${'-IN'}`, 'i');
    const devanagariPattern = /[\u0900-\u097F]/;

    const entries = Object.entries(files);
    expect(entries.length).toBeGreaterThanOrEqual(6);

    for (const [name, content] of entries) {
      expect(content, `${name} must not hardcode the default Hindi locale`).not.toMatch(defaultLocalePattern);
      expect(content, `${name} must not contain Devanagari prose`).not.toMatch(devanagariPattern);
    }
  });
});
