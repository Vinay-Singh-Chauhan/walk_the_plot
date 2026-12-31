import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createTranslator } from '../../i18n/index.ts';
import { WelcomeScreen, type WelcomeScreenProps } from './WelcomeScreen.tsx';

const en = createTranslator('en');

function setup(overrides: Partial<WelcomeScreenProps> = {}) {
  const props = { t: en, onStartWalk: vi.fn(), onStartDemo: vi.fn(), ...overrides };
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

  it('offers a free walk and the walker’s record only when asked to', () => {
    const onFreeWalk = vi.fn();
    const onOpenProfile = vi.fn();
    setup({ onFreeWalk, onOpenProfile });
    fireEvent.click(button(en('habits.freeWalk')));
    fireEvent.click(button(en('habits.profile')));
    expect(onFreeWalk).toHaveBeenCalledTimes(1);
    expect(onOpenProfile).toHaveBeenCalledTimes(1);
  });

  it('hides the free walk and record when they are not wired', () => {
    setup();
    expect(screen.queryByRole('button', { name: en('habits.freeWalk') })).toBeNull();
  });

  it('links to the privacy policy and the terms', () => {
    setup();
    expect(screen.getByText(en('welcome.consent'))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about.html');
    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy.html');
    expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms.html');
  });

  it('shows the language and case controls, and how it works only when asked to', () => {
    setup({ languageControl: <button>lang</button>, caseControl: <button>case</button>, showPromise: false });
    expect(button('lang')).toBeInTheDocument();
    expect(button('case')).toBeInTheDocument();
    expect(screen.queryByText(en('welcome.promise'))).toBeNull();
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
