import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTranslator } from '../../i18n/index.ts';
import { ClueFoundScreen } from './ClueFoundScreen.tsx';

afterEach(() => {
  delete document.documentElement.dataset.reducedMotion;
  vi.restoreAllMocks();
});

describe('ClueFoundScreen', () => {
  const en = createTranslator('en');
  const hi = createTranslator('hi');

  it('highlights the dark lamp on STREETLIGHT clues, vibrates once, and continues walking', () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    const onContinue = vi.fn();

    render(<ClueFoundScreen t={en} clueKey="STREETLIGHT" onContinue={onContinue} />);

    const street = document.querySelector('.wtp-street');
    expect(street).toHaveAttribute('data-dark-lamp', 'true');
    expect(street).toHaveAttribute('data-clue-type', 'STREETLIGHT');
    expect(screen.getByRole('heading', { name: en('clues.label.STREETLIGHT') })).toBeInTheDocument();
    expect(screen.getByText(en('clues.lines.STREETLIGHT'))).toBeInTheDocument();
    expect(screen.getByText(en('clueFound.savedLocally'))).toBeInTheDocument();
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith(40);

    fireEvent.click(screen.getByRole('button', { name: en('clueFound.continueAction') }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('opens a pothole on the road, with the wheel track through it, when the walker names one', () => {
    const { unmount } = render(<ClueFoundScreen t={en} clueKey="POTHOLE" onContinue={vi.fn()} />);
    expect(document.querySelector('.wtp-street')).toHaveAttribute('data-pothole', 'true');
    expect(document.querySelector('[data-road-mark="pothole"]')).toBeInTheDocument();
    expect(document.querySelector('[data-road-mark="wheel-track"]')).toBeInTheDocument();
    unmount();

    render(<ClueFoundScreen t={en} clueKey="STREETLIGHT" onContinue={vi.fn()} />);
    expect(document.querySelector('[data-road-mark]')).toBeNull();
  });

  it('skips vibration when reduced motion is enabled', () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    document.documentElement.dataset.reducedMotion = 'true';

    render(<ClueFoundScreen t={en} clueKey="POTHOLE" onContinue={vi.fn()} />);

    expect(vibrate).not.toHaveBeenCalled();
  });

  it('shows multi-finding draft count and desk-demo side-by-side comparison slot', () => {
    render(
      <ClueFoundScreen
        t={en}
        clueKey="POTHOLE"
        findings={['POTHOLE', 'STREETLIGHT']}
        draftsSavedCount={2}
        sideBySide={{
          transcript: 'Big pothole and dark lamp',
          clueKey: 'POTHOLE',
          reportTypes: ['POTHOLE', 'STREETLIGHT'],
          isDemo: true,
        }}
        onContinue={vi.fn()}
      />,
    );

    expect(screen.getByText(en('clueFound.multipleSaved', { count: 2 }))).toBeInTheDocument();
    expect(screen.getByText(en('clues.multipleIntro'))).toBeInTheDocument();
    expect(screen.getByText(en('demo.sideBySideTitle'))).toBeInTheDocument();
    expect(screen.getByText('Big pothole and dark lamp')).toBeInTheDocument();
    expect(screen.getByText(en('review.demoBadge'))).toBeInTheDocument();
    expect(screen.getByText(en('demo.notOnPublicMap'))).toBeInTheDocument();

    // Secondary finding is STREETLIGHT so street lamp darkens too.
    expect(document.querySelector('.wtp-street')).toHaveAttribute('data-dark-lamp', 'true');
  });

  it('explains that no report draft is created for CLEAR answers', () => {
    render(<ClueFoundScreen t={hi} clueKey="CLEAR" draftsSavedCount={0} onContinue={vi.fn()} />);

    expect(screen.getByText(hi('clueFound.noReportCreated'))).toBeInTheDocument();
    expect(screen.getByText(hi('clues.lines.CLEAR'))).toBeInTheDocument();
    expect(document.querySelector('.wtp-street')).toHaveAttribute('data-dark-lamp', 'false');
  });

  it('swallows vibration errors safely and avoids raw hex literals in CSS', () => {
    Object.defineProperty(navigator, 'vibrate', {
      value: () => {
        throw new Error('blocked');
      },
      configurable: true,
    });

    expect(() => render(<ClueFoundScreen t={en} clueKey="GARBAGE" onContinue={vi.fn()} />)).not.toThrow();

    const css = readFileSync(resolve(process.cwd(), 'src/screens/clue/clue.css'), 'utf8');
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
