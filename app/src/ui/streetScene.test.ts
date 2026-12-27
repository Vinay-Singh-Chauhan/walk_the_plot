import { describe, expect, it } from 'vitest';
import { artAssets } from './art/index.ts';
import { tallArch } from './artUris.ts';
import {
  ARCH_ART_HEIGHT,
  POTHOLE_MARK,
  STREET_ITEMS,
  WHEEL_TRACK_MARK,
  archHeightFor,
  cameraLift,
  groundTransform,
  placeUpright,
  roadMarkFor,
  roadMarkTransform,
  speedFor,
  viewportFor,
} from './streetScene.ts';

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
    // [x, y, scale, ...]: a flat translate, so a standing street needs no layer per item.
    expect(placeUpright(walker, 6, view).transform).toMatch(/^translate\(/);
    expect(near[0]).toBeGreaterThan(far[0]);
    expect(near[1]).toBeGreaterThan(far[1]);
    expect(near[2]).toBeGreaterThan(far[2]);
    expect(placeUpright(walker, 1, view).visible).toBe(false);
  });

  it('repeats the paving without a seam and scales speed with cadence', () => {
    const view = viewportFor(360, 740);
    expect(groundTransform(2.4 * 5, view)).toBe(groundTransform(0, view));
    expect(speedFor(120)).toBeCloseTo(speedFor(60) * 2);
    expect(speedFor(0)).toBe(0);
  });

  it('lays the pothole flat on the road ahead, with the wheel track running through it', () => {
    const view = viewportFor(412, 915);
    const [, , , y, z] = numbers(roadMarkTransform(POTHOLE_MARK, view));
    const [, , , groundY] = numbers(groundTransform(0, view));
    expect(y).toBe(groundY);
    expect(z).toBeCloseTo(view.focal - (POTHOLE_MARK.nearM + POTHOLE_MARK.lengthM) * view.unit, 1);
    expect(roadMarkTransform(POTHOLE_MARK, view)).toMatch(/rotateX\(90deg\)$/);
    expect(WHEEL_TRACK_MARK.nearM).toBeLessThan(POTHOLE_MARK.nearM);
    expect(WHEEL_TRACK_MARK.nearM + WHEEL_TRACK_MARK.lengthM).toBeGreaterThan(
      POTHOLE_MARK.nearM + POTHOLE_MARK.lengthM,
    );
    expect(Math.abs(WHEEL_TRACK_MARK.centerXM - POTHOLE_MARK.centerXM)).toBeLessThan(POTHOLE_MARK.widthM / 2);
  });

  it('moves the road marks farther ahead on wide screens, where the notebook covers the near road', () => {
    expect(roadMarkFor(POTHOLE_MARK, viewportFor(412, 915))).toBe(POTHOLE_MARK);
    const short = roadMarkFor(POTHOLE_MARK, viewportFor(360, 640)).nearM;
    expect(short).toBeGreaterThan(POTHOLE_MARK.nearM);
    expect(short).toBeLessThan(roadMarkFor(POTHOLE_MARK, viewportFor(1440, 900)).nearM);
    expect(roadMarkFor(POTHOLE_MARK, viewportFor(1440, 900)).nearM).toBeGreaterThan(POTHOLE_MARK.nearM * 1.5);
  });

  it('draws the arch taller on a tall phone so its top is not pinched, and as drawn on a laptop', () => {
    const phone = archHeightFor(viewportFor(412, 915));
    const small = archHeightFor(viewportFor(360, 740));
    expect(archHeightFor(viewportFor(1280, 800))).toBe(ARCH_ART_HEIGHT);
    expect(phone).toBeGreaterThan(ARCH_ART_HEIGHT * 1.4);
    expect(small).toBeGreaterThan(ARCH_ART_HEIGHT * 1.4);
    // The frame overflows the stage by 8% across and 5% at the top.
    const stretch = (915 * 1.05) / phone / ((412 * 1.08) / 800);
    expect(stretch).toBeLessThanOrEqual(1.9);
    expect(phone % 40).toBe(0);
  });

  it('lengthens only the pillars of the arch', () => {
    const svg = artAssets.archFrame.svg;
    const tall = tallArch(svg, 980);
    expect(tallArch(svg, ARCH_ART_HEIGHT)).toBe(svg);
    expect(tall).toContain('viewBox="0 0 800 980"');
    expect(tall).toContain('L800 980 L744 980');
    expect(tall).toContain('L56 980 L0 980');
    expect(tall.match(/height="774"/g)).toHaveLength(2);
    expect(tall.match(/y2="980"/g)).toHaveLength(4);
    expect(tall).not.toMatch(/\b5[24]0\b/);
    // The scalloped top is untouched.
    expect(tall).toContain('Q400 10 370 34');
  });
});
