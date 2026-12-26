import { describe, expect, it, vi } from 'vitest';
import samplePack from '../../../contracts/examples/sample-pack.json';
import {
  PackValidationError,
  derivePackBaseUrl,
  loadContentPack,
  resolveAssetUrl,
  resolveContentPack,
  validateContentPack,
} from './packLoader.ts';

function cloneSample(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(samplePack)) as Record<string, unknown>;
}

describe('packLoader', () => {
  it('validates the sample pack including optional lines and sfx', () => {
    const validated = validateContentPack(samplePack);
    expect(validated.packId).toBe('sample-hi');
    expect(validated.language).toBe('hi-IN');
    expect(validated.evaluator).toBe('STREET');
    expect(validated.beats).toHaveLength(4);
    expect(validated.lines?.stop).toHaveLength(1);
    expect(validated.lines?.thinking).toHaveLength(1);
    expect(validated.sfx?.chime?.file).toBe('audio/sample/chime.mp3');
  });

  it('accepts a valid pack without optional lines or sfx', () => {
    const raw = cloneSample();
    delete raw.lines;
    delete raw.sfx;
    const validated = validateContentPack(raw);
    expect(validated.lines).toBeUndefined();
    expect(validated.sfx).toBeUndefined();
  });

  it('rejects a pack with empty beats', () => {
    const raw = cloneSample();
    raw.beats = [];
    expect(() => validateContentPack(raw)).toThrow(PackValidationError);
  });

  it('rejects a pack when firstBeat does not resolve', () => {
    const raw = cloneSample();
    raw.firstBeat = 'MISSING';
    try {
      validateContentPack(raw);
      expect.fail('Expected PackValidationError');
    } catch (err) {
      expect(err).toBeInstanceOf(PackValidationError);
      expect((err as PackValidationError).issues.some((i) => i.includes('firstBeat'))).toBe(true);
    }
  });

  it('rejects a pack with a broken next reference', () => {
    const raw = cloneSample();
    const beats = raw.beats as Array<Record<string, unknown>>;
    beats[0].next = 'NO_SUCH_BEAT';
    try {
      validateContentPack(raw);
      expect.fail('Expected PackValidationError');
    } catch (err) {
      expect(err).toBeInstanceOf(PackValidationError);
      expect((err as PackValidationError).issues.some((i) => i.includes('NO_SUCH_BEAT'))).toBe(true);
    }
  });

  it('rejects a STREET question missing any of the four clue keys', () => {
    const raw = cloneSample();
    const beats = raw.beats as Array<Record<string, unknown>>;
    const clues = beats[1].clues as Record<string, unknown>;
    delete clues.STREETLIGHT;
    try {
      validateContentPack(raw);
      expect.fail('Expected PackValidationError');
    } catch (err) {
      expect(err).toBeInstanceOf(PackValidationError);
      expect((err as PackValidationError).issues.some((i) => i.includes('STREETLIGHT'))).toBe(true);
    }
  });

  it('rejects cycles in the beat graph', () => {
    const raw = cloneSample();
    const beats = raw.beats as Array<Record<string, unknown>>;
    beats[2].next = 'B1';
    try {
      validateContentPack(raw);
      expect.fail('Expected PackValidationError');
    } catch (err) {
      expect(err).toBeInstanceOf(PackValidationError);
      expect((err as PackValidationError).issues.some((i) => i.includes('cycle'))).toBe(true);
    }
  });

  it('rejects unsafe audio paths with traversal or leading slash', () => {
    const raw = cloneSample();
    const beats = raw.beats as Array<Record<string, unknown>>;
    (beats[0].audio as Record<string, unknown>).file = '../secret.mp3';
    expect(() => validateContentPack(raw)).toThrow(PackValidationError);

    expect(() => resolveAssetUrl('https://example.com/packs/v1', '/abs.mp3')).toThrow(PackValidationError);
    expect(() => resolveAssetUrl('https://example.com/packs/v1', '../escape.mp3')).toThrow(PackValidationError);
  });

  it('rejects invalid lines or sfx entries when present', () => {
    const badLines = cloneSample();
    badLines.lines = { unknownKey: [] };
    expect(() => validateContentPack(badLines)).toThrow(PackValidationError);

    const badSfx = cloneSample();
    badSfx.sfx = { chime: { file: 'audio/chime.mp3', durationMs: 0, sha256: 'bad' } };
    expect(() => validateContentPack(badSfx)).toThrow(PackValidationError);
  });

  it('resolves relative audio paths against packBaseUrl for beats, clues, lines, and sfx', () => {
    const validated = validateContentPack(samplePack);
    const resolved = resolveContentPack(validated, 'https://cdn.example.com/packs/sample-hi/v1');

    expect(resolved.baseUrl).toBe('https://cdn.example.com/packs/sample-hi/v1');
    expect(resolved.beatsById.B1.audio.url).toBe('https://cdn.example.com/packs/sample-hi/v1/audio/sample/b1.mp3');

    const q1 = resolved.beatsById.Q1;
    expect(q1.type).toBe('QUESTION');
    if (q1.type === 'QUESTION') {
      expect(q1.clues?.POTHOLE?.[0].url).toBe(
        'https://cdn.example.com/packs/sample-hi/v1/audio/sample/q1_pothole_1.mp3',
      );
    }
    expect(resolved.lines?.stop?.[0].url).toBe('https://cdn.example.com/packs/sample-hi/v1/audio/sample/stop_1.mp3');
    expect(resolved.lines?.thinking?.[0].url).toBe(
      'https://cdn.example.com/packs/sample-hi/v1/audio/sample/think_1.mp3',
    );
    expect(resolved.sfx?.chime?.url).toBe('https://cdn.example.com/packs/sample-hi/v1/audio/sample/chime.mp3');
  });

  it('derives baseUrl from pack JSON URL and handles loadContentPack via fetchImpl', async () => {
    expect(derivePackBaseUrl('https://cdn.example.com/packs/demo/v1/pack.json')).toBe(
      'https://cdn.example.com/packs/demo/v1',
    );
    expect(derivePackBaseUrl('/packs/demo/v1/pack.json')).toBe('/packs/demo/v1');
    expect(derivePackBaseUrl('pack.json')).toBe('');

    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(samplePack), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const loaded = await loadContentPack('https://cdn.example.com/packs/sample-hi/v1/pack.json', { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(loaded.language).toBe('hi-IN');
    expect(loaded.beatsById.B1.audio.url).toBe('https://cdn.example.com/packs/sample-hi/v1/audio/sample/b1.mp3');
  });

  it('throws on non-ok HTTP status in loadContentPack', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response('not found', { status: 404 }));
    await expect(loadContentPack('/packs/missing/pack.json', { fetchImpl })).rejects.toThrow(/404/);
  });

  it('works with any pack language tag without assuming hi-IN', () => {
    const raw = cloneSample();
    raw.language = 'ta-IN';
    const validated = validateContentPack(raw);
    expect(validated.language).toBe('ta-IN');
  });
});
