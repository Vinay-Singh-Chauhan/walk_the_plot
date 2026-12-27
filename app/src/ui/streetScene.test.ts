import { describe, expect, it } from 'vitest';
import {
  FAR_Z,
  HOUSE_LENGTH,
  NEAR_Z,
  cameraLift,
  cartAt,
  fixedRandom,
  housesAt,
  lampsAt,
  potholeZ,
  roadY,
  speedFor,
  viewportFor,
} from './streetScene.ts';

const PHONE = viewportFor(360, 740);

describe('streetScene', () => {
  it.each([
    [360, 740, 500],
    [412, 915, 670],
    [1440, 900, 650],
  ])('keeps the horizon in the upper half and the road above the panel at %ix%i', (width, height, panelTop) => {
    const view = viewportFor(width, height);
    expect(view.horizonY).toBeLessThan(height * 0.45);
    expect(panelTop - view.horizonY).toBeGreaterThan(200);
  });

  it('raises the picture only when a tall dock would hide the road', () => {
    expect(cameraLift(PHONE, 0)).toBe(0);
    expect(cameraLift(PHONE, 240)).toBe(0);
    const lifted = PHONE.horizonY - cameraLift(PHONE, 453);
    expect(740 - 453 - lifted).toBeGreaterThan(100);
  });

  it.each([0, 0.4, 7.77, 1234.5])('fills the lane from the walker to the horizon after %d', (travelled) => {
    const houses = housesAt(travelled);
    expect(houses[0].far).toBeGreaterThanOrEqual(FAR_Z);
    expect(houses.at(-1)?.near).toBe(NEAR_Z);
    for (let i = 1; i < houses.length; i += 1) expect(houses[i].far).toBeCloseTo(houses[i - 1].near);
    expect(lampsAt(travelled, Infinity, false).length).toBeGreaterThanOrEqual(8);
  });

  it('brings the same house closer as the walker moves', () => {
    const nearest = (travelled: number) => housesAt(travelled).find(({ index }) => index === 5);
    expect((nearest(0)?.far ?? 0) - (nearest(1)?.far ?? 0)).toBeCloseTo(1);
    expect(housesAt(HOUSE_LENGTH)[0].index).toBe(housesAt(0)[0].index + 1);
    expect(fixedRandom(5, 3)).toBe(fixedRandom(5, 3));
    expect(fixedRandom(5, 3)).not.toBe(fixedRandom(6, 3));
  });

  it('puts lamps by turns on both sides, the farthest first', () => {
    const lamps = lampsAt(0, Infinity, false);
    expect(new Set(lamps.map(({ side }) => side))).toEqual(new Set([-1, 1]));
    expect(lamps.map(({ z }) => z)).toEqual([...lamps.map(({ z }) => z)].sort((a, b) => b - a));
  });

  it('lights lamps from the nearest one, and marks the broken one', () => {
    const states = (lit: number, dark: boolean) =>
      lampsAt(0, lit, dark)
        .map(({ state }) => state)
        .reverse();
    expect(states(0, false).every((state) => state === 'off')).toBe(true);
    expect(states(2, false).slice(0, 3)).toEqual(['glow', 'glow', 'off']);
    expect(states(Infinity, true).slice(0, 2)).toEqual(['dark', 'glow']);
  });

  it('brings the handcart round again', () => {
    expect(cartAt(0)).not.toBeNull();
    const seen = Array.from({ length: 200 }, (_, i) => cartAt(i * 0.2));
    expect(seen).toContain(null);
    for (const z of seen) if (z !== null) expect(z).toBeGreaterThan(NEAR_Z);
  });

  it.each([
    [360, 740, 420],
    [412, 915, 390],
    [1440, 900, 420],
  ])('opens the pothole on road that is still in view at %ix%i', (width, height, dock) => {
    const view = viewportFor(width, height);
    const y = roadY(potholeZ(view, dock), view) - cameraLift(view, dock);
    expect(y).toBeLessThan(height - dock);
    expect(y).toBeGreaterThan(view.horizonY - cameraLift(view, dock));
  });

  it('scales speed with cadence', () => {
    expect(speedFor(120)).toBeCloseTo(speedFor(60) * 2);
    expect(speedFor(0)).toBe(0);
  });
});
