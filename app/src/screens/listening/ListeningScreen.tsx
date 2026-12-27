import type { ReactElement } from 'react';
import type { MessageKey, Translator } from '../../i18n/index.ts';
import {
  Button,
  CaptionBar,
  Icon,
  ScreenShell,
  Street,
  TaraAvatar,
  Toast,
  VoiceRibbon,
  useReducedMotion,
} from '../../ui/index.ts';
import './listening.css';

export type ListeningMode = 'listening' | 'thinking';
export type ThinkingStage = 'picking' | 'saving';

export interface ListeningScreenProps {
  mode: ListeningMode;
  t: Translator;
  voiceLevel?: number;
  secondsRemaining?: number;
  maxDurationSeconds?: number;
  captionText?: string;
  fillerIndex?: number;
  thinkingStage?: ThinkingStage;
  isSlow?: boolean;
  isRetry?: boolean;
  isOffline?: boolean;
  errorMessage?: string;
  voiceLimitReached?: number;
  glyphs?: readonly [string, string, string];
  paused?: boolean;
  reducedMotion?: boolean;
  streetAriaLabel?: string;
  /** Desk demo: a recorded sample answers, not the microphone. The screen says so. */
  sample?: boolean;
  onDone?: () => void;
  onUseTap: () => void;
  onRetry?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onEnd?: () => void;
}

const FILLER_KEYS: readonly MessageKey[] = [
  'thinking.filler1',
  'thinking.filler2',
  'thinking.filler3',
  'thinking.filler4',
];

function getFillerKey(index: number | undefined): MessageKey {
  const safe = typeof index === 'number' && Number.isFinite(index) ? Math.abs(Math.floor(index)) : 0;
  return FILLER_KEYS[safe % FILLER_KEYS.length];
}

