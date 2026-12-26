import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WakeLockManager } from '../../story/index.ts';
import { PocketWakeLock, type PocketWalkNative } from './index.ts';

function setup(over: Partial<PocketWalkNative> = {}) {
  const native = {
    start: vi.fn(async () => undefined),
    stop: vi.fn(async () => undefined),
    askForNotifications: vi.fn(async () => undefined),
    addListener: vi.fn(async () => ({ remove: async () => undefined })),
    ...over,
  };
  const request = vi.fn(async () => ({
    released: false,
    release: async () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  const lock = new PocketWakeLock(native, { navigator: { wakeLock: { request } } });
  return { native, request, lock };
}

describe('PocketWakeLock', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('runs the walk service and lets the screen sleep', async () => {
    const { native, request, lock } = setup();
    await expect(lock.acquire()).resolves.toBe(true);
    expect(native.start).toHaveBeenCalledTimes(1);
    expect(request).not.toHaveBeenCalled();
    expect(lock.isActive()).toBe(true);
    expect(lock.worksScreenOff()).toBe(true);
  });

  it('stops the service when the walk pauses or closes', async () => {
    const { native, lock } = setup();
    await lock.acquire();
    await lock.release();
    expect(native.stop).toHaveBeenCalledTimes(1);
    expect(lock.isActive()).toBe(false);
    expect(lock.worksScreenOff()).toBe(false);
    await lock.dispose();
    expect(native.stop).toHaveBeenCalledTimes(1);
  });

  it('keeps the screen on instead when the service cannot start', async () => {
    const { request, lock } = setup({ start: () => Promise.reject(new Error('refused')) });
    await expect(lock.acquire()).resolves.toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
    expect(lock.isActive()).toBe(true);
    expect(lock.worksScreenOff()).toBe(false);
  });

  it('never holds the story back for a service that does not answer', async () => {
    const { request, lock } = setup({ start: () => new Promise(() => undefined) });
    const acquired = lock.acquire();
    await vi.advanceTimersByTimeAsync(2000);
    await expect(acquired).resolves.toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('stops a service that starts after the walk was left', async () => {
    let started = (): void => undefined;
    const { native, lock } = setup({ start: () => new Promise((resolve) => (started = () => resolve(undefined))) });
    const acquired = lock.acquire();
    await lock.release();
    started();
    await expect(acquired).resolves.toBe(false);
    expect(native.stop).toHaveBeenCalled();
    expect(lock.isActive()).toBe(false);
  });

  it('is not claimed by the browser lock, which needs the screen on', () => {
    expect(new WakeLockManager({ navigator: {} }).worksScreenOff()).toBe(false);
  });
});
