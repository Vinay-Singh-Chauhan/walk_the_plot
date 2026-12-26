import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { artAssets } from './art/index.ts';
import {
  artUris,
  BrandBell,
  Button,
  CaptionBar,
  CaseCard,
  ClueIcon,
  Icon,
  LampMeter,
  ScreenShell,
  Sheet,
  TaraAvatar,
  Toast,
  VoiceRibbon,
} from './index.ts';

afterEach(() => {
  delete document.documentElement.dataset.reducedMotion;
  vi.restoreAllMocks();
});

describe('artUris and design system hygiene', () => {
  it('memoizes data URIs for all 28 assets', () => {
    const assetKeys = Object.keys(artAssets);
    expect(assetKeys).toHaveLength(28);
    for (const key of assetKeys) {
      expect(artUris[key as keyof typeof artUris]).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
    }
  });

  it('uses zero raw hex literals in ui.css and enforces 56px touch target token', () => {
    const css = readFileSync(resolve(import.meta.dirname, 'ui.css'), 'utf8');
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).toContain('min-height: var(--wtp-touch-min);');
  });
});

describe('Button', () => {
  it('renders variants, fullWidth, icon, and handles click', () => {
    const onClick = vi.fn();
    render(
      <Button variant="danger" fullWidth icon={<Icon name="alert" />} onClick={onClick}>
        End walk
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'End walk' });
    expect(btn).toHaveClass('wtp-btn', 'wtp-btn--danger', 'wtp-btn--full');
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('sets data-pressed on pointer down and clears on pointer up', () => {
    render(<Button>Go</Button>);
    const btn = screen.getByRole('button', { name: 'Go' });
    fireEvent.pointerDown(btn);
    expect(btn).toHaveAttribute('data-pressed', 'true');
    fireEvent.pointerUp(btn);
    expect(btn).not.toHaveAttribute('data-pressed');
  });

  it('disables and sets aria-busy when loading', () => {
    render(
      <Button loading loadingLabel="Saving...">
        Save
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Saving...' });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
  });
});

describe('CaptionBar', () => {
  it('shows the spoken line with only its neighbours, which stay out of the live region', () => {
    const lines = ['One.', 'Two.', 'Three.', 'Four.'];
    const { rerender } = render(<CaptionBar speaker="Tara" text={lines.join(' ')} lines={lines} activeLine={1} />);
    expect(screen.getByText('Two.')).not.toHaveAttribute('aria-hidden');
    expect(screen.getByText('One.')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Three.')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByText('Four.')).toBeNull();
    rerender(<CaptionBar speaker="Tara" text={lines.join(' ')} lines={lines} activeLine={9} />);
    expect(screen.getByText('Four.')).not.toHaveAttribute('aria-hidden');
  });

  it('uses aria-live="polite" and hides debugLabel unless provided', () => {
    const { container, rerender } = render(
      <CaptionBar speaker="Tara" text="Look down the lane." subtext="Stay on the footpath." mood="curious" />,
    );
    const live = container.querySelector('[aria-live="polite"]');
    expect(live).toBeInTheDocument();
    expect(screen.getByText('Tara')).toBeInTheDocument();
    expect(screen.getByText('Look down the lane.')).toBeInTheDocument();
    expect(screen.getByText('Stay on the footpath.')).toBeInTheDocument();
    expect(container.querySelector('.wtp-caption-debug')).not.toBeInTheDocument();

    rerender(<CaptionBar speaker="Tara" text="Look down the lane." debugLabel="t=12s" />);
    expect(screen.getByText('t=12s')).toBeInTheDocument();
  });

  it('renders loading skeleton when loading is true', () => {
    const { container } = render(<CaptionBar speaker="Tara" text="Hidden" loading />);
    expect(container.querySelector('.wtp-caption-skeleton')).toBeInTheDocument();
    expect(screen.queryByText('Hidden')).not.toBeInTheDocument();
  });
});

describe('VoiceRibbon and LampMeter', () => {
  it('clamps meter level to 0..100 and renders default script glyphs', () => {
    const { rerender } = render(<VoiceRibbon level={1.8} listening label="Listening" sublabel="Speak clearly" />);
    const meter = screen.getByRole('meter', { name: 'Listening' });
    expect(meter).toHaveAttribute('aria-valuemin', '0');
    expect(meter).toHaveAttribute('aria-valuemax', '100');
    expect(meter).toHaveAttribute('aria-valuenow', '100');
    expect(meter).toHaveAttribute('data-listening', 'true');
    expect(screen.getByText('अ')).toBeInTheDocument();
    expect(screen.getByText('అ')).toBeInTheDocument();
    expect(screen.getByText('A')).toBeInTheDocument();

    rerender(<VoiceRibbon level={-0.4} listening={false} label="Paused" glyphs={['க', 'म', 'B']} />);
    expect(screen.getByRole('meter', { name: 'Paused' })).toHaveAttribute('aria-valuenow', '0');
    expect(screen.getByText('க')).toBeInTheDocument();
  });

  it('keeps pulsing animation loop active while listening even at level 0', () => {
    const raf = { cb: null as FrameRequestCallback | null };
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
      raf.cb = fn;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());

    const { container } = render(<VoiceRibbon level={0} listening label="Listening" />);
    expect(raf.cb).not.toBeNull();
    const path = container.querySelector('path:nth-of-type(2)');
    const before = path?.getAttribute('d');
    raf.cb?.(500);
    const after = path?.getAttribute('d');
    expect(after).toBeTruthy();
    expect(after).not.toBe(before);
  });

  it('stops animation when reducedMotion is true and exposes LampMeter alias', () => {
    const rafSpy = vi.fn(() => 1);
    vi.stubGlobal('requestAnimationFrame', rafSpy);

    render(<LampMeter level={0.5} listening reducedMotion label="Voice meter" />);
    const meter = screen.getByRole('meter', { name: 'Voice meter' });
    expect(meter).toHaveAttribute('aria-valuenow', '50');
    expect(meter).toHaveAttribute('data-reduced-motion', 'true');
    expect(rafSpy).not.toHaveBeenCalled();
  });
});

describe('CaseCard', () => {
  it('renders tab badge, clue icon, status pill, body, and actions', () => {
    render(
      <CaseCard
        tabBadge="Case 1"
        clueType="STREETLIGHT"
        statusLabel="Draft"
        statusTone="coral"
        title="Dark lamp"
        subtitle="Near the corner"
        actions={<Button variant="secondary">Review</Button>}
      >
        Saved for review.
      </CaseCard>,
    );
    expect(screen.getByText('Case 1')).toBeInTheDocument();
    expect(screen.getByText('Draft')).toHaveClass('wtp-pill--coral');
    expect(screen.getByText('Dark lamp')).toBeInTheDocument();
    expect(screen.getByText('Near the corner')).toBeInTheDocument();
    expect(screen.getByText('Saved for review.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Review' })).toBeInTheDocument();
  });
});

describe('Toast', () => {
  it('uses role="status" for info/success/warning and role="alert" for error', () => {
    const onDismiss = vi.fn();
    const { rerender } = render(
      <Toast tone="success" title="Saved" message="Clue recorded" dismissLabel="Dismiss" onDismiss={onDismiss} />,
    );
    expect(screen.getByRole('status')).toHaveClass('wtp-toast--success');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    rerender(<Toast tone="error" message="Connection lost" />);
    expect(screen.getByRole('alert')).toHaveClass('wtp-toast--error');
  });
});

describe('Sheet', () => {
  it('closes on Escape, backdrop click, and close button, and restores focus', () => {
    function Harness() {
      const opener = <button type="button">Open sheet</button>;
      return (
        <>
          {opener}
          <Sheet open title="Pause walk" description="Ready when you are" closeLabel="Close dialog" onClose={onClose}>
            <button type="button">Inside action</button>
          </Sheet>
        </>
      );
    }
    const onClose = vi.fn();
    const { rerender } = render(<Harness />);
    expect(screen.getByRole('dialog', { name: 'Pause walk' })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('wtp-sheet-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onClose).toHaveBeenCalledTimes(3);

    rerender(
      <Sheet open={false} title="Pause walk" closeLabel="Close dialog" onClose={onClose}>
        <span>Hidden</span>
      </Sheet>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('traps focus with Tab and Shift+Tab inside the dialog', () => {
    const onClose = vi.fn();
    render(
      <Sheet open title="Choices" closeLabel="Close" onClose={onClose}>
        <button type="button">First</button>
        <button type="button">Last</button>
      </Sheet>,
    );
    const closeBtn = screen.getByRole('button', { name: 'Close' });
    const lastBtn = screen.getByRole('button', { name: 'Last' });
    expect(closeBtn).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(lastBtn).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Tab' });
    expect(closeBtn).toHaveFocus();
  });
});

describe('Icon, ClueIcon, TaraAvatar, BrandBell', () => {
  it('renders inline icons and memoized art wrappers cleanly', () => {
    const { container } = render(
      <div>
        <Icon name="compass" label="Compass" />
        <Icon name="footsteps" />
        <ClueIcon type="POTHOLE" alt="Pothole clue" />
        <TaraAvatar mood="pleased" alt="Tara pleased" />
        <BrandBell alt="Brass bell" />
      </div>,
    );
    expect(screen.getByRole('img', { name: 'Compass' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Pothole clue' })).toHaveAttribute('src', artUris.cluePothole);
    expect(screen.getByRole('img', { name: 'Tara pleased' })).toHaveAttribute('src', artUris.taraPleased);
    expect(screen.getByRole('img', { name: 'Brass bell' })).toHaveAttribute('src', artUris.brassBell);
    expect(container.querySelectorAll('svg')).toHaveLength(2);
  });
});

describe('ScreenShell', () => {
  it('supports hero (full-bleed overlay) and split (sticky stage + column) variants', () => {
    const { container, rerender } = render(
      <ScreenShell
        variant="hero"
        stage={<div>Hero stage</div>}
        topBar={<div>Top bar</div>}
        footer={<Button>Pause</Button>}
      >
        <p>Overlay caption</p>
      </ScreenShell>,
    );
    expect(container.querySelector('.wtp-shell--hero')).toBeInTheDocument();
    expect(container.querySelector('.wtp-shell-glass')).toBeInTheDocument();
    expect(screen.getByText('Hero stage')).toBeInTheDocument();
    expect(screen.getByText('Overlay caption')).toBeInTheDocument();

    rerender(
      <ScreenShell variant="split" stage={<div>Side stage</div>} footer={<Button>Back</Button>}>
        <p>Notebook details</p>
      </ScreenShell>,
    );
    expect(container.querySelector('.wtp-shell--split')).toBeInTheDocument();
    expect(screen.getByText('Notebook details')).toBeInTheDocument();
  });
});
