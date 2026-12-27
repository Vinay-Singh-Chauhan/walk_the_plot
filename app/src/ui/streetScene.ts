import type { ArtAssetKey } from './artUris.ts';

/**
 * The street, laid out in metres around a pinhole camera.
 * x is the distance from the middle of the lane, z the distance ahead of the walker.
 */

export type StreetSide = -1 | 0 | 1;
export type StreetItemKind =
  'building' | 'lamp' | 'palm' | 'neem' | 'elder' | 'family' | 'vendor' | 'walker' | 'children' | 'toran';

export type CapTone = 'peach' | 'lavender' | 'haze';

export interface StreetItem {
  readonly id: string;
  readonly kind: StreetItemKind;
  readonly side: StreetSide;
  /** Distance ahead at the start. For buildings this is the far end of the wall. */
  readonly z: number;
  /** Distance from the middle of the lane, always positive. */
  readonly x: number;
  readonly widthM: number;
  readonly heightM: number;
  /** Height of the item's foot above the ground. */
  readonly liftM: number;
  /** Where the foot sits inside the art, 0 (top) to 1 (bottom). */
  readonly foot: number;
  /** Raster detail: how many times the base resolution the element is drawn at. */
  readonly detail: number;
  readonly art: ArtAssetKey;
  readonly flip?: boolean;
  readonly slotIdx?: number;
  readonly cap?: CapTone;
}

export const CAMERA_HEIGHT_M = 2;
export const WALL_X_M = 3.6;
export const WALL_LENGTH_M = 6;
export const CAP_WIDTH_M = 4;
/** The scene repeats after this many metres. */
export const LOOP_M = 32;
/** An item this close has left the picture and goes back to the far end. */
export const RECYCLE_Z_M = 0.8;
export const GROUND_WIDTH_M = 7.2;
export const GROUND_TILE_M = 2.4;
export const GROUND_LENGTH_M = 26.4;
export const GROUND_FAR_M = 28.8;

const FADE_START_M = LOOP_M + RECYCLE_Z_M;
const FADE_LENGTH_M = 8;
/** Slightly longer than a real step, so the street visibly answers each footfall. */
const METRES_PER_STEP = 1.1;

type Shape = Pick<StreetItem, 'widthM' | 'heightM' | 'liftM' | 'foot' | 'detail'>;

const SHAPES: Record<Exclude<StreetItemKind, 'building'>, Shape> = {
  lamp: { widthM: 1.9, heightM: 3.8, liftM: 0, foot: 0.95, detail: 1.3 },
  palm: { widthM: 3.7, heightM: 5.75, liftM: 0, foot: 0.95, detail: 1 },
  neem: { widthM: 4.4, heightM: 5.5, liftM: 0, foot: 0.95, detail: 1 },
  elder: { widthM: 1.2, heightM: 2, liftM: 0, foot: 0.94, detail: 1.6 },
  family: { widthM: 1.55, heightM: 2.07, liftM: 0, foot: 0.94, detail: 1.6 },
  vendor: { widthM: 2.4, heightM: 2.1, liftM: 0, foot: 0.94, detail: 1.6 },
  walker: { widthM: 1.12, heightM: 2.04, liftM: 0, foot: 0.945, detail: 1.6 },
  children: { widthM: 1.6, heightM: 1.68, liftM: 0, foot: 0.94, detail: 1.6 },
  toran: { widthM: 7.2, heightM: 1.44, liftM: 3.5, foot: 1, detail: 1 },
};

const BUILDINGS = {
  chai: { heightM: 6.4, art: 'facadeChai', cap: 'peach' },
  haveli: { heightM: 7.6, art: 'facadeHaveli', cap: 'lavender' },
  home: { heightM: 5.6, art: 'facadeHome', cap: 'haze' },
} as const;

function building(id: string, style: keyof typeof BUILDINGS, side: -1 | 1, z: number): StreetItem {
  const b = BUILDINGS[style];
  return {
    id,
    kind: 'building',
    side,
    z,
    x: WALL_X_M,
    widthM: WALL_LENGTH_M,
    heightM: b.heightM,
    liftM: 0,
    foot: 1,
    detail: 1,
    art: b.art,
    cap: b.cap,
  };
}

function thing(
  id: string,
  kind: Exclude<StreetItemKind, 'building'>,
  side: StreetSide,
  z: number,
  x: number,
  art: ArtAssetKey,
  extra: Partial<Pick<StreetItem, 'flip' | 'slotIdx'>> = {},
): StreetItem {
  return { id, kind, side, z, x, art, ...SHAPES[kind], ...extra };
}

