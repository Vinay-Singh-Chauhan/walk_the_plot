import { describe, expect, it, vi } from 'vitest';
import { WakeLockManager, type WakeLockDocumentLike, type WakeLockSentinelLike } from './wakeLock.ts';

function createFakeSentinel(): WakeLockSentinelLike & { fireRelease: () => void } {
  let released = false;
  const listeners = new Set<() => void>();
  return {
    get released() {
      return released;
    },
    async release() {
      released = true;
      for (const listener of listeners) {
        listener();
      }
    },
    addEventListener(type: 'release', listener: () => void) {
      if (type === 'release') {
        listeners.add(listener);
      }
    },
    removeEventListener(type: 'release', listener: () => void) {
      if (type === 'release') {
        listeners.delete(listener);
      }
    },
    fireRelease() {
      released = true;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

function createFakeDocument(initialState: DocumentVisibilityState = 'visible'): WakeLockDocumentLike & {
  setVisibility: (state: DocumentVisibilityState) => void;
} {
  let visibilityState: DocumentVisibilityState = initialState;
  const listeners = new Set<() => void>();
  return {
    get visibilityState() {
      return visibilityState;
    },
    addEventListener(type: 'visibilitychange', listener: () => void) {
      if (type === 'visibilitychange') {
        listeners.add(listener);
      }
    },
    removeEventListener(type: 'visibilitychange', listener: () => void) {
      if (type === 'visibilitychange') {
        listeners.delete(listener);
      }
    },
    setVisibility(state: DocumentVisibilityState) {
      visibilityState = state;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

describe('WakeLockManager', () => {
  it('acquires and releases a screen wake lock', async () => {
    const sentinel = createFakeSentinel();
    const request = vi.fn(async () => sentinel);
    const doc = createFakeDocument('visible');
    const manager = new WakeLockManager({
      navigator: { wakeLock: { request } },
      document: doc,
    });

    expect(manager.isSupported()).toBe(true);
    const acquired = await manager.acquire();
    expect(acquired).toBe(true);
    expect(request).toHaveBeenCalledWith('screen');
    expect(manager.isActive()).toBe(true);

    await manager.release();
    expect(sentinel.released).toBe(true);
    expect(manager.isActive()).toBe(false);
    expect(manager.isDesired()).toBe(false);
  });

  it('re-acquires wake lock on visibilitychange when active', async () => {
    const first = createFakeSentinel();
    const second = createFakeSentinel();
    const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    const doc = createFakeDocument('visible');
    const manager = new WakeLockManager({
      navigator: { wakeLock: { request } },
      document: doc,
    });

    await manager.acquire();
    expect(request).toHaveBeenCalledTimes(1);

    doc.setVisibility('hidden');
    first.fireRelease();
    expect(manager.isActive()).toBe(false);

    doc.setVisibility('visible');
    await Promise.resolve();
    await Promise.resolve();

    expect(request).toHaveBeenCalledTimes(2);
    expect(manager.isActive()).toBe(true);
  });

  it('does not re-acquire on visibilitychange after release', async () => {
    const first = createFakeSentinel();
    const request = vi.fn(async () => first);
    const doc = createFakeDocument('visible');
    const manager = new WakeLockManager({
      navigator: { wakeLock: { request } },
      document: doc,
    });

    await manager.acquire();
    await manager.release();
    doc.setVisibility('hidden');
    doc.setVisibility('visible');
    await Promise.resolve();

    expect(request).toHaveBeenCalledTimes(1);
    expect(manager.isActive()).toBe(false);
  });

  it('no-ops safely when wakeLock API is unsupported', async () => {
    const manager = new WakeLockManager({
      navigator: {},
      document: createFakeDocument('visible'),
    });

    expect(manager.isSupported()).toBe(false);
    expect(await manager.acquire()).toBe(false);
    expect(manager.isActive()).toBe(false);
    await expect(manager.release()).resolves.toBeUndefined();
  });

  it('handles rejected wakeLock.request without throwing', async () => {
    const onError = vi.fn();
    const manager = new WakeLockManager({
      navigator: {
        wakeLock: {
          request: vi.fn(async () => {
            throw new Error('battery saver');
          }),
        },
      },
      document: createFakeDocument('visible'),
      onError,
    });

    expect(await manager.acquire()).toBe(false);
    expect(manager.isActive()).toBe(false);
    expect(onError).toHaveBeenCalledTimes(1);
  });
});
