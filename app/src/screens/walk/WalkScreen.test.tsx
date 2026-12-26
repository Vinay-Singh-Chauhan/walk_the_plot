import { fireEvent, render, screen } from '@testing-library/react';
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
  it('shows the caption and always offers Pause and End', () => {
    const props = setup();
    expect(screen.getByText('The bell is missing.')).toBeInTheDocument();
    fireEvent.click(button(en('walk.controls.pause')));
    fireEvent.click(button(en('walk.controls.end')));
    expect(props.onPause).toHaveBeenCalledTimes(1);
    expect(props.onEnd).toHaveBeenCalledTimes(1);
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
    const props = setup({ confirmEnd: true });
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
