/**
 * The lane, seen through a pinhole camera.
 * Across and up are measured in units, with the eye at 0; z is the distance ahead of the walker.
 * A point lands on the screen at (across, down) * scale / z from the vanishing point.
 */

/** From the eye down to the road. */
export const EYE_HEIGHT = 330;
export const WALL_X = 212;
export const KERB_X = 158;
export const LAMP_X = 150;
export const HOUSE_LENGTH = 0.62;
export const LAMP_SPACING = 0.95;
/** Nearer than this a wall is outside every screen. */
export const NEAR_Z = 0.2;
export const FAR_Z = 9.4;
const FIRST_LAMP_Z = 1.42;
const CART_Z = 2.55;
/** The handcart comes round again after this much lane. */
const CART_EVERY = 11;
/** Eye height is about 1.6 m, and a unit of z is about 5.8 m. Slightly longer than a real step. */
const Z_PER_STEP = 0.19;

export interface Viewport {
  readonly width: number;
  readonly height: number;
  /** Screen px of one unit at z = 1. */
  readonly scale: number;
  readonly horizonY: number;
}

export function viewportFor(width: number, height: number): Viewport {
  const tall = height / 844;
  return {
    width,
    height,
    scale: Math.min(Math.max(width / 390, tall), tall * 1.6),
    horizonY: Math.round(height * (width > height ? 0.41 : 0.355)),
  };
}

/** How far to raise the picture so a tall dock never hides the road. */
export function cameraLift(view: Viewport, dockHeight: number): number {
  const visible = view.height - dockHeight;
  if (dockHeight <= 0 || visible <= 0) return 0;
  return Math.round(Math.max(0, view.horizonY - Math.max(visible * 0.62, view.height * 0.17)));
}

/** z per second. */
export const speedFor = (cadenceSpm: number): number => (cadenceSpm / 60) * Z_PER_STEP;

export const roadY = (z: number, view: Viewport): number => view.horizonY + (EYE_HEIGHT * view.scale) / z;

/** The same number for the same house or lamp every time, between 0 and 1. */
export function fixedRandom(index: number, salt: number): number {
  let h = Math.imul(index + 1013, 374761393) ^ Math.imul(salt + 77, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export interface House {
  readonly index: number;
  readonly near: number;
  readonly far: number;
}

/** The houses in view on each side, the farthest first. */
export function housesAt(travelled: number): House[] {
  const first = Math.floor((travelled + NEAR_Z) / HOUSE_LENGTH);
  const last = Math.floor((travelled + FAR_Z) / HOUSE_LENGTH);
  const houses: House[] = [];
  for (let index = last; index >= first; index -= 1) {
    const start = index * HOUSE_LENGTH - travelled;
    houses.push({ index, near: Math.max(NEAR_Z, start), far: start + HOUSE_LENGTH });
  }
  return houses;
}

export type LampState = 'glow' | 'off' | 'dark';

export interface Lamp {
  readonly index: number;
  readonly side: -1 | 1;
  readonly z: number;
  readonly state: LampState;
}

/** The lamps in view, the farthest first. They stand by turns on the right and on the left. */
export function lampsAt(travelled: number, litLamps: number, darkLamp: boolean): Lamp[] {
  const first = Math.max(0, Math.ceil((travelled + NEAR_Z * 2 - FIRST_LAMP_Z) / LAMP_SPACING));
  const lamps: Lamp[] = [];
  for (let index = first; ; index += 1) {
    const z = FIRST_LAMP_Z + index * LAMP_SPACING - travelled;
    if (z > FAR_Z) break;
    const state = darkLamp && index % 4 === 0 ? 'dark' : index - first >= litLamps ? 'off' : 'glow';
    lamps.unshift({ index, side: index % 2 === 0 ? 1 : -1, z, state });
  }
  return lamps;
}

/** Where the handcart stands now, or null when it is out of view. */
export function cartAt(travelled: number): number | null {
  const z = CART_Z - (travelled % CART_EVERY);
  const ahead = z < NEAR_Z * 2 ? z + CART_EVERY : z;
  return ahead > FAR_Z ? null : ahead;
}

/** The pothole opens on the piece of road that is still in view above the dock. */
export function potholeZ(view: Viewport, dockHeight: number): number {
  const visibleBottom = view.height - dockHeight + cameraLift(view, dockHeight);
  const wanted = Math.max(view.horizonY + 40, visibleBottom - view.height * 0.12);
  return Math.min(3.4, Math.max(1.5, (EYE_HEIGHT * view.scale) / (wanted - view.horizonY)));
}
