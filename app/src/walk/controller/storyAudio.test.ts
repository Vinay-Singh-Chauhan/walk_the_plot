import { describe, expect, it, vi } from 'vitest';
import type { AudioPlayer, AudioPlayOptions, ChimePlayer } from '../../platform/audio/index.ts';
import type { ResolvedContentPack } from '../../story/index.ts';
import { StoryAudio } from './storyAudio.ts';

const clip = (url: string) => ({ url, file: url, caption: url, durationMs: 1000 });

const pack = {
  packId: 'p',
  version: 1,
  language: 'hi-IN',
  mode: 'STREET_STORY',
  evaluator: 'PRISM',
  firstBeat: 'Q1',
  baseUrl: '/',
  beats: [{ id: 'Q1', type: 'QUESTION', audio: clip('q1.mp3'), clues: { POTHOLE: [clip('clue.mp3')] }, next: 'END' }],
  beatsById: {},
} as unknown as ResolvedContentPack;

function setup(echo: string | null) {
  const played: string[] = [];
  const endings: (() => void)[] = [];
  const player = {
    play: vi.fn(async (url: string, options?: AudioPlayOptions) => {
      played.push(url);
      endings.push(() => options?.onEnded?.());
    }),
    stop: vi.fn(),
  } as unknown as AudioPlayer;
  const releaseEcho = vi.fn();
  const audio = new StoryAudio({
    player,
    chime: {} as ChimePlayer,
    pack,
    isOnline: () => true,
    onBlocked: vi.fn(),
    takeEcho: () => echo,
    releaseEcho,
  });
  const endLast = () => endings.at(-1)?.();
  return { audio, played, endLast, releaseEcho };
}

describe('StoryAudio echo line', () => {
  it('plays Tara’s echo of the walker’s words right after the clue, then moves on', () => {
    const { audio, played, endLast, releaseEcho } = setup('blob:echo');
    const onEnded = vi.fn();
    audio.play('clue.mp3', { onEnded });
    endLast();
    expect(played).toEqual(['clue.mp3', 'blob:echo']);
    expect(onEnded).not.toHaveBeenCalled();
    endLast();
    expect(onEnded).toHaveBeenCalledTimes(1);
    expect(releaseEcho).toHaveBeenCalledWith('blob:echo');
  });

  it('goes straight on when no echo has arrived, and never echoes a story line', () => {
    const none = setup(null);
    const onClue = vi.fn();
    none.audio.play('clue.mp3', { onEnded: onClue });
    none.endLast();
    expect(none.played).toEqual(['clue.mp3']);
    expect(onClue).toHaveBeenCalledTimes(1);

    const story = setup('blob:echo');
    const onStory = vi.fn();
    story.audio.play('q1.mp3', { onEnded: onStory });
    story.endLast();
    expect(story.played).toEqual(['q1.mp3']);
    expect(onStory).toHaveBeenCalledTimes(1);
  });
});
