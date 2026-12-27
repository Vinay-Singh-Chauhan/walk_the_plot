import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEnding } from './useEnding.ts';

afterEach(() => vi.useRealTimers());

describe('useEnding', () => {
  it('lights the lamps one by one, then hands over to the card', () => {
    vi.useFakeTimers();
    const shown = vi.fn();
    const { result } = renderHook(() => useEnding(true, false, shown));
    expect(result.current).toEqual({ playing: true, litLamps: 0 });
    act(() => {
      vi.advanceTimersByTime(800);
    });
    expect(result.current.litLamps).toBe(2);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current).toEqual({ playing: false, litLamps: undefined });
    expect(shown).toHaveBeenCalled();
  });

  it('shows everything at once when not wanted, as with reduced motion', () => {
    const { result } = renderHook(() => useEnding(false, true));
    expect(result.current).toEqual({ playing: false, litLamps: undefined });
  });
});
