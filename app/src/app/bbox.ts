import type { BBox } from '../api/client.ts';

const clamp = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));

/** All of India, so the map can open at the newest report wherever that is. */
export const INITIAL_BBOX: BBox = [68, 6, 98, 38];

/** Parses the map's bbox text. A zoomed-out map reports longitudes past ±180, which the server refuses. */
export function parseBbox(text: string): BBox | null {
  const parts = text.split(',').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  const [west, south, east, north] = parts;
  const box: BBox = [clamp(west, 180), clamp(south, 90), clamp(east, 180), clamp(north, 90)];
  return box[0] <= box[2] && box[1] <= box[3] ? box : null;
}
