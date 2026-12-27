import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lampStateUris } from './artUris.ts';
import { Street } from './Street.tsx';

afterEach(() => {
  delete document.documentElement.dataset.reducedMotion;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function stubFrames() {
  let callback: FrameRequestCallback | null = null;
  let now = 1000;
  const cancel = vi.fn();
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    callback = fn;
    return 42;
  });
  vi.stubGlobal('cancelAnimationFrame', cancel);
  return {
    cancel,
    /** Runs this many 50 ms frames. */
    run(frames: number) {
      for (let i = 0; i < frames; i += 1) {
        now += 50;
        callback?.(now);
      }
    },
  };
}

function scaleOf(el: HTMLElement | null): number {
  return Number(/scale\(([\d.]+)\)/.exec(el?.style.transform ?? '')?.[1]);
}

describe('Street', () => {
  it('lines both sides with walls, lamps, trees and people at several depths', () => {
    const { container } = render(<Street walking={false} ariaLabel="Evening lane" />);
    expect(screen.getByRole('img', { name: 'Evening lane' })).toBeInTheDocument();

    for (const side of ['left', 'right']) {
      const kinds = [...container.querySelectorAll<HTMLElement>(`[data-prop-side="${side}"]`)].map(
        (el) => el.dataset.propKind,
      );
      const count = (...wanted: string[]) => kinds.filter((kind) => wanted.includes(kind ?? '')).length;
      expect(count('building')).toBeGreaterThanOrEqual(3);
      expect(count('lamp')).toBeGreaterThanOrEqual(2);
      expect(count('palm', 'neem')).toBeGreaterThanOrEqual(2);
      expect(new Set(kinds)).toEqual(
        new Set(['building', 'lamp', 'palm', 'neem', 'elder', 'family', 'vendor', 'walker', 'children']),
      );
    }
    expect(container.querySelectorAll('.wtp-street-bird').length).toBeGreaterThanOrEqual(2);
  });

  it('scrolls the paving, brings the street closer and bobs with each step while walking', () => {
    const raf = stubFrames();
    const { container, unmount } = render(<Street walking cadenceSpm={110} />);
    expect(container.querySelector('.wtp-street')).toHaveAttribute('data-walking', 'true');

    const ground = container.querySelector<HTMLElement>('.wtp-street-ground');
    const world = container.querySelector<HTMLElement>('.wtp-street-world');
    const lamp = container.querySelector<HTMLElement>('[data-prop-id="lamp-l-0"]');
    const groundBefore = ground?.style.transform;
    const scaleBefore = scaleOf(lamp);
    expect(groundBefore).toContain('rotateX(90deg)');

    raf.run(20);
    expect(ground?.style.transform).not.toBe(groundBefore);
    expect(scaleOf(lamp)).toBeGreaterThan(scaleBefore);
    expect(world?.style.transform).toMatch(/^translate3d\((?!0px, 0px)/);

    unmount();
    expect(raf.cancel).toHaveBeenCalled();
  });

  it('moves further in the same time at a brisker cadence', () => {
    const growth = (cadenceSpm: number) => {
      const raf = stubFrames();
      const { container, unmount } = render(<Street walking cadenceSpm={cadenceSpm} />);
      const lamp = container.querySelector<HTMLElement>('[data-prop-id="lamp-l-0"]');
      const before = scaleOf(lamp);
      raf.run(30);
      const after = scaleOf(lamp);
      unmount();
      return after - before;
    };
    expect(growth(130)).toBeGreaterThan(growth(70) * 1.5);
  });

  it('freezes in place, without jumping back, the moment walking ends', () => {
    const raf = stubFrames();
    const { container, rerender } = render(<Street walking cadenceSpm={110} />);
    raf.run(20);
    const snapshot = () =>
      [...container.querySelectorAll<HTMLElement>('.wtp-street-item, .wtp-street-ground')].map(
        (el) => el.style.transform,
      );
    const whenStopped = snapshot();

    rerender(<Street walking={false} cadenceSpm={110} />);
    expect(raf.cancel).toHaveBeenCalled();
    expect(snapshot()).toEqual(whenStopped);
    expect(container.querySelector('.wtp-street')).toHaveClass('wtp-street--still');
  });

  // 660 frames take about a second on a laptop, and longer than the default limit on a busy CI machine.
  it('sends passed items to the far end, behind everything else, so the street never empties', () => {
    const raf = stubFrames();
    const { container } = render(<Street walking cadenceSpm={120} />);
    const lamp = container.querySelector<HTMLElement>('[data-prop-id="lamp-r-0"]');
    const layerBefore = Number(lamp?.style.zIndex);
    raf.run(60);
    const layers = [...container.querySelectorAll<HTMLElement>('[data-prop-kind]')].map((el) =>
      Number(el.style.zIndex),
    );
    expect(Number(lamp?.style.zIndex)).toBeLessThan(layerBefore);
    expect(new Set(layers).size).toBe(layers.length);
    raf.run(600);
    for (const side of ['left', 'right']) {
      const shown = [...container.querySelectorAll<HTMLElement>(`[data-prop-side="${side}"]`)].filter(
        (el) => el.style.visibility !== 'hidden',
      );
      expect(shown.length).toBeGreaterThanOrEqual(6);
    }
  }, 30_000);

  it('stops dead when walking is false or cadence is 0', () => {
    const rafSpy = vi.fn(() => 1);
    vi.stubGlobal('requestAnimationFrame', rafSpy);

    const { container, rerender } = render(<Street walking={false} cadenceSpm={100} />);
    expect(container.querySelector('.wtp-street')).toHaveAttribute('data-walking', 'false');
    expect(rafSpy).not.toHaveBeenCalled();

    rerender(<Street walking cadenceSpm={0} />);
    expect(container.querySelector('.wtp-street')).toHaveAttribute('data-walking', 'false');
    expect(rafSpy).not.toHaveBeenCalled();
  });

  it('freezes movement when reducedMotion prop or document flag is enabled', () => {
    const rafSpy = vi.fn(() => 1);
    vi.stubGlobal('requestAnimationFrame', rafSpy);

    const { container, rerender } = render(<Street walking cadenceSpm={100} reducedMotion />);
    expect(container.querySelector('.wtp-street')).toHaveAttribute('data-reduced-motion', 'true');
    expect(container.querySelector('.wtp-street')).toHaveAttribute('data-walking', 'false');
    expect(rafSpy).not.toHaveBeenCalled();

    document.documentElement.dataset.reducedMotion = 'true';
    rerender(<Street walking cadenceSpm={100} />);
    expect(container.querySelector('.wtp-street')).toHaveAttribute('data-reduced-motion', 'true');
    expect(rafSpy).not.toHaveBeenCalled();
  });

  it('lights only the first lamps when asked to, without the broken-lamp mark', () => {
    const { container, rerender } = render(<Street walking={false} litLamps={0} />);
    const lit = () => container.querySelectorAll('[data-lamp-state="glow"]').length;
    const all = container.querySelectorAll('[data-prop-kind="lamp"]').length;
    expect(lit()).toBe(0);
    expect(container.querySelector('.wtp-street-dark-pool')).toBeNull();
    rerender(<Street walking={false} litLamps={2} />);
    expect(lit()).toBe(2);
    rerender(<Street walking={false} />);
    expect(lit()).toBe(all);
  });

  it('swaps approaching lamp to dark state with coral clue pool and optional pill when darkLamp is true', () => {
    const { container, rerender } = render(
      <Street walking={false} darkLamp clueType="STREETLIGHT" cluePillLabel="Dark lamp ahead" />,
    );
    expect(container.querySelector('.wtp-street')).toHaveAttribute('data-dark-lamp', 'true');
    const darkLamps = container.querySelectorAll('[data-lamp-state="dark"]');
    expect(darkLamps.length).toBeGreaterThanOrEqual(1);
    expect(darkLamps[0].querySelector('img')).toHaveAttribute('src', lampStateUris.dark);
    expect(darkLamps[0].querySelector('.wtp-street-dark-pool')).toBeInTheDocument();
    expect(screen.getByText('Dark lamp ahead')).toBeInTheDocument();

    rerender(<Street walking={false} darkLamp={false} />);
    expect(container.querySelectorAll('[data-lamp-state="dark"]')).toHaveLength(0);
    expect(screen.queryByText('Dark lamp ahead')).not.toBeInTheDocument();
  });

  it('renders topHud and bottomOverlay and keeps debugLabel hidden unless passed', () => {
    const { container, rerender } = render(
      <Street walking={false} topHud={<span>Case badge</span>} bottomOverlay={<span>Dock</span>} />,
    );
    expect(screen.getByText('Case badge')).toBeInTheDocument();
    expect(screen.getByText('Dock')).toBeInTheDocument();
    expect(container.querySelector('.wtp-street-debug')).not.toBeInTheDocument();

    rerender(<Street walking={false} debugLabel="104 spm" />);
    expect(screen.getByText('104 spm')).toBeInTheDocument();
  });
});