export function ListeningScreen({
  mode,
  t,
  voiceLevel = 0,
  secondsRemaining,
  maxDurationSeconds,
  captionText,
  fillerIndex = 0,
  thinkingStage = 'picking',
  isSlow = false,
  isRetry = false,
  isOffline = false,
  errorMessage,
  voiceLimitReached,
  glyphs,
  paused = false,
  reducedMotion,
  streetAriaLabel,
  sample = false,
  onDone,
  onUseTap,
  onRetry,
  onPause,
  onResume,
  onEnd,
}: ListeningScreenProps): ReactElement {
  const isReduced = useReducedMotion(reducedMotion);
  const isThinking = mode === 'thinking';
  const showFallbackOnly = isOffline || Boolean(errorMessage) || voiceLimitReached !== undefined;
  const ribbonActive = !isThinking && !paused && !showFallbackOnly;

  const statusText = paused
    ? t('walk.statusPaused')
    : isThinking
      ? t('walk.statusThinking')
      : sample
        ? t('listening.sampleStatus')
        : t('walk.statusListening');

  const timerText =
    typeof secondsRemaining === 'number' && Number.isFinite(secondsRemaining)
      ? t('listening.timerRemaining', { seconds: Math.max(0, Math.ceil(secondsRemaining)) })
      : typeof maxDurationSeconds === 'number' && Number.isFinite(maxDurationSeconds)
        ? t('listening.maxDuration', { seconds: Math.max(1, Math.round(maxDurationSeconds)) })
        : undefined;

  const fillerText = captionText ?? t(getFillerKey(fillerIndex));

  const topBar = (
    <div className="wtp-listening-topbar">
      <div className="wtp-listening-status-pill" role="status" aria-live="polite">
        <span
          className={[
            'wtp-listening-status-dot',
            isThinking ? 'wtp-listening-status-dot--thinking' : '',
            paused ? 'wtp-listening-status-dot--paused' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-hidden="true"
        />
        <span className="wtp-listening-status-label">{statusText}</span>
      </div>

      {onPause || onResume || onEnd ? (
        <div className="wtp-listening-controls">
          {paused && onResume ? (
            <Button
              variant="secondary"
              className="wtp-listening-control-btn"
              onClick={onResume}
              icon={<Icon name="play" size={18} />}
              aria-label={t('walk.controls.resume')}
            >
              {t('walk.controls.resume')}
            </Button>
          ) : onPause ? (
            <Button
              variant="secondary"
              className="wtp-listening-control-btn"
              onClick={onPause}
              icon={<Icon name="pause" size={18} />}
              aria-label={t('walk.controls.pause')}
            >
              {t('walk.controls.pause')}
            </Button>
          ) : null}
          {onEnd ? (
            <Button
              variant="secondary"
              className="wtp-listening-control-btn"
              onClick={onEnd}
              aria-label={t('walk.controls.end')}
            >
              {t('walk.controls.end')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  return (
    <ScreenShell
      variant="hero"
      stage={
        <Street
          walking={false}
          taraMood={isThinking ? 'thinking' : 'listening'}
          dim
          reducedMotion={isReduced}
          ariaLabel={streetAriaLabel ?? t('walk.title')}
        />
      }
      topBar={topBar}
      glassDock
    >
      <div className="wtp-listening-dock" data-mode={mode} data-reduced-motion={isReduced ? 'true' : 'false'}>
        {isOffline ? (
          <Toast tone="warning" title={t('offline.bannerTitle')} message={t('offline.usingTapsOnly')} />
        ) : null}

        {errorMessage ? <Toast tone="error" message={errorMessage} /> : null}

        {voiceLimitReached !== undefined ? (
          <Toast tone="info" message={t('listening.voiceLimitReached', { count: voiceLimitReached })} />
        ) : null}

        {isRetry && !isThinking && !showFallbackOnly ? (
          <Toast tone="warning" title={t('listening.retryTitle')} message={t('listening.retryHint')} />
        ) : null}

        {isThinking ? (
          <>
            <CaptionBar speaker={t('walk.taraLabel')} mood="thinking" text={fillerText} />

            <section className="wtp-thinking-card" aria-live="polite" aria-busy={!paused && !showFallbackOnly}>
              <div className="wtp-thinking-avatar-wrap">
                <TaraAvatar mood="thinking" size={64} />
              </div>

              <div className="wtp-thinking-dots" aria-hidden="true">
                <span className="wtp-thinking-dot" />
                <span className="wtp-thinking-dot" />
                <span className="wtp-thinking-dot" />
              </div>

              <h1 className="wtp-thinking-title">{t('thinking.title')}</h1>
              <p className="wtp-thinking-subtitle">{t('thinking.subtitle')}</p>

              <p className="wtp-thinking-stage">
                {thinkingStage === 'saving' ? t('thinking.savingReport') : t('thinking.pickingClue')}
              </p>

              {isSlow ? <p className="wtp-thinking-slow">{t('thinking.slowNotice')}</p> : null}
            </section>

            <div className="wtp-listening-actions">
              {errorMessage && onRetry ? (
                <Button variant="secondary" fullWidth onClick={onRetry}>
                  {t('common.retry')}
                </Button>
              ) : null}
              <Button variant={showFallbackOnly ? 'primary' : 'secondary'} fullWidth onClick={onUseTap}>
                {t('thinking.switchToTap')}
              </Button>
            </div>
          </>
        ) : (
          <>
            <CaptionBar
              speaker={t('walk.taraLabel')}
              mood="listening"
              text={captionText ?? (sample ? t('listening.sampleStatus') : t('listening.noSpeechYet'))}
              subtext={!showFallbackOnly ? undefined : t('tapAnswer.skipVoiceHint')}
            />

            <VoiceRibbon
              level={showFallbackOnly ? 0 : voiceLevel}
              listening={ribbonActive}
              glyphs={glyphs}
              reducedMotion={isReduced}
              label={sample ? t('listening.sampleStatus') : t('listening.speakNow')}
              sublabel={showFallbackOnly ? undefined : sample ? t('listening.sampleHint') : t('listening.hint')}
              ariaLabel={t('listening.scriptGlyphsLabel')}
              action={
                timerText && !showFallbackOnly ? (
                  <div className="wtp-listening-meta">
                    <span className="wtp-listening-timer" aria-live="off">
                      <Icon name={sample ? 'volume' : 'mic'} size={14} />
                      <span>{timerText}</span>
                    </span>
                    {sample ? null : <span className="wtp-listening-hint">{t('listening.micActive')}</span>}
                  </div>
                ) : undefined
              }
            />

            <div className="wtp-listening-actions">
              {!showFallbackOnly && !sample && onDone ? (
                <Button
                  variant="primary"
                  fullWidth
                  onClick={onDone}
                  icon={<Icon name="check" size={20} />}
                  disabled={paused}
                >
                  {t('listening.tapToFinish')}
                </Button>
              ) : null}

              {errorMessage && onRetry ? (
                <Button variant="secondary" fullWidth onClick={onRetry}>
                  {t('common.retry')}
                </Button>
              ) : null}

              <Button
                variant={showFallbackOnly ? 'primary' : 'secondary'}
                fullWidth
                onClick={onUseTap}
                icon={showFallbackOnly ? <Icon name="mic-off" size={20} /> : undefined}
              >
                {t('listening.cancelToTap')}
              </Button>
            </div>
          </>
        )}
      </div>
    </ScreenShell>
  );
}

export default ListeningScreen;
