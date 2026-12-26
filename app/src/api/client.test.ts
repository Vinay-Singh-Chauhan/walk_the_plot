import { describe, expect, it } from 'vitest';
import { ApiError, createApiClient } from './client.ts';

async function failWith(headers: HeadersInit): Promise<ApiError> {
  const client = createApiClient({ baseUrl: '', fetchImpl: async () => new Response(null, { status: 429, headers }) });
  return client.startWalk().then(
    () => Promise.reject(new Error('expected a failure')),
    (error: unknown) => error as ApiError,
  );
}

describe('ApiError.retryAfterSeconds', () => {
  it('reads Retry-After in seconds', async () => {
    expect((await failWith({ 'Retry-After': '1800' })).retryAfterSeconds).toBe(1800);
  });

  it('is null when the header is missing or is a date', async () => {
    expect((await failWith({})).retryAfterSeconds).toBeNull();
    expect((await failWith({ 'Retry-After': 'Sat, 26 Dec 2026 12:00:00 GMT' })).retryAfterSeconds).toBeNull();
  });
});
