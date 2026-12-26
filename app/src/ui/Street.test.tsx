import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lampStateUris } from './artUris.ts';
import { Street } from './Street.tsx';

afterEach(() => {
  delete document.documentElement.dataset.reducedMotion;
  vi.restoreAllMocks();
});

describe('Street', () => {
  it('lines both left and right sides with shops, lamps, palms, and people', () => {
    const { container } = render(<Street walking={false} ariaLabel="Evening lane" />);
    expect(screen.getByRole('img', { name: 'Evening lane' })).toBeInTheDocument();

    const leftProps = container.querySelectorAll('[data-prop-side="left"]');
    const rightProps = container.querySelectorAll('[data-prop-side="right"]');
    expect(leftProps.length).toBeGreaterThanOrEqual(6);
    expect(rightProps.length).toBeGreaterThanOrEqual(6);

    expect(container.querySelectorAll('[data-prop-kind="elder"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-prop-kind="family"]')).toHaveLength(2);
    expect(container.querySelectorAll('.wtp-road-band')).toHaveLength(7);
    expect(container.querySelectorAll('.wtp-street-bird')).toHaveLength(2);
  });

  it('advances perspective prop z positions and walking bob when walking', () => {
    const raf = { cb: null as FrameRequestCallback | null };
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
      raf.cb = fn;
      return 42;
    });
    const cancelSpy = vi.fn();
    vi.stubGlobal('cancelAnimationFrame', cancelSpy);

    const { container, unmount } = render(<Street walking cadenceSpm={110} />);
    const stage = container.querySelector('.wtp-street');
    expect(stage).toHaveAttribute('data-walking', 'true');

    const firstProp = container.querySelector<HTMLElement>('.wtp-street-prop');
    const initialZ = Number(firstProp?.dataset.propZ);
    raf.cb?.(100);
    raf.cb?.(140);
    const movedZ = Number(firstProp?.dataset.propZ);
    expect(movedZ).toBeGreaterThan(initialZ);

    const world = container.querySelector<HTMLElement>('.wtp-street-world');
    expect(world?.style.transform).toContain('translate3d(0,');

    unmount();
    expect(cancelSpy).toHaveBeenCalled();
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
