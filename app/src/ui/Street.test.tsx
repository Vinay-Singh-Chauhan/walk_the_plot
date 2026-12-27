import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LANE_PALETTES } from './lanePalettes.ts';
import { Street } from './Street.tsx';
import { setTheme } from './theme/index.ts';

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

/** A brush that only remembers the colours it was given. */
function stubBrush() {
  const fills: unknown[] = [];
  const gradient = { addColorStop: vi.fn() };
  const brush = new Proxy({} as Record<string, unknown>, {
    get: (_, name) => (String(name).startsWith('create') ? () => gradient : () => undefined),
    set: (_, name, value) => {
      if (name === 'fillStyle') fills.push(value);
      return true;
    },
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(brush as never);
  return fills;
}

const travelled = (container: HTMLElement): number =>
  Number(container.querySelector<HTMLElement>('[data-travelled]')?.dataset.travelled);

describe('Street', () => {
  it('draws the lane in the colours of the chosen look, and names it', () => {
    const fills = stubBrush();
    setTheme('dusk');
    render(<Street walking={false} ariaLabel="Evening lane" />);
    expect(screen.getByRole('img', { name: 'Evening lane' })).toBeInTheDocument();
    expect(fills).toContain(LANE_PALETTES.dusk.skyline);
    expect(fills).not.toContain(LANE_PALETTES.morning.skyline);
    act(() => setTheme('morning'));
    expect(fills).toContain(LANE_PALETTES.morning.skyline);
  });

  it('draws the hole only when the walker named one', () => {
    const fills = stubBrush();
    setTheme('dusk');
    const { rerender } = render(<Street walking={false} />);
    expect(fills).not.toContain(LANE_PALETTES.dusk.hole);
    rerender(<Street walking={false} pothole />);
    expect(fills).toContain(LANE_PALETTES.dusk.hole);
  });

  it('moves forward and bobs with each step while walking', () => {
    const raf = stubFrames();
    const { container, unmount } = render(<Street walking cadenceSpm={110} />);
    expect(container.querySelector('.wtp-street')).toHaveAttribute('data-walking', 'true');
    expect(travelled(container)).toBe(0);
    raf.run(20);
    expect(travelled(container)).toBeGreaterThan(0.2);
    expect(container.querySelector<HTMLElement>('.wtp-street-picture')?.style.transform).toMatch(/^translateY/);
    unmount();
    expect(raf.cancel).toHaveBeenCalled();
  });

  it('moves further in the same time at a brisker cadence', () => {
    const distance = (cadenceSpm: number) => {
      const raf = stubFrames();
      const { container, unmount } = render(<Street walking cadenceSpm={cadenceSpm} />);
      raf.run(30);
      const after = travelled(container);
      unmount();
      return after;
    };
    expect(distance(130)).toBeGreaterThan(distance(70) * 1.5);
  });

  it('freezes in place, without jumping back, the moment walking ends', () => {
    const raf = stubFrames();
    const { container, rerender } = render(<Street walking cadenceSpm={110} />);
    raf.run(20);
    const whenStopped = travelled(container);
    rerender(<Street walking={false} cadenceSpm={110} />);
    expect(raf.cancel).toHaveBeenCalled();
    expect(travelled(container)).toBe(whenStopped);
    expect(container.querySelector('.wtp-street')).toHaveClass('wtp-street--still');
  });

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

  it('lights only the lamps it is asked to, and marks the broken one', () => {
    const { container, rerender } = render(<Street walking={false} litLamps={0} />);
    const street = container.querySelector('.wtp-street');
    expect(street).toHaveAttribute('data-nearest-lamp', 'off');
    rerender(<Street walking={false} />);
    expect(street).toHaveAttribute('data-nearest-lamp', 'glow');
    rerender(<Street walking={false} darkLamp clueType="STREETLIGHT" cluePillLabel="Dark lamp ahead" />);
    expect(street).toHaveAttribute('data-nearest-lamp', 'dark');
    expect(street).toHaveAttribute('data-dark-lamp', 'true');
    expect(screen.getByText('Dark lamp ahead')).toBeInTheDocument();
    rerender(<Street walking={false} darkLamp={false} />);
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
