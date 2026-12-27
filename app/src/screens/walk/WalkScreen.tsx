import { useState, type ReactElement, type ReactNode } from 'react';
import type { Translator } from '../../i18n/index.ts';
import { splitCaption } from '../../story/index.ts';
import {
  BrandBell,
  Button,
  CaptionBar,
  CaseCard,
  Icon,
  ScreenShell,
  Sheet,
  Street,
  Toast,
  type ClueIconKey,
  type StatusTone,
  type TaraMood,
} from '../../ui/index.ts';
import './walk.css';

export type WalkScreenStatus =
  'READY' | 'PLAYING' | 'STOPPED' | 'ASKING' | 'LISTENING' | 'THINKING' | 'TAP_ANSWER' | 'PAUSED' | 'ENDING';

export interface WalkScreenProps {
  readonly t: Translator;
  readonly caseTitle?: string;
  readonly status: WalkScreenStatus;
  readonly captionText: string;
  /** The caption line being spoken, from 0. */
  readonly captionLine?: number;
  readonly speaker?: string;
  readonly captionSubtext?: string;
  readonly captionLoading?: boolean;
  readonly taraMood?: TaraMood;
  readonly walking?: boolean;
  readonly cadenceSpm?: number;
  readonly steps?: number;
  readonly activeTimeFormatted?: string;
  readonly beatCurrent?: number;
  readonly beatTotal?: number;
  readonly cluesCount?: number;
  readonly draftsCount?: number;
  readonly darkLamp?: boolean;
  readonly clueType?: ClueIconKey;
  readonly cluePillLabel?: string;
  readonly deskMode?: boolean;
  readonly onToggleWalking?: (walking: boolean) => void;
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onEnd: () => void;
  readonly onStart?: () => void;
  readonly onReplay?: () => void;
  readonly muted?: boolean;
  readonly onToggleMute?: () => void;
  readonly wakeLockActive?: boolean;
  /** The walk goes on with the screen off. */
  readonly screenOffWorks?: boolean;
  readonly offline?: boolean;
  readonly queuedCount?: number;
  readonly error?: string | null;
  readonly onRetry?: () => void;
  readonly onDismissError?: () => void;
  readonly interruptedByCall?: boolean;
  readonly stopPromptText?: string;
  readonly confirmEnd?: boolean;
  /** The button that changes the look of the app. */
  readonly themeControl?: ReactNode;
  readonly reducedMotion?: boolean;
  /** Debug label (e.g. timing readout) stays hidden unless explicitly passed. */
  readonly debugLabel?: string;
  readonly className?: string;
}

function defaultMoodForStatus(status: WalkScreenStatus): TaraMood {
  switch (status) {
    case 'LISTENING':
      return 'listening';
    case 'THINKING':
      return 'thinking';
    case 'ENDING':
      return 'pleased';
    default:
      return 'curious';
  }
}

function statusMeta(
  t: Translator,
  status: WalkScreenStatus,
  offline: boolean,
): { readonly label: string; readonly tone: StatusTone } {
  if (offline) {
    return { label: t('offline.bannerTitle'), tone: 'coral' };
  }
  switch (status) {
    case 'READY':
      return { label: t('walk.statusReady'), tone: 'lavender' };
    case 'PLAYING':
      return { label: t('walk.statusPlaying'), tone: 'sage' };
    case 'ASKING':
      return { label: t('walk.statusAsking'), tone: 'lavender' };
    case 'LISTENING':
      return { label: t('walk.statusListening'), tone: 'lavender' };
    case 'THINKING':
      return { label: t('walk.statusThinking'), tone: 'orange' };
    case 'TAP_ANSWER':
      return { label: t('walk.statusTap'), tone: 'orange' };
    case 'STOPPED':
      return { label: t('walk.statusStopped'), tone: 'orange' };
    case 'PAUSED':
      return { label: t('walk.statusPaused'), tone: 'muted' };
    case 'ENDING':
      return { label: t('walk.statusEnding'), tone: 'sage' };
  }
}

