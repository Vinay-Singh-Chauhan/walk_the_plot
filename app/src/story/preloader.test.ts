import { describe, expect, it, vi } from 'vitest';
import samplePack from '../../../contracts/examples/sample-pack.json';
import { resolveContentPack, validateContentPack } from './packLoader.ts';
import { Preloader } from './preloader.ts';

function buildLongPack() {
  const baseAudio = (name: string) => ({
    file: `audio/${name}.mp3`,
    caption: `Caption ${name}`,
    durationMs: 1000,
    sha256: '1'.repeat(64),
  });
  const raw = {
    packId: 'long-test',
    version: 1,
    language: 'en-IN',
    mode: 'STREET_STORY' as const,
    evaluator: 'STREET' as const,
    firstBeat: 'B1',
    beats: [
      { id: 'B1', type: 'NARRATION' as const, audio: baseAudio('b1'), next: 'B2' },
      { id: 'B2', type: 'NARRATION' as const, audio: baseAudio('b2'), next: 'B3' },
      { id: 'B3', type: 'NARRATION' as const, audio: baseAudio('b3'), next: 'B4' },
      { id: 'B4', type: 'NARRATION' as const, audio: baseAudio('b4'), next: 'B5' },
      { id: 'B5', type: 'NARRATION' as const, audio: baseAudio('b5'), next: 'END' },
      { id: 'END', type: 'ENDING' as const, audio: baseAudio('end') },
    ],
  };
  return resolveContentPack(validateContentPack(raw), 'https://cdn.example.com/long');
}

describe('Preloader', () => {
  it('preloads the first 3 beats before Start', async () => {
    const pack = buildLongPack();
    const calls: string[] = [];
    const preloader = new Preloader(pack, async (url) => {
      calls.push(url);
    });

    await preloader.preloadInitial();

    expect(calls).toEqual([
      'https://cdn.example.com/long/audio/b1.mp3',
      'https://cdn.example.com/long/audio/b2.mp3',
      'https://cdn.example.com/long/audio/b3.mp3',
    ]);
  });

  it('includes clue clips for upcoming question beats during preloadInitial', async () => {
    const pack = resolveContentPack(validateContentPack(samplePack), 'https://cdn.example.com/sample');
    const calls: string[] = [];
    const preloader = new Preloader(pack, async (url) => {
      calls.push(url);
    });

    await preloader.preloadInitial();

    expect(calls).toContain('https://cdn.example.com/sample/audio/sample/b1.mp3');
    expect(calls).toContain('https://cdn.example.com/sample/audio/sample/q1.mp3');
    expect(calls).toContain('https://cdn.example.com/sample/audio/sample/q1_pothole_1.mp3');
    expect(calls).toContain('https://cdn.example.com/sample/audio/sample/q1_clear_1.mp3');
    expect(calls).toContain('https://cdn.example.com/sample/audio/sample/b2.mp3');
    expect(calls).not.toContain('https://cdn.example.com/sample/audio/sample/end.mp3');
  });

  it('stays 2 beats ahead and deduplicates already loaded URLs', async () => {
    const pack = buildLongPack();
    const calls: string[] = [];
    const preloader = new Preloader(pack, async (url) => {
      calls.push(url);
    });

    await preloader.preloadInitial();
    calls.length = 0;

    await preloader.preloadAhead('B1');
    expect(calls).toEqual([]);

    await preloader.preloadAhead('B2');
    expect(calls).toEqual(['https://cdn.example.com/long/audio/b4.mp3']);

    calls.length = 0;
    await preloader.preloadAhead('B3');
    expect(calls).toEqual(['https://cdn.example.com/long/audio/b5.mp3']);

    calls.length = 0;
    await preloader.preloadAhead('B4');
    expect(calls).toEqual(['https://cdn.example.com/long/audio/end.mp3']);

    calls.length = 0;
    await preloader.preloadAhead('END');
    expect(calls).toEqual([]);
  });

  it('deduplicates concurrent in-flight preload requests', async () => {
    const pack = buildLongPack();
    let resolveFirst!: () => void;
    const preloadFn = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveFirst = resolve;
        }),
    );
    const preloader = new Preloader(pack, preloadFn);

    const p1 = preloader.preloadUrls(['https://cdn.example.com/long/audio/b1.mp3']);
    const p2 = preloader.preloadUrls(['https://cdn.example.com/long/audio/b1.mp3']);

    expect(preloadFn).toHaveBeenCalledTimes(1);
    expect(preloader.isInFlight('https://cdn.example.com/long/audio/b1.mp3')).toBe(true);

    resolveFirst();
    await Promise.all([p1, p2]);

    expect(preloader.hasLoaded('https://cdn.example.com/long/audio/b1.mp3')).toBe(true);
    expect(preloader.isInFlight('https://cdn.example.com/long/audio/b1.mp3')).toBe(false);
  });

  it('ignores prefetch failures gracefully without throwing', async () => {
    const pack = buildLongPack();
    const errors: string[] = [];
    const preloadFn = vi.fn(async (url: string) => {
      if (url.endsWith('b2.mp3')) {
        throw new Error('network error');
      }
    });
    const preloader = new Preloader(pack, preloadFn, {
      onError: (url) => errors.push(url),
    });

    await expect(preloader.preloadInitial()).resolves.toBeUndefined();
    expect(errors).toEqual(['https://cdn.example.com/long/audio/b2.mp3']);
    expect(preloader.hasLoaded('https://cdn.example.com/long/audio/b1.mp3')).toBe(true);
    expect(preloader.hasLoaded('https://cdn.example.com/long/audio/b2.mp3')).toBe(false);
    expect(preloader.hasLoaded('https://cdn.example.com/long/audio/b3.mp3')).toBe(true);
  });
});