export const STREET_ITEMS: readonly StreetItem[] = [
  building('wall-l-0', 'chai', -1, 9.6),
  building('wall-l-1', 'haveli', -1, 16),
  building('wall-l-2', 'home', -1, 25),
  building('wall-l-3', 'chai', -1, 31.4),
  building('wall-r-0', 'haveli', 1, 7.4),
  building('wall-r-1', 'home', 1, 16.2),
  building('wall-r-2', 'chai', 1, 22.6),
  building('wall-r-3', 'haveli', 1, 31),

  thing('lamp-r-0', 'lamp', 1, 6.4, 1.95, 'propLampGlow', { slotIdx: 0 }),
  thing('lamp-l-0', 'lamp', -1, 10.6, 1.95, 'propLampGlow', { slotIdx: 1 }),
  thing('lamp-r-1', 'lamp', 1, 16.8, 1.95, 'propLampGlow', { slotIdx: 2 }),
  thing('lamp-l-1', 'lamp', -1, 21.4, 1.95, 'propLampGlow', { slotIdx: 3 }),
  thing('lamp-r-2', 'lamp', 1, 27.4, 1.95, 'propLampGlow', { slotIdx: 4 }),
  thing('lamp-l-2', 'lamp', -1, 32.2, 1.95, 'propLampGlow', { slotIdx: 5 }),

  thing('neem-r-0', 'neem', 1, 8.8, 4.1, 'propNeem'),
  thing('neem-l-0', 'neem', -1, 17.6, 4.1, 'propNeem', { flip: true }),
  thing('palm-r-0', 'palm', 1, 23.8, 3.7, 'propPalm'),
  thing('palm-l-0', 'palm', -1, 32.4, 3.6, 'propPalm', { flip: true }),

  thing('walker-l-0', 'walker', -1, 12.2, 2.9, 'personWalker'),
  thing('vendor-l-0', 'vendor', -1, 7.6, 2.85, 'personVendor'),
  thing('children-r-0', 'children', 1, 9, 2.5, 'personChildren', { flip: true }),
  thing('elder-l-0', 'elder', -1, 14.8, 2.6, 'personElder'),
  thing('family-r-0', 'family', 1, 12.4, 2.7, 'personFamily', { flip: true }),
  thing('children-l-0', 'children', -1, 19, 2.5, 'personChildren'),
  thing('vendor-r-0', 'vendor', 1, 20.4, 2.85, 'personVendor', { flip: true }),
  thing('elder-r-0', 'elder', 1, 25.4, 2.4, 'personElder', { flip: true }),
  thing('family-l-0', 'family', -1, 28, 2.6, 'personFamily'),
  thing('walker-r-0', 'walker', 1, 30, 2.5, 'personWalker', { flip: true }),

  thing('toran-0', 'toran', 0, 11.6, 0, 'propToran'),
  thing('toran-1', 'toran', 0, 26, 0, 'propToran'),
];

export interface Viewport {
  readonly width: number;
  readonly height: number;
  /** Focal length in px: one metre at distance z is focal / z px on screen. */
  readonly focal: number;
  /** Raster size of one metre in px, before an item's own detail factor. */
  readonly unit: number;
  readonly horizonY: number;
}

export function viewportFor(width: number, height: number): Viewport {
  const focal = Math.min(width * 0.86, height * 0.8);
  return {
    width,
    height,
    focal,
    unit: Math.round(Math.min(104, Math.max(44, focal / 6.6))),
    horizonY: Math.round(height * (width > height ? 0.41 : 0.35)),
  };
}

/** The arch is drawn 800 × 540. Its frame overflows the stage by 8% across and 5% at the top. */
export const ARCH_ART_WIDTH = 800;
export const ARCH_ART_HEIGHT = 540;
/** How much taller than drawn the scallops may get. Much more and the opening looks pinched on a phone. */
const ARCH_MAX_STRETCH = 1.8;

/**
 * The height to draw the arch at for this stage, in the art's own units. On a tall phone the
 * pillars grow longer instead, so the scalloped top keeps its width-to-height and the opening stays wide.
 */
export function archHeightFor(view: Viewport): number {
  if (view.width <= 0 || view.height <= 0) return ARCH_ART_HEIGHT;
  const boxRatio = (view.height * 1.05) / (view.width * 1.08);
  const wanted = (ARCH_ART_WIDTH * boxRatio) / ARCH_MAX_STRETCH;
  // Steps of 40 keep the number of painted variants small.
  return Math.max(ARCH_ART_HEIGHT, Math.round(wanted / 40) * 40);
}

/** How far to raise the picture so a tall dock never hides the road and the street life. */
export function cameraLift(view: Viewport, dockHeight: number): number {
  const visible = view.height - dockHeight;
  if (dockHeight <= 0 || visible <= 0) return 0;
  return Math.round(Math.max(0, view.horizonY - Math.max(visible * 0.55, view.height * 0.17)));
}

