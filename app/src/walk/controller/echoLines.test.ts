import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EchoLines } from './echoLines.ts';

const mp3 = new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/mpeg' });

function setup(replies: (Blob | null | Error)[]) {
  const fetchEcho = vi.fn(async () => {
    const next = replies.shift() ?? null;
    if (next instanceof Error) throw next;
    return next;
  });
  const revoked: string[] = [];
  let n = 0;
  const echo = new EchoLines({
    fetchEcho,
    createUrl: () => `blob:echo-${(n += 1)}`,
    revokeUrl: (url) => revoked.push(url),
  });
  return { echo, fetchEcho, revoked };
}

describe('EchoLines', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks again while the server is still making the line, then hands it over once', async () => {
    const { echo, fetchEcho } = setup([null, mp3]);
    echo.request('Q1', 'a1');
    await vi.advanceTimersByTimeAsync(2500);
    expect(echo.take('Q1')).toBeNull();
    echo.request('Q1', 'a1');
    await vi.advanceTimersByTimeAsync(4500);
    expect(fetchEcho).toHaveBeenCalledTimes(2);
    expect(echo.take('Q1')).toBe('blob:echo-1');
    expect(echo.take('Q1')).toBeNull();
  });

  it('never waits: before the first try there is nothing, and taking stops the search', async () => {
    const { echo, fetchEcho } = setup([mp3]);
    echo.request('Q1', 'a1');
    await vi.advanceTimersByTimeAsync(1000);
    expect(echo.take('Q1')).toBeNull();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchEcho).not.toHaveBeenCalled();
  });

  it('gives up after three tries or on an error', async () => {
    const quiet = setup([null, null, null, mp3]);
    quiet.echo.request('Q1', 'a1');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(quiet.fetchEcho).toHaveBeenCalledTimes(3);
    expect(quiet.echo.take('Q1')).toBeNull();

    const failing = setup([new Error('offline'), mp3]);
    failing.echo.request('Q1', 'a1');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(failing.fetchEcho).toHaveBeenCalledTimes(1);
    expect(failing.echo.take('Q1')).toBeNull();
  });

  it('frees every echo URL it made when the walk closes', async () => {
    const { echo, revoked } = setup([mp3]);
    echo.request('Q1', 'a1');
    await vi.advanceTimersByTimeAsync(2500);
    echo.dispose();
    expect(revoked).toEqual(['blob:echo-1']);
    echo.request('Q2', 'a2');
    expect(echo.take('Q2')).toBeNull();
  });
});
