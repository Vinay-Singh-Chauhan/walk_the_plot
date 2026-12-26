import type { components } from '../../api/schema.d.ts';

export type ProblemType = components['schemas']['ProblemType'];
export type PublicReport = components['schemas']['PublicReport'];

/** Loose runtime shape so callers passing mixed report rows are still filtered safely. */
export type PublicReportCandidate = Omit<PublicReport, 'status'> & {
  readonly isDemo?: boolean;
  readonly status?: string;
};

export const PUBLIC_PROBLEM_TYPES: readonly ProblemType[] = ['POTHOLE', 'GARBAGE', 'STREETLIGHT'] as const;

export const DEFAULT_PUBLIC_MAP_CENTER = {
  lat: 28.6139,
  lng: 77.209,
} as const;

/**
 * Defensively keeps only confirmed/fixed non-demo reports with finite coordinates.
 * Guarantees demo walks, drafts, and deleted items never appear on the public map.
 */
export function filterPublicReports(reports: readonly PublicReportCandidate[]): PublicReport[] {
  const safe: PublicReport[] = [];
  for (const item of reports) {
    if (item.isDemo === true) {
      continue;
    }
    if (item.status !== 'CONFIRMED' && item.status !== 'FIXED') {
      continue;
    }
    if (
      typeof item.lat !== 'number' ||
      typeof item.lng !== 'number' ||
      !Number.isFinite(item.lat) ||
      !Number.isFinite(item.lng)
    ) {
      continue;
    }
    safe.push({
      id: item.id,
      type: item.type,
      lat: item.lat,
      lng: item.lng,
      status: item.status,
      reportedDate: item.reportedDate,
      label: item.label,
    });
  }
  return safe;
}

export function formatPublicReportDate(isoDate: string, bcp47: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  try {
    return new Intl.DateTimeFormat(bcp47, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return isoDate.slice(0, 10);
  }
}

export function buildBboxString(bounds: {
  getWest(): number;
  getSouth(): number;
  getEast(): number;
  getNorth(): number;
}): string {
  return [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]
    .map((value) => value.toFixed(5))
    .join(',');
}
