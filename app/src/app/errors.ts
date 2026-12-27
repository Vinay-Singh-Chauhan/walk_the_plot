import { ApiError } from '../api/client.ts';
import type { MessageKey, TranslationParams } from '../i18n/index.ts';

export interface AppMessage {
  readonly key: MessageKey;
  readonly params?: TranslationParams;
}

/** Used when a 429 has no readable Retry-After: the shortest server window. */
const RATE_LIMIT_WAIT_SECONDS = 60;

const BY_CODE: Readonly<Record<string, MessageKey>> = {
  CASE_NOT_AVAILABLE: 'errors.caseUnavailable',
  PACK_UNAVAILABLE: 'errors.packLoadFailed',
  REPORT_NOT_CONFIRMED: 'review.confirmBeforeComplaint',
  LOCATION_REQUIRED: 'review.missingLocationWarning',
};

export function toMessage(error: unknown): AppMessage {
  if (error instanceof ApiError) {
    const byCode = error.code ? BY_CODE[error.code] : undefined;
    if (byCode) return { key: byCode };
    if (error.status === 401) return { key: 'errors.unauthorized' };
    if (error.status === 404) return { key: 'errors.walkNotFound' };
    if (error.status === 409) return { key: 'errors.conflict' };
    if (error.status === 429)
      return { key: 'errors.rateLimited', params: { seconds: error.retryAfterSeconds ?? RATE_LIMIT_WAIT_SECONDS } };
    return { key: 'errors.generic' };
  }
  const name = error instanceof Error || error instanceof DOMException ? error.name : '';
  if (name === 'TimeoutError') return { key: 'errors.timeout' };
  if (error instanceof TypeError) return { key: 'errors.network' };
  return { key: 'errors.generic' };
}

/** 400 for a language that has no story pack (contracts/openapi.yaml, WalkStartRequest.language). */
export function isLanguageRefusal(error: unknown): boolean {
  return error instanceof ApiError && error.status === 400 && error.code !== 'CASE_NOT_AVAILABLE';
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export function isConflict(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409;
}
