import type { ReactElement } from 'react';
import type { ClueKey, MessageKey, Translator } from '../../i18n/index.ts';
import { Button, ClueIcon, Icon, ScreenShell, Street, Toast, useReducedMotion } from '../../ui/index.ts';
import './tap-answer.css';

export type TapAnswerReason = 'UNCLEAR' | 'NEEDS_TAP' | 'TIMEOUT' | 'MIC_DENIED' | 'OFFLINE' | 'CAP';

export interface TapAnswerScreenProps {
  t: Translator;
  reason?: TapAnswerReason;
  submitting?: boolean;
  selectedChoice?: ClueKey | null;
  errorMessage?: string;
  isOffline?: boolean;
  paused?: boolean;
  reducedMotion?: boolean;
  streetAriaLabel?: string;
  onSelect: (choice: ClueKey) => void;
  onPause?: () => void;
  onResume?: () => void;
  onEnd?: () => void;
}

const CLUE_CHOICES: readonly ClueKey[] = ['POTHOLE', 'GARBAGE', 'STREETLIGHT', 'CLEAR'];

const REASON_KEYS: Readonly<Record<TapAnswerReason, MessageKey>> = {
  UNCLEAR: 'tapAnswer.fallbackReasonUnclear',
  NEEDS_TAP: 'tapAnswer.subtitle',
  TIMEOUT: 'tapAnswer.fallbackReasonTimeout',
  MIC_DENIED: 'tapAnswer.fallbackReasonDenied',
  OFFLINE: 'tapAnswer.fallbackReasonOffline',
  CAP: 'tapAnswer.fallbackReasonCap',
};

const CLUE_LABEL_KEYS: Readonly<Record<ClueKey, MessageKey>> = {
  POTHOLE: 'clues.label.POTHOLE',
  GARBAGE: 'clues.label.GARBAGE',
  STREETLIGHT: 'clues.label.STREETLIGHT',
  CLEAR: 'clues.label.CLEAR',
};

const CLUE_HINT_KEYS: Readonly<Record<ClueKey, MessageKey>> = {
  POTHOLE: 'tapAnswer.choices.POTHOLE.hint',
  GARBAGE: 'tapAnswer.choices.GARBAGE.hint',
  STREETLIGHT: 'tapAnswer.choices.STREETLIGHT.hint',
  CLEAR: 'tapAnswer.choices.CLEAR.hint',
};

export function TapAnswerScreen({
  t,
  reason = 'NEEDS_TAP',
  submitting = false,
  selectedChoice = null,
  errorMessage,
  isOffline = false,
  paused = false,
  reducedMotion,
  streetAriaLabel,
  onSelect,
  onPause,
  onResume,
  onEnd,
}: TapAnswerScreenProps): ReactElement {
  const isReduced = useReducedMotion(reducedMotion);
  const showOfflineBanner = isOffline || reason === 'OFFLINE';
  const reasonText = t(REASON_KEYS[reason]);

  const topBar = (
    <div className="wtp-tap-topbar">
      <div className="wtp-tap-status-pill" role="status" aria-live="polite">
        <Icon name={reason === 'MIC_DENIED' ? 'mic-off' : 'compass'} size={16} />
        <span>{paused ? t('walk.statusPaused') : t('walk.statusTap')}</span>
      </div>

      {onPause || onResume || onEnd ? (
        <div className="wtp-tap-controls">
          {paused && onResume ? (
            <Button
              variant="secondary"
              className="wtp-tap-control-btn"
              onClick={onResume}
              icon={<Icon name="play" size={18} />}
              aria-label={t('walk.controls.resume')}
            >
              {t('walk.controls.resume')}
            </Button>
          ) : onPause ? (
            <Button
              variant="secondary"
              className="wtp-tap-control-btn"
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
              className="wtp-tap-control-btn"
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
          taraMood="listening"
          dim
          reducedMotion={isReduced}
          ariaLabel={streetAriaLabel ?? t('walk.title')}
        />
      }
      topBar={topBar}
      glassDock
    >
      <div className="wtp-tap-dock" aria-busy={submitting || undefined} data-reason={reason}>
        {showOfflineBanner ? (
          <Toast tone="warning" title={t('offline.bannerTitle')} message={t('offline.usingTapsOnly')} />
        ) : null}

        {errorMessage ? <Toast tone="error" message={errorMessage} /> : null}

        <header className="wtp-tap-header">
          <h1 className="wtp-tap-title">{t('tapAnswer.title')}</h1>
          <p className="wtp-tap-reason">{reasonText}</p>
        </header>

        <div className="wtp-tap-grid" role="group" aria-label={t('tapAnswer.title')}>
          {CLUE_CHOICES.map((choice) => {
            const isSelected = selectedChoice === choice;
            const isLoadingThis = submitting && isSelected;
            const label = t(CLUE_LABEL_KEYS[choice]);
            const hint = t(CLUE_HINT_KEYS[choice]);
            const classes = [
              'wtp-tap-choice',
              choice === 'CLEAR' ? 'wtp-tap-choice--clear' : '',
              isSelected ? 'wtp-tap-choice--selected' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <button
                key={choice}
                type="button"
                className={classes}
                disabled={submitting || paused}
                aria-pressed={isSelected || undefined}
                aria-busy={isLoadingThis || undefined}
                data-clue-choice={choice}
                onClick={() => onSelect(choice)}
              >
                {isLoadingThis ? (
                  <span className="wtp-tap-choice-spinner" aria-hidden="true" />
                ) : (
                  <ClueIcon type={choice} size={42} />
                )}
                <span className="wtp-tap-choice-label">{isLoadingThis ? t('common.loading') : label}</span>
                <span className="wtp-tap-choice-hint">{hint}</span>
              </button>
            );
          })}
        </div>

        <p className="wtp-tap-note">{submitting ? t('thinking.savingReport') : t('tapAnswer.skipVoiceHint')}</p>
      </div>
    </ScreenShell>
  );
}

export default TapAnswerScreen;
