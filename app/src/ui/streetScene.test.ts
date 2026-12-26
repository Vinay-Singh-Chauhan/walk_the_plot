import { describe, expect, it } from 'vitest';
import { STREET_ITEMS, cameraLift, groundTransform, placeUpright, speedFor, viewportFor } from './streetScene.ts';

const numbers = (transform: string) => [...transform.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));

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
    const view = viewportFor(360, 740);
    expect(cameraLift(view, 0)).toBe(0);
    expect(cameraLift(view, 240)).toBe(0);
    const lifted = view.horizonY - cameraLift(view, 453);
    expect(740 - 453 - lifted).toBeGreaterThan(110);
  });

  it('grows items and slides them outwards until they leave the screen', () => {
    const view = viewportFor(360, 740);
    const walker = STREET_ITEMS.filter((item) => item.id === 'walker-r-0')[0];
    const far = numbers(placeUpright(walker, 20, view).transform);
    const near = numbers(placeUpright(walker, 6, view).transform);
    // [3d, x, y, z, scale, ...]
    expect(near[1]).toBeGreaterThan(far[1]);
    expect(near[2]).toBeGreaterThan(far[2]);
    expect(near[4]).toBeGreaterThan(far[4]);
    expect(placeUpright(walker, 1, view).visible).toBe(false);
  });

  it('repeats the paving without a seam and scales speed with cadence', () => {
    const view = viewportFor(360, 740);
    expect(groundTransform(2.4 * 5, view)).toBe(groundTransform(0, view));
    expect(speedFor(120)).toBeCloseTo(speedFor(60) * 2);
    expect(speedFor(0)).toBe(0);
  });
});
