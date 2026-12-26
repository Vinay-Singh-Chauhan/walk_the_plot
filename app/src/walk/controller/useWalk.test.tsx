import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DENIED, GRANTED, SESSION, createHarness, settle, type Harness } from './testHarness.ts';
import type { UseWalkOptions } from './types.ts';
import { useWalkWithPorts } from './useWalk.ts';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it('runs one walk under StrictMode and releases both mounts', async () => {
  const mounts: Harness[] = [];
  const onEnded = vi.fn();
  const { result, unmount } = renderHook(
    () =>
      useWalkWithPorts({ session: SESSION, access: DENIED, onEnded }, () => {
        const harness = createHarness();
        mounts.push(harness);
        return harness.ports;
      }),
    { wrapper: StrictMode },
  );
  await act(() => settle());
  expect(mounts).toHaveLength(2);
  expect(mounts[0].disposeAudio).toHaveBeenCalledTimes(1);
  expect(result.current.view.phase).toBe('ready');

  await act(async () => {
    result.current.actions.start();
    await settle();
  });
  expect(result.current.view).toMatchObject({ phase: 'active', status: 'PLAYING' });
  expect(mounts[0].audio.playCalls).toHaveLength(0);
  expect(mounts[1].audio.playCalls).toHaveLength(1);

  await act(async () => {
    result.current.actions.end();
    await settle();
  });
  expect(onEnded).toHaveBeenCalledTimes(1);
  expect(mounts[0].calls.finish).not.toHaveBeenCalled();
  expect(mounts[1].calls.finish).toHaveBeenCalledTimes(1);

  unmount();
  expect(mounts[1].disposeAudio).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it('uses the permissions and callback of the latest render, and a new walk for a new session', async () => {
  const mounts: Harness[] = [];
  const latest = vi.fn();
  const createPorts = () => {
    const harness = createHarness();
    mounts.push(harness);
    return harness.ports;
  };
  const initialProps: UseWalkOptions = { session: SESSION, access: DENIED, onEnded: vi.fn() };
  const { result, rerender } = renderHook((props: UseWalkOptions) => useWalkWithPorts(props, createPorts), {
    initialProps,
  });
  await act(() => settle());
  expect(result.current.view.manualSwitch).toBe(true);
  rerender({ session: SESSION, access: GRANTED, onEnded: latest });
  expect(result.current.view.manualSwitch).toBe(false);
  await act(async () => {
    result.current.actions.end();
    await settle();
  });
  expect(latest).toHaveBeenCalledTimes(1);
  expect(mounts).toHaveLength(1);

  rerender({ session: { ...SESSION, walkId: 'walk-2' }, access: GRANTED, onEnded: latest });
  await act(() => settle());
  expect(mounts).toHaveLength(2);
  expect(mounts[0].disposeAudio).toHaveBeenCalledTimes(1);
  expect(result.current.view.phase).toBe('ready');
});
