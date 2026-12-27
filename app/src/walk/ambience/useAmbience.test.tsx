import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { WalkActions, WalkView } from '../controller/types.ts';
import type { AmbienceVoices } from './engine.ts';
import { useAmbience } from './useAmbience.ts';

function voices() {
  return {
    now: () => 0,
    resume: vi.fn<() => void>(),
    setBed: vi.fn<(level: number) => void>(),
    step: vi.fn<(at: number, pan: number) => void>(),
    event: vi.fn<AmbienceVoices['event']>(),
    odd: vi.fn<(at: number) => void>(),
    close: vi.fn<() => void>(),
  } satisfies AmbienceVoices;
}

const actions = {
  start: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
  end: vi.fn(),
  setWalking: vi.fn(),
  submitTap: vi.fn(),
  finishSpeaking: vi.fn(),
  useTapInstead: vi.fn(),
  continueAfterClue: vi.fn(),
  accuse: vi.fn(),
  retry: vi.fn(),
} satisfies WalkActions;

const view = { phase: 'active', status: 'PLAYING', walking: true, cadenceSpm: 110 } as unknown as WalkView;

describe('useAmbience', () => {
  it('starts the street sound on the walker’s own tap and follows the walk', () => {
    const v = voices();
    const { result, unmount } = renderHook(() => useAmbience(view, actions, () => v));
    result.current.start();
    expect(v.resume).toHaveBeenCalledTimes(1);
    expect(actions.start).toHaveBeenCalledTimes(1);
    expect(v.setBed).toHaveBeenCalledWith(0.45);
    unmount();
    expect(v.close).toHaveBeenCalled();
  });

  it('leaves the walk untouched when Web Audio is missing', () => {
    const { result } = renderHook(() => useAmbience(view, actions, () => null));
    expect(result.current).toBe(actions);
  });
});
