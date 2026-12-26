import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SampleAnswerRecorder } from './sampleAnswer.ts';

const options = { maxMs: 12_000, silenceMs: 1500 };
const clip = new Blob(['mp3'], { type: 'audio/mpeg' });

function setup(load: () => Promise<Blob> = async () => clip) {
  const player = { play: vi.fn(async () => undefined), pause: vi.fn(), currentTime: 9 };
  const recorder = new SampleAnswerRecorder({ load, createPlayer: () => player });
  return { player, recorder };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('SampleAnswerRecorder', () => {
  it('plays the spoken sample and hands over that same clip when it ends', async () => {
    const { player, recorder } = setup();
    await vi.advanceTimersByTimeAsync(0);
    const answer = recorder.record(options);
    expect(player.play).toHaveBeenCalledTimes(1);
    expect(player.currentTime).toBe(0);
    await vi.advanceTimersByTimeAsync(4000);
    expect(await answer).toBe(clip);
  });

  it('goes quiet at once when the user taps done or leaves', async () => {
    const { player, recorder } = setup();
    await vi.advanceTimersByTimeAsync(0);
    const done = recorder.record(options);
    recorder.stop();
    expect(await done).toBe(clip);
    expect(player.pause).toHaveBeenCalledTimes(1);

    const abort = new AbortController();
    const left = recorder.record({ ...options, signal: abort.signal });
    const rejected = expect(left).rejects.toMatchObject({ name: 'AbortError' });
    abort.abort();
    await rejected;
    expect(player.pause).toHaveBeenCalledTimes(2);
  });

  it('still answers when the clip cannot load or the browser blocks sound', async () => {
    const { player, recorder } = setup(() => Promise.reject(new TypeError('offline')));
    player.play.mockRejectedValue(new DOMException('blocked', 'NotAllowedError'));
    await vi.advanceTimersByTimeAsync(0);
    const answer = recorder.record(options);
    await vi.advanceTimersByTimeAsync(4000);
    expect((await answer).type).toBe('audio/wav');
  });
});
