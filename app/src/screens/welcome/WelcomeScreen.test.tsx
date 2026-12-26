import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createTranslator } from '../../i18n/index.ts';
import { WelcomeScreen, type WelcomeScreenProps } from './WelcomeScreen.tsx';

const en = createTranslator('en');

function setup(overrides: Partial<WelcomeScreenProps> = {}) {
  const props = { t: en, onSelectLocale: vi.fn(), onStartWalk: vi.fn(), onStartDemo: vi.fn(), ...overrides };
  render(<WelcomeScreen {...props} />);
  return props;
}

const button = (name: string) => screen.getByRole('button', { name });

describe('WelcomeScreen', () => {
  it('starts a walk or the desk demo', () => {
    const props = setup();
    fireEvent.click(button(en('welcome.startWalking')));
    fireEvent.click(button(en('welcome.tryAtDesk')));
    expect(props.onStartWalk).toHaveBeenCalledTimes(1);
    expect(props.onStartDemo).toHaveBeenCalledTimes(1);
  });

  it('hands back the full locale, so the walk can send its BCP 47 tag', () => {
    const props = setup();
    expect(button('English')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: /हिन्दी/ }));
    expect(props.onSelectLocale).toHaveBeenCalledWith(expect.objectContaining({ code: 'hi', bcp47: 'hi-IN' }));
  });

  it('offers resume and start fresh when a walk was interrupted', () => {
    const onResumeWalk = vi.fn();
    const onDiscardResume = vi.fn();
    setup({ resumableWalk: { steps: 420 }, onResumeWalk, onDiscardResume });
    expect(screen.getByText(en('common.stepCount', { count: 420 }))).toBeInTheDocument();
    fireEvent.click(button(en('welcome.resumeAction')));
    fireEvent.click(button(en('welcome.startFresh')));
    expect(onResumeWalk).toHaveBeenCalledTimes(1);
    expect(onDiscardResume).toHaveBeenCalledTimes(1);
  });

  it('blocks a second start while loading', () => {
    const props = setup({ loading: true, loadingAction: 'walk' });
    fireEvent.click(button(en('welcome.tryAtDesk')));
    expect(props.onStartDemo).not.toHaveBeenCalled();
  });

  it('shows offline and error states with a retry', () => {
    const onRetry = vi.fn();
    setup({ offline: true, error: 'Could not start', onRetry });
    expect(screen.getByText(en('offline.bannerTitle'))).toBeInTheDocument();
    expect(screen.getByText('Could not start')).toBeInTheDocument();
    fireEvent.click(button(en('common.retry')));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
