import type { LanePalette } from './lanePalettes.ts';
import {
  EYE_HEIGHT,
  FAR_Z,
  HOUSE_LENGTH,
  KERB_X,
  LAMP_X,
  NEAR_Z,
  WALL_X,
  cartAt,
  fixedRandom,
  housesAt,
  lampsAt,
  type House,
  type Lamp,
  type Viewport,
} from './streetScene.ts';

export interface LaneState {
  readonly travelled: number;
  readonly litLamps: number;
  readonly darkLamp: boolean;
  /** Distance to the pothole, or null when there is none. */
  readonly potholeZ: number | null;
}

type Point = readonly [x: number, y: number];

const HAZE_STEPS = 32;
const mixed = new Map<string, string>();

/** Mixes two hex colours. The street asks for the same few hundred mixes again and again, so they are kept. */
export function mix(from: string, to: string, share: number): string {
  const step = Math.round(Math.min(1, Math.max(0, share)) * HAZE_STEPS);
  const key = `${from}${to}${step}`;
  const known = mixed.get(key);
  if (known) return known;
  const part = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const colour = `#${[0, 1, 2]
    .map((i) => Math.round(part(from, i) + ((part(to, i) - part(from, i)) * step) / HAZE_STEPS))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;
  mixed.set(key, colour);
  return colour;
}

const clear = (hex: string, alpha: number): string =>
  hex +
  Math.round(alpha * 255)
    .toString(16)
    .padStart(2, '0');

const hazeAt = (z: number): number => Math.min(1, Math.pow(Math.max(0, z - 1) / (FAR_Z - 1), 0.62));

const GLOW_PX = 128;
const glows = new Map<LanePalette, HTMLCanvasElement>();

/** Lamp light, painted once for each look and then stretched into place. */
function glowOf(palette: LanePalette): HTMLCanvasElement {
  const known = glows.get(palette);
  if (known) return known;
  const canvas = document.createElement('canvas');
  canvas.width = GLOW_PX;
  canvas.height = GLOW_PX;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const middle = GLOW_PX / 2;
    const light = ctx.createRadialGradient(middle, middle, 0, middle, middle, middle);
    light.addColorStop(0, clear(palette.lamp, palette.glow));
    light.addColorStop(0.3, clear(palette.lamp, palette.glow * 0.35));
    light.addColorStop(1, clear(palette.lamp, 0));
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, GLOW_PX, GLOW_PX);
  }
  glows.set(palette, canvas);
  return canvas;
}

class LanePainter {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly view: Viewport;
  private readonly palette: LanePalette;
  private readonly midX: number;

  constructor(ctx: CanvasRenderingContext2D, view: Viewport, palette: LanePalette) {
    this.ctx = ctx;
    this.view = view;
    this.palette = palette;
    this.midX = view.width / 2;
  }

  /** Sky, skyline and road: the same at every step. */
  paintStill(): void {
    this.sky();
    this.road();
  }

  /** Houses, lamps and the cart, on a clear ground. */
  paintMoving(state: LaneState): void {
    this.ctx.clearRect(0, 0, this.view.width, this.view.height);
    const lamps = lampsAt(state.travelled, state.litLamps, state.darkLamp);
    // The pothole needs the piece of road the cart stands on.
    const cart = state.potholeZ === null ? cartAt(state.travelled) : null;
    let cartDone = cart === null;
    let next = 0;
    for (const house of housesAt(state.travelled)) {
      this.house(house, -1);
      this.house(house, 1);
      for (; next < lamps.length && lamps[next].z >= house.near; next += 1) this.lamp(lamps[next]);
      if (!cartDone && cart !== null && cart >= house.near) {
        this.cart(cart);
        cartDone = true;
      }
    }
    if (state.potholeZ !== null) this.pothole(state.potholeZ);
  }

  private at(across: number, down: number, z: number): Point {
    const k = this.view.scale / z;
    return [this.midX + across * k, this.view.horizonY + down * k];
  }

  private shape(points: readonly Point[], colour: string): void {
    const { ctx } = this;
    ctx.fillStyle = colour;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.fill();
  }

  private sky(): void {
    const { ctx, view, palette, midX } = this;
    const { width, horizonY, scale } = view;
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    for (const [stop, colour] of palette.sky) sky.addColorStop(stop, colour);
    ctx.fillStyle = sky;
    ctx.fillRect(0, -12, width, horizonY + 24);

    const radius = 230 * scale;
    const sun = ctx.createRadialGradient(midX, horizonY - 6, 0, midX, horizonY - 6, radius);
    sun.addColorStop(0, clear(palette.sun, 0.95));
    sun.addColorStop(0.25, clear(palette.sun, 0.5));
    sun.addColorStop(1, clear(palette.sun, 0));
    ctx.fillStyle = sun;
    ctx.fillRect(midX - radius, horizonY - radius, radius * 2, radius);

    // Rooftops, an onion dome and two chhatris, all in one flat tone.
    ctx.fillStyle = palette.skyline;
    for (let i = 0, x = -140; x < 140; i += 1) {
      const wide = 7 + fixedRandom(i, 1) * 15;
      const tall = 8 + fixedRandom(i, 2) * 22;
      ctx.fillRect(midX + x * scale, horizonY - tall * scale, (wide + 0.6) * scale, (tall + 3) * scale);
      x += wide;
    }
    ctx.save();
    ctx.translate(midX, horizonY);
    ctx.scale(scale, scale);
    ctx.fillRect(-15, -20, 30, 22);
    ctx.beginPath();
    ctx.moveTo(-12, -20);
    ctx.bezierCurveTo(-17, -29, -8, -35, 0, -43);
    ctx.bezierCurveTo(8, -35, 17, -29, 12, -20);
    ctx.fill();
    ctx.fillRect(-0.7, -52, 1.4, 11);
    for (const x of [-25, 17]) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, -22);
      ctx.quadraticCurveTo(x + 4, -31, x + 8, -22);
      ctx.lineTo(x + 8, 0);
      ctx.fill();
    }
    ctx.restore();
  }

  private road(): void {
    const { ctx, view, palette } = this;
    const { width, height, horizonY } = view;
    const [far, middle, near] = palette.road;
    const road = ctx.createLinearGradient(0, horizonY, 0, height);
    road.addColorStop(0, far);
    road.addColorStop(0.14, mix(far, middle, 0.6));
    road.addColorStop(0.55, middle);
    road.addColorStop(1, near);
    ctx.fillStyle = road;
    ctx.fillRect(0, horizonY, width, height - horizonY + 24);
  }

  private house({ index, near, far }: House, side: -1 | 1): void {
    const { palette } = this;
    const seed = index * 2 + (side > 0 ? 1 : 0);
    const middle = (near + far) / 2;
    const haze = hazeAt(middle);
    const wall = side * (WALL_X + fixedRandom(seed, 3) * 26);
    const roof = -(250 + fixedRandom(seed, 4) * 230);
    const paint = palette.walls[Math.floor(fixedRandom(seed, 5) * palette.walls.length)];
    const base = mix(paint, palette.haze, haze * 0.93);
    const dark = mix(palette.shade, palette.haze, haze * 0.93);
    const trim = mix(palette.trim, palette.haze, haze * 0.8);
    // Measured from the far end, so windows stay put when the near end has passed the walker.
    const along = (share: number) => Math.max(NEAR_Z, far - (1 - share) * HOUSE_LENGTH);
    const quad = (u0: number, u1: number, top: number, bottom: number, colour: string, out0 = 0, out1 = 0) =>
      this.shape(
        [
          this.at(wall - side * out0, top, along(u0)),
          this.at(wall - side * out0, top, along(u1)),
          this.at(wall - side * out1, bottom, along(u1)),
          this.at(wall - side * out1, bottom, along(u0)),
        ],
        colour,
      );

    // The end wall that faces the walker shows above a lower neighbour.
    this.shape(
      [
        this.at(wall, roof, near),
        this.at(wall + side * 260, roof, near),
        this.at(wall + side * 260, EYE_HEIGHT, near),
        this.at(wall, EYE_HEIGHT, near),
      ],
      mix(base, dark, 0.55),
    );
    quad(0, 1, roof, EYE_HEIGHT, base);
    quad(0, 1, EYE_HEIGHT - 34, EYE_HEIGHT, mix(base, dark, 0.5));
    quad(0, 1, roof - 9, roof + 5, trim, 12, 12);

    const detail = middle < 5;
    const floors = Math.floor((EYE_HEIGHT - 120 - roof) / 118);
    for (let floor = 0; floor < floors; floor += 1) {
      const top = roof + 34 + floor * 118;
      for (let column = 0; column < 2; column += 1) {
        const u0 = (column + 0.26) / 2;
        const u1 = (column + 0.74) / 2;
        const lit = fixedRandom(seed * 31 + floor * 7 + column, 6) < palette.litWindows;
        const glass = lit
          ? mix(palette.window, palette.haze, haze * 0.45)
          : mix(palette.glass, palette.haze, haze * 0.9);
        if (detail) {
          quad(u0 - 0.03, u1 + 0.03, top - 9, top + 74, mix(base, dark, 0.4));
          this.window(wall, along, u0, u1, top, glass);
          const bar = mix(base, dark, 0.75);
          const centre = (u0 + u1) / 2;
          quad(centre - 0.01, centre + 0.01, top + 2, top + 70, bar);
          quad(u0, u1, top + 25, top + 28, bar);
          quad(u0 - 0.05, u1 + 0.05, top - 13, top - 7, trim, 16, 0);
        } else {
          quad(u0, u1, top, top + 70, glass);
        }
      }
      if (detail && (floor === floors - 1 || fixedRandom(seed + floor * 13, 7) < 0.3))
        this.balcony(wall, side, along, top + 80, dark);
    }
    this.shopfront(seed, haze, base, dark, quad, middle);
    if (middle < 4 && fixedRandom(seed, 8) < 0.5) this.waterTank(wall + side * 22, roof, middle, mix(dark, base, 0.2));

    const kerb = side * KERB_X;
    const pavement = mix(palette.pavement, palette.haze, haze * 0.85);
    this.shape(
      [
        this.at(wall, EYE_HEIGHT, near),
        this.at(wall, EYE_HEIGHT, far),
        this.at(kerb, EYE_HEIGHT, far),
        this.at(kerb, EYE_HEIGHT, near),
      ],
      pavement,
    );
    this.shape(
      [
        this.at(kerb, EYE_HEIGHT, near),
        this.at(kerb, EYE_HEIGHT, far),
        this.at(kerb, EYE_HEIGHT + 13, far),
        this.at(kerb, EYE_HEIGHT + 13, near),
      ],
      mix(palette.shade, palette.haze, haze * 0.8),
    );
  }

  /** A cusped arch, the way old city windows have. */
  private window(
    wall: number,
    along: (share: number) => number,
    u0: number,
    u1: number,
    top: number,
    colour: string,
  ): void {
    const centre = (u0 + u1) / 2;
    const half = (u1 - u0) / 2;
    const outline: readonly Point[] = [
      [-1, 70],
      [-1, 24],
      [-0.82, 12],
      [-0.5, 9],
      [-0.3, 1],
      [0, -4],
      [0.3, 1],
      [0.5, 9],
      [0.82, 12],
      [1, 24],
      [1, 70],
    ];
    this.shape(
      outline.map(([across, down]) => this.at(wall, top + down, along(centre + across * half))),
      colour,
    );
  }

  private balcony(wall: number, side: -1 | 1, along: (share: number) => number, floorY: number, colour: string): void {
    const { ctx } = this;
    const edge = wall - side * 30;
    this.shape(
      [
        this.at(edge, floorY, along(0.06)),
        this.at(edge, floorY, along(0.94)),
        this.at(wall, floorY, along(0.94)),
        this.at(wall, floorY, along(0.06)),
      ],
      colour,
    );
    const z = along(0.5);
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(0.5, (1.7 * this.view.scale) / z);
    ctx.beginPath();
    for (let bar = 0; bar <= 10; bar += 1) {
      const depth = along(0.06 + (0.88 * bar) / 10);
      ctx.moveTo(...this.at(edge, floorY - 34, depth));
      ctx.lineTo(...this.at(edge, floorY, depth));
    }
    ctx.moveTo(...this.at(edge, floorY - 34, along(0.06)));
    ctx.lineTo(...this.at(edge, floorY - 34, along(0.94)));
    ctx.stroke();
  }

  private shopfront(
    seed: number,
    haze: number,
    base: string,
    dark: string,
    quad: (u0: number, u1: number, top: number, bottom: number, colour: string, out0?: number, out1?: number) => void,
    middle: number,
  ): void {
    const { palette } = this;
    const top = EYE_HEIGHT - 150;
    const bottom = EYE_HEIGHT - 22;
    if (fixedRandom(seed, 9) < 0.72) {
      const light = mix(palette.shop, palette.haze, haze * 0.4);
      const frame = mix(dark, palette.shop, 0.25);
      quad(0.1, 0.9, top, bottom, light);
      if (middle < 5) for (const u of [0.3, 0.5, 0.7]) quad(u - 0.012, u + 0.012, top, bottom, frame);
      quad(0.1, 0.9, EYE_HEIGHT - 62, bottom, frame);
    } else {
      quad(0.1, 0.9, top, bottom, mix(dark, base, 0.25));
      if (middle < 3)
        for (let line = 1; line < 9; line += 1) quad(0.1, 0.9, top + line * 14, top + line * 14 + 2, dark);
    }
    const board = palette.boards[Math.floor(fixedRandom(seed, 10) * palette.boards.length)];
    quad(0.08, 0.92, EYE_HEIGHT - 214, EYE_HEIGHT - 180, mix(board, palette.haze, haze * 0.85));
    if (middle < 3)
      for (let letter = 0; letter < 5; letter += 1)
        quad(
          0.24 + letter * 0.11,
          0.31 + letter * 0.11,
          EYE_HEIGHT - 203,
          EYE_HEIGHT - 191,
          mix('#f4e3c0', board, 0.35),
        );
    const cloth = mix(
      palette.awnings[Math.floor(fixedRandom(seed, 11) * palette.awnings.length)],
      palette.haze,
      haze * 0.85,
    );
    quad(0.05, 0.95, EYE_HEIGHT - 176, EYE_HEIGHT - 138, cloth, 0, 52);
    quad(0.05, 0.95, EYE_HEIGHT - 138, EYE_HEIGHT - 124, mix(cloth, dark, 0.35), 52, 52);
  }

  private waterTank(across: number, roof: number, z: number, colour: string): void {
    const { ctx } = this;
    const [x, y] = this.at(across, roof, z);
    const k = this.view.scale / z;
    ctx.fillStyle = colour;
    ctx.fillRect(x - 24 * k, y - 54 * k, 46 * k, 38 * k);
    ctx.fillRect(x - 20 * k, y - 18 * k, 4 * k, 18 * k);
    ctx.fillRect(x + 14 * k, y - 18 * k, 4 * k, 18 * k);
  }

  private glow(x: number, y: number, radiusX: number, radiusY: number): void {
    this.ctx.drawImage(glowOf(this.palette), x - radiusX, y - radiusY, radiusX * 2, radiusY * 2);
  }

  private lamp({ side, z, state }: Lamp): void {
    const { ctx, palette, view } = this;
    const k = view.scale / z;
    const [x, foot] = this.at(side * LAMP_X, EYE_HEIGHT, z);
    if (x < -160 * k || x > view.width + 160 * k) return;
    const colour = mix(palette.post, palette.haze, hazeAt(z) * 0.8);
    const top = foot - 300 * k;
    const head = x - side * 46 * k;
    const lit = state === 'glow';
    if (lit) {
      this.glow(head, foot + 18 * k, 120 * k, 26 * k);
      if (palette.wetRoad > 0) {
        ctx.fillStyle = clear(palette.lamp, palette.wetRoad);
        ctx.fillRect(head - 4 * k, foot + 8 * k, 8 * k, 110 * k);
      }
    }
    ctx.strokeStyle = colour;
    ctx.lineWidth = 7 * k;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, foot);
    ctx.lineTo(x, top + 30 * k);
    ctx.quadraticCurveTo(x, top, head, top + 2 * k);
    ctx.stroke();
    this.shape(
      [
        [x - 8 * k, foot],
        [x + 8 * k, foot],
        [x + 5 * k, foot - 34 * k],
        [x - 5 * k, foot - 34 * k],
      ],
      colour,
    );
    ctx.beginPath();
    ctx.moveTo(head - 20 * k, top + 14 * k);
    ctx.quadraticCurveTo(head, top - 10 * k, head + 20 * k, top + 14 * k);
    ctx.fill();
    if (lit) this.glow(head, top + 18 * k, 115 * k, 115 * k);
    ctx.fillStyle = lit ? palette.bulb : mix(palette.glass, colour, 0.3);
    ctx.beginPath();
    ctx.ellipse(head, top + 16 * k, 14 * k, 6 * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /** The heavy cart of the first case, left at the side of the lane. */
  private cart(z: number): void {
    const { ctx, palette, view } = this;
    const k = view.scale / z;
    const [x, y] = this.at(-104, EYE_HEIGHT, z);
    const colour = mix(palette.shade, palette.haze, hazeAt(z) * 0.45);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.fillStyle = clear(palette.shade, 0.35);
    ctx.beginPath();
    ctx.ellipse(0, 4, 78, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colour;
    ctx.fillRect(-64, -64, 128, 12);
    ctx.fillRect(-60, -150, 4, 88);
    ctx.fillRect(54, -150, 4, 88);
    ctx.beginPath();
    ctx.moveTo(60, -60);
    ctx.lineTo(94, -74);
    ctx.lineTo(94, -68);
    ctx.lineTo(62, -52);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-76, -146);
    ctx.lineTo(-66, -160);
    ctx.lineTo(60, -160);
    ctx.lineTo(74, -146);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-54, -62);
    ctx.quadraticCurveTo(-48, -92, -28, -88);
    ctx.quadraticCurveTo(-14, -106, 6, -92);
    ctx.quadraticCurveTo(32, -100, 42, -62);
    ctx.fill();
    ctx.strokeStyle = colour;
    for (const wheel of [-34, 36]) {
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(wheel, -24, 23, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wheel - 23, -24);
      ctx.lineTo(wheel + 23, -24);
      ctx.moveTo(wheel, -47);
      ctx.lineTo(wheel, -1);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** The hole, its cracks, and the cart's wheel marks running through it. */
  private pothole(z: number): void {
    const { ctx, palette, view } = this;
    const k = view.scale / z;
    const [x, y] = this.at(0, EYE_HEIGHT, z);
    ctx.strokeStyle = clear(palette.hole, 0.4);
    for (const across of [-46, 42]) {
      ctx.lineWidth = 5 * k;
      ctx.beginPath();
      ctx.moveTo(...this.at(across, EYE_HEIGHT, NEAR_Z * 4));
      ctx.lineTo(...this.at(across, EYE_HEIGHT, z));
      ctx.stroke();
      ctx.lineWidth = 2.5 * k;
      ctx.beginPath();
      ctx.moveTo(...this.at(across, EYE_HEIGHT, z));
      ctx.lineTo(...this.at(across + 26, EYE_HEIGHT, z * 2.2));
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k * 1.9, k * 1.9);
    const hole = (scale: number, colour: string) => {
      ctx.save();
      ctx.scale(scale, scale);
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(-68, 0);
      ctx.bezierCurveTo(-62, -15, -34, -13, -19, -20);
      ctx.bezierCurveTo(2, -25, 26, -17, 45, -16);
      ctx.bezierCurveTo(68, -13, 77, -1, 65, 9);
      ctx.bezierCurveTo(54, 21, 30, 18, 10, 23);
      ctx.bezierCurveTo(-14, 26, -36, 18, -51, 16);
      ctx.bezierCurveTo(-65, 13, -74, 8, -68, 0);
      ctx.fill();
      ctx.restore();
    };
    ctx.strokeStyle = palette.hole;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-66, 3);
    ctx.lineTo(-90, 9);
    ctx.lineTo(-104, 5);
    ctx.moveTo(66, 4);
    ctx.lineTo(85, 13);
    ctx.lineTo(102, 14);
    ctx.moveTo(10, 22);
    ctx.lineTo(15, 36);
    ctx.lineTo(30, 44);
    ctx.stroke();
    hole(1, mix(palette.road[1], palette.trim, 0.45));
    hole(0.88, palette.hole);
    ctx.fillStyle = palette.puddle;
    ctx.beginPath();
    ctx.ellipse(2, 10, 40, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = clear(palette.lamp, 0.55);
    ctx.beginPath();
    ctx.ellipse(16, 9, 17, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export const paintStill = (ctx: CanvasRenderingContext2D, view: Viewport, palette: LanePalette): void =>
  new LanePainter(ctx, view, palette).paintStill();

export const paintMoving = (
  ctx: CanvasRenderingContext2D,
  view: Viewport,
  palette: LanePalette,
  state: LaneState,
): void => new LanePainter(ctx, view, palette).paintMoving(state);
