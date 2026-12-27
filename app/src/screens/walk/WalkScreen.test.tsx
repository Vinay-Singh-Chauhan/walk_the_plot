import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createTranslator } from '../../i18n/index.ts';
import { WalkScreen, type WalkScreenProps } from './WalkScreen.tsx';

const en = createTranslator('en');

function setup(overrides: Partial<WalkScreenProps> = {}) {
  const props = {
    t: en,
    status: 'PLAYING' as const,
    captionText: 'The bell is missing.',
    onPause: vi.fn(),
    onResume: vi.fn(),
    onEnd: vi.fn(),
    ...overrides,
  };
  render(<WalkScreen {...props} />);
  return props;
}

const button = (name: string) => screen.getByRole('button', { name });

describe('WalkScreen', () => {
  it('keeps the screen calm while the story plays: the spoken line, where we are, Pause and End', () => {
    const props = setup({
      captionText: 'The bell is missing. Somebody took it at night.',
      captionLine: 1,
      steps: 420,
      cluesCount: 2,
      draftsCount: 1,
      activeTimeFormatted: '4:10',
      beatCurrent: 2,
      beatTotal: 7,
    });
    expect(screen.getByText('Somebody took it at night.')).toBeInTheDocument();
    // The line before stays in sight, softer and unread, like song lyrics.
    expect(screen.getByText('The bell is missing.')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('4:10')).toBeInTheDocument();
    expect(screen.getByText(en('walk.beatProgress', { current: 2, total: 7 }))).toBeInTheDocument();
    expect(screen.queryByText(en('walk.stepsValue', { count: 420 }))).toBeNull();
    expect(screen.queryByText(en('walk.cluesFound', { count: 2 }))).toBeNull();
    fireEvent.click(button(en('walk.controls.pause')));
    expect(props.onPause).toHaveBeenCalledTimes(1);
    fireEvent.click(button(en('walk.controls.end')));
    expect(props.onEnd).toHaveBeenCalledTimes(1);
  });

  it('offers End from the pause sheet and whenever the story is not playing', () => {
    const paused = setup({ status: 'PAUSED' });
    fireEvent.click(button(en('paused.endAction')));
    expect(paused.onEnd).toHaveBeenCalledTimes(1);
    cleanup();
    const stopped = setup({ status: 'STOPPED' });
    fireEvent.click(button(en('walk.controls.end')));
    expect(stopped.onEnd).toHaveBeenCalledTimes(1);
  });

  it('asks why the walker stopped, and resumes on tap', () => {
    const props = setup({ status: 'STOPPED' });
    expect(screen.getByText(en('stopped.prompt'))).toBeInTheDocument();
    fireEvent.click(button(en('stopped.resumeAction')));
    expect(props.onResume).toHaveBeenCalledTimes(1);
  });

  it('drives the Walk/Stop switch in desk mode', () => {
    const onToggleWalking = vi.fn();
    setup({ deskMode: true, onToggleWalking });
    expect(button(en('walk.controls.walkSwitch'))).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button(en('walk.controls.stopSwitch')));
    expect(onToggleWalking).toHaveBeenCalledWith(false);
  });

  it('confirms before ending when asked to', () => {
    const props = setup({ confirmEnd: true, status: 'ASKING' });
    fireEvent.click(button(en('walk.controls.end')));
    expect(props.onEnd).not.toHaveBeenCalled();
    fireEvent.click(button(en('walk.endConfirmAction')));
    expect(props.onEnd).toHaveBeenCalledTimes(1);
  });

  it('says how many answers are waiting while offline', () => {
    setup({ offline: true, queuedCount: 2 });
    expect(screen.getByText(en('offline.queuedCount', { count: 2 }))).toBeInTheDocument();
  });
});
