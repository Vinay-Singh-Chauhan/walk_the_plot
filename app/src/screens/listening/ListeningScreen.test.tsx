import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTranslator } from '../../i18n/index.ts';
import { ListeningScreen } from './ListeningScreen.tsx';

afterEach(() => {
  delete document.documentElement.dataset.reducedMotion;
  vi.restoreAllMocks();
});

describe('ListeningScreen', () => {
  const en = createTranslator('en');
  const hi = createTranslator('hi');

  it('renders hero street, VoiceRibbon, caption, timer, and 56px actions in listening mode', () => {
    const onDone = vi.fn();
    const onUseTap = vi.fn();
    const onPause = vi.fn();
    const onEnd = vi.fn();

    render(
      <ListeningScreen
        mode="listening"
        t={en}
        voiceLevel={0.42}
        secondsRemaining={9}
        glyphs={['A', 'B', 'C']}
        onDone={onDone}
        onUseTap={onUseTap}
        onPause={onPause}
        onEnd={onEnd}
      />,
    );

    const ribbon = screen.getByRole('meter', { name: en('listening.scriptGlyphsLabel') });
    expect(ribbon).toHaveAttribute('data-listening', 'true');
    expect(ribbon).toHaveAttribute('aria-valuenow', '42');
    expect(screen.getByText(en('listening.speakNow'))).toBeInTheDocument();
    expect(screen.getByText(en('listening.timerRemaining', { seconds: 9 }))).toBeInTheDocument();
    expect(screen.getByText('A')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: en('listening.tapToFinish') }));
    expect(onDone).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: en('listening.cancelToTap') }));
    expect(onUseTap).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: en('walk.controls.pause') }));
    expect(onPause).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: en('walk.controls.end') }));
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('says honestly when the desk demo plays a recorded sample instead of the microphone', () => {
    const onUseTap = vi.fn();
    render(
      <ListeningScreen mode="listening" t={en} sample secondsRemaining={9} onDone={vi.fn()} onUseTap={onUseTap} />,
    );
    expect(screen.getByRole('status')).toHaveTextContent(en('listening.sampleStatus'));
    expect(screen.getByText(en('listening.sampleHint'))).toBeInTheDocument();
    expect(screen.queryByText(en('listening.micActive'))).toBeNull();
    expect(screen.queryByText(en('listening.noSpeechYet'))).toBeNull();
    expect(screen.queryByText(en('walk.statusListening'))).toBeNull();
    expect(screen.queryByRole('button', { name: en('listening.tapToFinish') })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: en('listening.cancelToTap') }));
    expect(onUseTap).toHaveBeenCalledTimes(1);
  });

  it('keeps VoiceRibbon actively pulsing even at level 0', () => {
    render(<ListeningScreen mode="listening" t={en} voiceLevel={0} onDone={vi.fn()} onUseTap={vi.fn()} />);

    const ribbon = screen.getByRole('meter');
    expect(ribbon).toHaveAttribute('data-listening', 'true');
    expect(ribbon).toHaveAttribute('aria-valuenow', '0');
  });

  it('renders thinking mode with calm card, filler caption, stage note, and slow hint', () => {
    const onUseTap = vi.fn();

    render(
      <ListeningScreen mode="thinking" t={en} fillerIndex={2} thinkingStage="saving" isSlow onUseTap={onUseTap} />,
    );

    expect(screen.getByText(en('thinking.filler3'))).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: en('thinking.title') })).toBeInTheDocument();
    expect(screen.getByText(en('thinking.savingReport'))).toBeInTheDocument();
    expect(screen.getByText(en('thinking.slowNotice'))).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: en('thinking.switchToTap') }));
    expect(onUseTap).toHaveBeenCalledTimes(1);
  });

  it('renders offline and error states with fallback CTA to taps', () => {
    const onUseTap = vi.fn();
    const onRetry = vi.fn();

    const { rerender } = render(
      <ListeningScreen mode="listening" t={en} isOffline onDone={vi.fn()} onUseTap={onUseTap} />,
    );

    expect(screen.getByText(en('offline.bannerTitle'))).toBeInTheDocument();
    expect(screen.getByText(en('offline.usingTapsOnly'))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: en('listening.tapToFinish') })).not.toBeInTheDocument();

    rerender(
      <ListeningScreen
        mode="listening"
        t={en}
        errorMessage={en('errors.speechFailed')}
        onUseTap={onUseTap}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(en('errors.speechFailed'));
    fireEvent.click(screen.getByRole('button', { name: en('common.retry') }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('supports Hindi catalog cleanly without hardcoded English copy', () => {
    render(
      <ListeningScreen mode="listening" t={hi} isRetry secondsRemaining={5} onDone={vi.fn()} onUseTap={vi.fn()} />,
    );

    expect(screen.getByText(hi('listening.speakNow'))).toBeInTheDocument();
    expect(screen.getByText(hi('listening.retryTitle'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: hi('listening.tapToFinish') })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: hi('listening.cancelToTap') })).toBeInTheDocument();
  });

  it('respects reduced motion flag and avoids raw hex literals in CSS', () => {
    document.documentElement.dataset.reducedMotion = 'true';
    render(<ListeningScreen mode="listening" t={en} voiceLevel={0.5} onDone={vi.fn()} onUseTap={vi.fn()} />);

    expect(screen.getByRole('meter')).toHaveAttribute('data-reduced-motion', 'true');

    const css = readFileSync(resolve(process.cwd(), 'src/screens/listening/listening.css'), 'utf8');
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