export function WalkScreen({
  t,
  caseTitle,
  status,
  captionText,
  captionLine = 0,
  speaker,
  captionSubtext,
  captionLoading = false,
  taraMood,
  walking,
  cadenceSpm = 104,
  steps,
  activeTimeFormatted,
  beatCurrent,
  beatTotal,
  cluesCount,
  draftsCount,
  darkLamp = false,
  clueType,
  cluePillLabel,
  deskMode = false,
  onToggleWalking,
  onPause,
  onResume,
  onEnd,
  onStart,
  onReplay,
  muted = false,
  onToggleMute,
  wakeLockActive,
  screenOffWorks = false,
  offline = false,
  queuedCount = 0,
  error = null,
  onRetry,
  onDismissError,
  interruptedByCall = false,
  stopPromptText,
  confirmEnd = false,
  themeControl,
  reducedMotion,
  debugLabel,
  className,
}: WalkScreenProps): ReactElement {
  const [endSheetOpen, setEndSheetOpen] = useState(false);

  const isPaused = status === 'PAUSED';
  const isStopped = status === 'STOPPED';
  const isStandingAllowed =
    status === 'ASKING' || status === 'LISTENING' || status === 'THINKING' || status === 'TAP_ANSWER';
  const isWalking = walking ?? status === 'PLAYING';
  const resolvedMood = taraMood ?? defaultMoodForStatus(status);
  const badge = statusMeta(t, status, offline);

  const handleEndClick = () => {
    if (confirmEnd) {
      setEndSheetOpen(true);
      return;
    }
    onEnd();
  };

  const handleStoppedResume = () => {
    if (deskMode && onToggleWalking) {
      onToggleWalking(true);
      return;
    }
    onResume();
  };

  const topHud = (
    <div className="wtp-walk-hud">
      <div className="wtp-walk-hud-left">
        <div className="wtp-walk-case-badge">
          <BrandBell size={24} />
          <div className="wtp-walk-case-copy">
            <p className="wtp-walk-case-title">{caseTitle ?? t('walk.title')}</p>
            {typeof beatCurrent === 'number' && typeof beatTotal === 'number' ? (
              <p className="wtp-walk-case-meta">{t('walk.beatProgress', { current: beatCurrent, total: beatTotal })}</p>
            ) : (
              <p className="wtp-walk-case-meta">{t('common.appName')}</p>
            )}
          </div>
        </div>
      </div>
      {themeControl}

      <div className="wtp-walk-hud-right">
        <span className={`wtp-pill wtp-pill--${badge.tone} wtp-walk-status-pill`} role="status">
          {offline ? <Icon name="wifi-off" size={14} /> : null}
          <span>{badge.label}</span>
        </span>
        {typeof steps === 'number' ? (
          <span className="wtp-walk-steps-pill">
            <Icon name="footsteps" size={14} />
            <span>{t('walk.stepsValue', { count: steps })}</span>
          </span>
        ) : null}
      </div>
    </div>
  );

  const hasExtraControls = Boolean(onToggleMute || onReplay);
  const showStatRow =
    typeof activeTimeFormatted === 'string' || typeof cluesCount === 'number' || typeof draftsCount === 'number';

  const footer = (
    <div className="wtp-walk-safety-footer">
      <p className="wtp-walk-safety-line">{isStandingAllowed ? t('walk.standingAllowed') : t('safety.stopReminder')}</p>
      {wakeLockActive !== undefined ? (
        <p className="wtp-walk-safety-line">
          {t(
            screenOffWorks
              ? 'walk.screenOffWorks'
              : wakeLockActive
                ? 'walk.wakeLockActive'
                : 'walk.wakeLockUnavailable',
          )}
        </p>
      ) : null}
    </div>
  );

  const classes = ['wtp-walk-shell', className ?? ''].filter(Boolean).join(' ');

  return (
    <ScreenShell
      variant="hero"
      className={classes}
      stage={
        <Street
          walking={isWalking && !isPaused && !isStopped}
          cadenceSpm={cadenceSpm}
          darkLamp={darkLamp}
          clueType={clueType}
          cluePillLabel={cluePillLabel}
          taraMood={resolvedMood}
          reducedMotion={reducedMotion}
          dim={isPaused}
          topHud={topHud}
          debugLabel={debugLabel}
          ariaLabel={t('walk.subtitle')}
        />
      }
      footer={footer}
      glassDock
    >
      {offline ? (
        <Toast
          tone="warning"
          title={t('offline.bannerTitle')}
          message={queuedCount > 0 ? t('offline.queuedCount', { count: queuedCount }) : t('offline.playingCached')}
        />
      ) : null}

      {error ? (
        <div className="wtp-walk-error-stack">
          <Toast
            tone="error"
            message={error}
            dismissLabel={onDismissError ? t('common.close') : undefined}
            onDismiss={onDismissError}
          />
          {onRetry ? (
            <Button variant="secondary" fullWidth onClick={onRetry}>
              {t('common.retry')}
            </Button>
          ) : null}
        </div>
      ) : null}

      {isStopped ? (
        <CaseCard
          tabBadge={t('stopped.eyebrow')}
          statusLabel={t('stopped.keepWaiting')}
          statusTone="orange"
          title={stopPromptText ?? t('stopped.prompt')}
          subtitle={t('stopped.subtitle')}
          actions={
            <Button variant="primary" fullWidth icon={<Icon name="play" />} onClick={handleStoppedResume}>
              {t('stopped.resumeAction')}
            </Button>
          }
        >
          <p className="wtp-walk-stopped-note">{t('stopped.noRushNote')}</p>
        </CaseCard>
      ) : null}

      <CaptionBar
        speaker={speaker ?? t('walk.taraLabel')}
        text={captionText}
        lines={splitCaption(captionText)}
        activeLine={captionLine}
        subtext={captionSubtext}
        mood={resolvedMood}
        loading={captionLoading}
        debugLabel={debugLabel}
      />

      {showStatRow ? (
        <div className="wtp-walk-stats-row">
          {typeof activeTimeFormatted === 'string' ? (
            <span className="wtp-walk-stat-chip">
              {t('walk.activeTimeLabel')}: {t('walk.activeTimeValue', { time: activeTimeFormatted })}
            </span>
          ) : null}
          {typeof cluesCount === 'number' ? (
            <span className="wtp-walk-stat-chip">{t('walk.cluesFound', { count: cluesCount })}</span>
          ) : null}
          {typeof draftsCount === 'number' ? (
            <span className="wtp-walk-stat-chip">{t('walk.draftsCount', { count: draftsCount })}</span>
          ) : null}
        </div>
      ) : null}

      {deskMode ? (
        <div className="wtp-walk-switch" role="group" aria-label={t('walk.switchHint')}>
          <button
            type="button"
            aria-pressed={isWalking}
            className={['wtp-walk-switch-btn', isWalking ? 'wtp-walk-switch-btn--active-walk' : '']
              .filter(Boolean)
              .join(' ')}
            onClick={() => onToggleWalking?.(true)}
          >
            <Icon name="footsteps" size={18} />
            <span>{t('walk.controls.walkSwitch')}</span>
          </button>
          <button
            type="button"
            aria-pressed={!isWalking}
            className={['wtp-walk-switch-btn', !isWalking ? 'wtp-walk-switch-btn--active-stop' : '']
              .filter(Boolean)
              .join(' ')}
            onClick={() => onToggleWalking?.(false)}
          >
            <Icon name="pause" size={18} />
            <span>{t('walk.controls.stopSwitch')}</span>
          </button>
        </div>
      ) : null}

      <div className={['wtp-walk-controls', hasExtraControls ? 'wtp-walk-controls--with-extra' : ''].join(' ')}>
        {onReplay ? (
          <Button variant="secondary" className="wtp-walk-extra-btn" icon={<Icon name="play" />} onClick={onReplay}>
            {t('walk.controls.replay')}
          </Button>
        ) : onToggleMute ? (
          <Button
            variant="secondary"
            className="wtp-walk-extra-btn"
            icon={<Icon name={muted ? 'mic-off' : 'volume'} />}
            onClick={onToggleMute}
          >
            {muted ? t('walk.controls.unmute') : t('walk.controls.mute')}
          </Button>
        ) : null}

        {status === 'READY' && onStart ? (
          <Button variant="primary" fullWidth icon={<Icon name="play" />} onClick={onStart}>
            {t('welcome.startWalking')}
          </Button>
        ) : isPaused ? (
          <Button variant="primary" fullWidth icon={<Icon name="play" />} onClick={onResume}>
            {t('walk.controls.resume')}
          </Button>
        ) : (
          <Button variant="secondary" fullWidth icon={<Icon name="pause" />} onClick={onPause}>
            {t('walk.controls.pause')}
          </Button>
        )}

        <Button variant="danger" fullWidth icon={<Icon name="close" />} onClick={handleEndClick}>
          {t('walk.controls.end')}
        </Button>
      </div>

      <Sheet
        open={isPaused}
        onClose={onResume}
        title={t('paused.title')}
        description={interruptedByCall ? t('paused.interruptedByCall') : t('paused.subtitle')}
        closeLabel={t('common.close')}
        actions={
          <div className="wtp-walk-sheet-actions">
            <Button variant="primary" fullWidth icon={<Icon name="play" />} onClick={onResume}>
              {t('paused.resumeAction')}
            </Button>
            <Button variant="danger" fullWidth icon={<Icon name="close" />} onClick={handleEndClick}>
              {t('paused.endAction')}
            </Button>
          </div>
        }
      >
        <div className="wtp-walk-paused-body">
          <p className="wtp-walk-paused-note">{t('paused.progressSaved')}</p>
          {typeof steps === 'number' ? (
            <p className="wtp-walk-paused-note">{t('paused.stepsSoFar', { count: steps })}</p>
          ) : null}
        </div>
      </Sheet>

      <Sheet
        open={endSheetOpen}
        onClose={() => setEndSheetOpen(false)}
        title={t('walk.endConfirmTitle')}
        description={t('walk.endConfirmBody')}
        closeLabel={t('common.close')}
        actions={
          <div className="wtp-walk-sheet-actions">
            <Button variant="secondary" fullWidth onClick={() => setEndSheetOpen(false)}>
              {t('walk.keepWalking')}
            </Button>
            <Button
              variant="danger"
              fullWidth
              onClick={() => {
                setEndSheetOpen(false);
                onEnd();
              }}
            >
              {t('walk.endConfirmAction')}
            </Button>
          </div>
        }
      >
        <p className="wtp-walk-paused-note">{t('safety.stopReminder')}</p>
      </Sheet>
    </ScreenShell>
  );
}
