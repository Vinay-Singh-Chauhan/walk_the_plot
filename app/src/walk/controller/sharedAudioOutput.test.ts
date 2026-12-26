import { expect, it, vi } from 'vitest';
import { WebAudioPlayer, type AudioElementLike } from '../../platform/audio/index.ts';
import { SharedAudioOutput } from './sharedAudioOutput.ts';

class FakeElement extends EventTarget {
  src = '';
  preload = '';
  volume = 1;
  currentTime = 0;
  readyState = 4;
  paused = true;
  duration = 5;
  readonly played: string[] = [];
  load(): void {}
  pause(): void {
    this.paused = true;
  }
  async play(): Promise<void> {
    this.paused = false;
    this.played.push(this.src);
  }
}

function setup(download: (url: string) => Promise<Blob> = async () => new Blob(['clip'])) {
  const element = new FakeElement();
  let count = 0;
  const revokeObjectUrl = vi.fn();
  const createElement = vi.fn(() => element as unknown as AudioElementLike);
  const output = new SharedAudioOutput({
    createElement,
    download,
    createObjectUrl: () => `blob:${(count += 1)}`,
    revokeObjectUrl,
  });
  return {
    element,
    output,
    createElement,
    revokeObjectUrl,
    player: new WebAudioPlayer({ createAudioElement: output.createClip }),
  };
}

it('plays every clip on the element the tap unlocked, from memory when downloaded', async () => {
  const { element, output, createElement, player, revokeObjectUrl } = setup();
  output.unlock();
  expect(element.played[0]).toMatch(/^data:audio\/wav/);
  await player.preload('/a.mp3');

  const ended = vi.fn();
  await player.play('/a.mp3', { onEnded: ended });
  element.dispatchEvent(new Event('ended'));
  await player.play('/b.mp3', { resumeFrom: 3 });
  expect(element.played.slice(1)).toEqual(['blob:1', '/b.mp3']);
  expect(element.currentTime).toBe(3);
  expect(player.getCurrentTime()).toBe(3);
  expect(ended).toHaveBeenCalledTimes(1);
  expect(createElement).toHaveBeenCalledTimes(1);

  output.dispose();
  expect(revokeObjectUrl).toHaveBeenCalledWith('blob:1');
});

it('reports a failed download and reloads the source after a playback error', async () => {
  const { element, player } = setup(async () => {
    throw new Error('offline');
  });
  await expect(player.preload('/a.mp3')).rejects.toThrow('Failed to preload');

  const onError = vi.fn();
  await player.play('/a.mp3', { onError });
  element.dispatchEvent(new Event('error'));
  expect(onError).toHaveBeenCalledTimes(1);
  element.src = 'broken';
  await player.play('/a.mp3');
  expect(element.src).toBe('/a.mp3');
});
