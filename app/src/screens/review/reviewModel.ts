import type { components } from '../../api/schema.d.ts';

export type ProblemType = components['schemas']['ProblemType'];
export type Report = components['schemas']['Report'];
export type ReportPatch = components['schemas']['ReportPatch'];
export type ReportStatus = components['schemas']['ReportStatus'];

export const PROBLEM_TYPES: readonly ProblemType[] = ['POTHOLE', 'GARBAGE', 'STREETLIGHT'] as const;
export const NOTE_MAX_LENGTH = 300;
export const ACCURACY_WARNING_THRESHOLD_M = 50;

export const DEFAULT_MAP_CENTER = {
  lat: 28.6139,
  lng: 77.209,
} as const;

export function hasValidCoordinates(lat: number | null | undefined, lng: number | null | undefined): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function isLowAccuracy(accuracyM: number | null | undefined): boolean {
  return typeof accuracyM === 'number' && Number.isFinite(accuracyM) && accuracyM > ACCURACY_WARNING_THRESHOLD_M;
}

export function parseCoordinateInput(raw: string, min: number, max: number): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < min || value > max) {
    return null;
  }
  return value;
}

export function formatCoordinate(value: number): string {
  return value.toFixed(5);
}

export function formatIsoDate(iso: string, bcp47: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  try {
    return new Intl.DateTimeFormat(bcp47, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return iso.slice(0, 10);
  }
}

export function isConflictError(err: unknown): boolean {
  if (!err || typeof err !== 'object') {
    return false;
  }
  const record = err as Record<string, unknown>;
  return record.status === 409 || record.code === 'CONFLICT';
}
