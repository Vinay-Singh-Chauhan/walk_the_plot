import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createTranslator, type ClueKey } from '../../i18n/index.ts';
import { TapAnswerScreen, type TapAnswerReason } from './TapAnswerScreen.tsx';

describe('TapAnswerScreen', () => {
  const en = createTranslator('en');
  const hi = createTranslator('hi');

  it('renders all 4 ClueKey choices in a group and invokes onSelect with the chosen key', () => {
    const onSelect = vi.fn();
    render(<TapAnswerScreen t={en} reason="UNCLEAR" onSelect={onSelect} />);

    const keys: readonly ClueKey[] = ['POTHOLE', 'GARBAGE', 'STREETLIGHT', 'CLEAR'];
    for (const key of keys) {
      const btn = screen.getByRole('button', { name: new RegExp(en(`clues.label.${key}`)) });
      expect(btn).toBeInTheDocument();
      fireEvent.click(btn);
      expect(onSelect).toHaveBeenLastCalledWith(key);
    }
    expect(onSelect).toHaveBeenCalledTimes(4);
  });

  it('explains every fallback reason cleanly through i18n', () => {
    const reasons: ReadonlyArray<[TapAnswerReason, string]> = [
      ['UNCLEAR', en('tapAnswer.fallbackReasonUnclear')],
      ['NEEDS_TAP', en('tapAnswer.subtitle')],
      ['TIMEOUT', en('tapAnswer.fallbackReasonTimeout')],
      ['MIC_DENIED', en('tapAnswer.fallbackReasonDenied')],
      ['OFFLINE', en('tapAnswer.fallbackReasonOffline')],
    ];

    const { rerender } = render(<TapAnswerScreen t={en} reason="UNCLEAR" onSelect={vi.fn()} />);

    for (const [reason, expected] of reasons) {
      rerender(<TapAnswerScreen t={en} reason={reason} onSelect={vi.fn()} />);
      expect(screen.getByText(expected)).toBeInTheDocument();
    }
  });

  it('shows offline banner when reason is OFFLINE and disables choices while submitting', () => {
    const onSelect = vi.fn();
    const { rerender } = render(<TapAnswerScreen t={en} reason="OFFLINE" onSelect={onSelect} />);

    expect(screen.getByText(en('offline.bannerTitle'))).toBeInTheDocument();

    rerender(<TapAnswerScreen t={en} submitting selectedChoice="STREETLIGHT" onSelect={onSelect} />);
    const buttons = screen.getAllByRole('button');
    for (const btn of buttons) {
      expect(btn).toBeDisabled();
    }
    expect(screen.getByText(en('common.loading'))).toBeInTheDocument();
    expect(screen.getByText(en('thinking.savingReport'))).toBeInTheDocument();
  });

  it('renders Pause, End, and localized Hindi labels cleanly', () => {
    const onPause = vi.fn();
    const onEnd = vi.fn();

    render(<TapAnswerScreen t={hi} reason="MIC_DENIED" onSelect={vi.fn()} onPause={onPause} onEnd={onEnd} />);

    expect(screen.getByText(hi('tapAnswer.fallbackReasonDenied'))).toBeInTheDocument();
    expect(screen.getByText(hi('clues.label.POTHOLE'))).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: hi('walk.controls.pause') }));
    fireEvent.click(screen.getByRole('button', { name: hi('walk.controls.end') }));
    expect(onPause).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('uses only --wtp-* tokens with no raw hex literals in CSS', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/screens/tap-answer/tap-answer.css'), 'utf8');
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
