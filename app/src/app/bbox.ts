import type { BBox } from '../api/client.ts';
import { DEFAULT_PUBLIC_MAP_CENTER } from '../screens/map/publicReports.ts';

const clamp = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));

/** Roughly what the map shows when it opens. */
export const INITIAL_BBOX: BBox = [
  DEFAULT_PUBLIC_MAP_CENTER.lng - 0.1,
  DEFAULT_PUBLIC_MAP_CENTER.lat - 0.08,
  DEFAULT_PUBLIC_MAP_CENTER.lng + 0.1,
  DEFAULT_PUBLIC_MAP_CENTER.lat + 0.08,
];

/** Parses the map's bbox text. A zoomed-out map reports longitudes past ±180, which the server refuses. */
export function parseBbox(text: string): BBox | null {
  const parts = text.split(',').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  const [west, south, east, north] = parts;
  const box: BBox = [clamp(west, 180), clamp(south, 90), clamp(east, 180), clamp(north, 90)];
  return box[0] <= box[2] && box[1] <= box[3] ? box : null;
}
