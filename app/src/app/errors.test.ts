import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client.ts';
import { isConflict, isLanguageRefusal, isUnauthorized, toMessage } from './errors.ts';

const apiError = (status: number, code?: string) =>
  new ApiError(
    status,
    code ? { type: 'https://x.test/e', title: 'secret detail', status, code, requestId: 'r' } : null,
  );

describe('toMessage', () => {
  it.each([
    [apiError(401, 'WALK_TOKEN_INVALID'), 'errors.unauthorized'],
    [apiError(404), 'errors.walkNotFound'],
    [apiError(409, 'STALE_VERSION'), 'errors.conflict'],
    [apiError(409, 'REPORT_NOT_CONFIRMED'), 'review.confirmBeforeComplaint'],
    [apiError(409, 'LOCATION_REQUIRED'), 'review.missingLocationWarning'],
    [apiError(429), 'errors.rateLimited'],
    [apiError(503, 'PACK_UNAVAILABLE'), 'errors.packLoadFailed'],
    [apiError(500, 'INTERNAL_ERROR'), 'errors.generic'],
    [new TypeError('Failed to fetch'), 'errors.network'],
    [new DOMException('Timed out', 'TimeoutError'), 'errors.timeout'],
    ['odd', 'errors.generic'],
  ])('maps %s to %s', (error, key) => {
    expect(toMessage(error).key).toBe(key);
  });

  it('fills in the wait of a rate limit', () => {
    expect(toMessage(apiError(429)).params).toEqual({ seconds: 60 });
    expect(toMessage(new ApiError(429, null, 1800)).params).toEqual({ seconds: 1800 });
  });

  it('recognises refusals, lost tokens and conflicts', () => {
    expect(isLanguageRefusal(apiError(400, 'LANGUAGE_NOT_AVAILABLE'))).toBe(true);
    expect(isLanguageRefusal(apiError(500))).toBe(false);
    expect(isUnauthorized(apiError(401))).toBe(true);
    expect(isConflict(apiError(409))).toBe(true);
    expect(isConflict(new Error('409'))).toBe(false);
  });
});