export function speedFor(cadenceSpm: number): number {
  return (cadenceSpm / 60) * METRES_PER_STEP;
}

export interface Placement {
  readonly visible: boolean;
  readonly opacity: number;
  readonly transform: string;
}

const HIDDEN: Placement = { visible: false, opacity: 0, transform: '' };

function haze(z: number): number {
  return Math.min(1, Math.max(0, (FADE_START_M - z) / FADE_LENGTH_M));
}

/** Upright art that faces the walker. The element's own origin sits on the vanishing point. */
export function placeUpright(item: StreetItem, z: number, view: Viewport): Placement {
  const scale = view.focal / z;
  const x = item.side * item.x * scale;
  if (Math.abs(x) - (item.widthM / 2) * scale > view.width / 2) return HIDDEN;
  const y = (CAMERA_HEIGHT_M - item.liftM) * scale;
  const elementScale = scale / (view.unit * item.detail);
  return {
    visible: true,
    opacity: haze(z),
    transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${elementScale.toFixed(4)}) translate(-50%, ${(-item.foot * 100).toFixed(1)}%)`,
  };
}

/** A wall that runs along the street, from its far end at z back towards the walker. */
export function placeWall(item: StreetItem, z: number, view: Viewport): Placement {
  if ((item.x * view.focal) / z > view.width / 2) return HIDDEN;
  const { unit, focal } = view;
  const startZ = item.side < 0 ? z - item.widthM : z;
  const depth = focal - startZ * unit;
  const x = item.side * item.x * unit;
  const y = (CAMERA_HEIGHT_M - item.heightM) * unit;
  return {
    visible: true,
    opacity: haze(z),
    transform: `perspective(${focal.toFixed(1)}px) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${depth.toFixed(2)}px) rotateY(${item.side < 0 ? 90 : -90}deg)`,
  };
}

/** The end of a building that faces the walker, from the street wall outwards. */
export function placeCap(item: StreetItem, z: number, view: Viewport): Placement {
  const nearZ = z - item.widthM;
  if (nearZ < 0.5) return HIDDEN;
  const scale = view.focal / nearZ;
  const edge = item.x * scale;
  if (edge > view.width / 2) return HIDDEN;
  const x = item.side < 0 ? -edge - CAP_WIDTH_M * scale : edge;
  const y = (CAMERA_HEIGHT_M - item.heightM) * scale;
  return {
    visible: true,
    opacity: haze(z),
    transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${(scale / view.unit).toFixed(4)})`,
  };
}

/** The paved lane: one flat sheet that slides by one tile and starts again. */
export function groundTransform(travelled: number, view: Viewport): string {
  const { unit, focal } = view;
  const farZ = GROUND_FAR_M - (travelled % GROUND_TILE_M);
  return `perspective(${focal.toFixed(1)}px) translate3d(${((-GROUND_WIDTH_M / 2) * unit).toFixed(1)}px, ${(CAMERA_HEIGHT_M * unit).toFixed(1)}px, ${(focal - farZ * unit).toFixed(2)}px) rotateX(90deg)`;
}

/** A flat mark on the road (a pothole, a wheel track): its near edge `nearM` ahead, centred `centerXM` from the middle. */
export interface RoadMark {
  readonly nearM: number;
  readonly lengthM: number;
  readonly centerXM: number;
  readonly widthM: number;
}

/** Like the ground, but fixed in place: a mark stays where the walker's answer put it. */
export function roadMarkTransform(mark: RoadMark, view: Viewport): string {
  const { unit, focal } = view;
  const farZ = mark.nearM + mark.lengthM;
  return `perspective(${focal.toFixed(1)}px) translate3d(${((mark.centerXM - mark.widthM / 2) * unit).toFixed(1)}px, ${(CAMERA_HEIGHT_M * unit).toFixed(1)}px, ${(focal - farZ * unit).toFixed(2)}px) rotateX(90deg)`;
}

/** The pothole the walker named, a few steps ahead and right of the middle, and the thela's track through it. */
export const POTHOLE_MARK: RoadMark = { nearM: 4.2, lengthM: 2.2, centerXM: 0.55, widthM: 1.7 };
export const WHEEL_TRACK_MARK: RoadMark = { nearM: 2.6, lengthM: 15, centerXM: 0.55, widthM: 1.3 };

/**
 * On a wide screen, or a short phone, the notebook card covers more of the near road, so the marks
 * move farther ahead to stay in view above it.
 */
export function roadMarkFor(mark: RoadMark, view: Viewport): RoadMark {
  if (view.width > view.height) return { ...mark, nearM: mark.nearM * 1.6 };
  // A short phone (16:9 or squatter) has less road above the card, so the mark moves a little ahead.
  if (view.height / view.width < 1.95) return { ...mark, nearM: mark.nearM * 1.3 };
  return mark;
}
