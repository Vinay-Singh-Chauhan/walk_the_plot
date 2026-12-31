import type { ReactElement, ReactNode } from 'react';
import type { Translator } from '../../i18n/index.ts';
import { BrandBell, Button, CaseCard, Icon, ScreenShell, Street, Toast } from '../../ui/index.ts';
import './welcome.css';

export interface ResumableWalkSummary {
  readonly walkId?: string;
  readonly steps?: number;
  readonly beatLabel?: string;
}

export interface WelcomeScreenProps {
  readonly t: Translator;
  /** The button that opens the list of languages. */
  readonly languageControl?: ReactNode;
  /** The case that will be played, with the way to the others. */
  readonly caseControl?: ReactNode;
  /** How it works, in two sentences. Hidden once someone has solved a case. */
  readonly showPromise?: boolean;
  readonly onStartWalk: () => void;
  readonly onStartDemo: () => void;
  readonly resumableWalk?: ResumableWalkSummary | null;
  readonly onResumeWalk?: () => void;
  readonly onDiscardResume?: () => void;
  readonly onOpenDownload?: () => void;
  /** A walk without the story, and the walker's own record. */
  readonly onFreeWalk?: () => void;
  readonly onOpenProfile?: () => void;
  /** The button that changes the look of the app. */
  readonly themeControl?: ReactNode;
  readonly loading?: boolean;
  readonly loadingAction?: 'walk' | 'demo' | 'resume' | null;
  readonly offline?: boolean;
  readonly error?: string | null;
  readonly onDismissError?: () => void;
  readonly onRetry?: () => void;
  readonly reducedMotion?: boolean;
  readonly className?: string;
}

export function WelcomeScreen({
  t,
  languageControl,
  caseControl,
  showPromise = true,
  onStartWalk,
  onStartDemo,
  resumableWalk = null,
  onResumeWalk,
  onDiscardResume,
  onOpenDownload,
  onFreeWalk,
  onOpenProfile,
  themeControl,
  loading = false,
  loadingAction = null,
  offline = false,
  error = null,
  onDismissError,
  onRetry,
  reducedMotion,
  className,
}: WelcomeScreenProps): ReactElement {
  const isWalkLoading = loading && loadingAction !== 'demo' && loadingAction !== 'resume';
  const isDemoLoading = loading && loadingAction === 'demo';
  const isResumeLoading = loading && loadingAction === 'resume';

  const classes = ['wtp-welcome-dock', className ?? ''].filter(Boolean).join(' ');

  const topBar = (
    <div className="wtp-welcome-topbar">
      <div className="wtp-welcome-brand">
        <BrandBell size={24} />
        <p className="wtp-welcome-brand-name">{t('common.appName')}</p>
      </div>
      {languageControl || themeControl ? (
        <div className="wtp-welcome-controls">
          {languageControl}
          {themeControl}
        </div>
      ) : null}
    </div>
  );

  const footer = (
    <div className="wtp-welcome-footer">
      <p className="wtp-welcome-safety">{t('welcome.safetyPreview')}</p>
      {onOpenDownload ? (
        <button type="button" className="wtp-welcome-install-btn" onClick={onOpenDownload}>
          {t('welcome.installHint')}
        </button>
      ) : null}
      <p className="wtp-welcome-safety wtp-welcome-consent">{t('welcome.consent')}</p>
      {/* These pages are in English only, so their names are too. */}
      <nav className="wtp-welcome-legal" lang="en" aria-label="Legal">
        <a href="/about.html">About</a>
        <a href="/privacy.html">Privacy</a>
        <a href="/terms.html">Terms</a>
      </nav>
    </div>
  );

  return (
    <ScreenShell
      variant="hero"
      className={classes}
      stage={<Street walking={false} reducedMotion={reducedMotion} ariaLabel={t('common.brandSubtitle')} />}
      topBar={topBar}
      footer={footer}
      glassDock
    >
      <div className="wtp-welcome-hero-copy">
        <h1 className="wtp-welcome-title">{t('welcome.title')}</h1>
        <p className="wtp-welcome-subtitle">{t('welcome.subtitle')}</p>
        {showPromise ? <p className="wtp-welcome-promise">{t('welcome.promise')}</p> : null}
      </div>

      {offline ? <Toast tone="warning" title={t('offline.bannerTitle')} message={t('offline.bannerBody')} /> : null}

      {error ? (
        <div className="wtp-welcome-error-row">
          <Toast
            tone="error"
            message={error}
            dismissLabel={onDismissError ? t('common.close') : undefined}
            onDismiss={onDismissError}
          />
          {onRetry ? (
            <Button variant="secondary" fullWidth onClick={onRetry} disabled={loading}>
              {t('common.retry')}
            </Button>
          ) : null}
        </div>
      ) : null}

      {resumableWalk ? (
        <CaseCard
          tabBadge={t('offline.resumeAvailable')}
          statusLabel={resumableWalk.beatLabel}
          statusTone="orange"
          title={t('welcome.resumeTitle')}
          subtitle={t('welcome.resumeBody')}
          actions={
            <div className="wtp-welcome-resume-actions">
              {onResumeWalk ? (
                <Button
                  variant="primary"
                  fullWidth
                  icon={<Icon name="play" />}
                  loading={isResumeLoading}
                  loadingLabel={t('common.loading')}
                  disabled={loading}
                  onClick={onResumeWalk}
                >
                  {t('welcome.resumeAction')}
                </Button>
              ) : null}
              {onDiscardResume ? (
                <Button variant="secondary" fullWidth disabled={loading} onClick={onDiscardResume}>
                  {t('welcome.startFresh')}
                </Button>
              ) : null}
            </div>
          }
        >
          {typeof resumableWalk.steps === 'number' ? (
            <p className="wtp-welcome-resume-meta">{t('common.stepCount', { count: resumableWalk.steps })}</p>
          ) : null}
        </CaseCard>
      ) : null}

      {caseControl}

      <div className="wtp-welcome-actions" aria-busy={loading || undefined}>
        <Button
          variant="primary"
          fullWidth
          icon={<Icon name="footsteps" />}
          loading={isWalkLoading}
          loadingLabel={t('common.loading')}
          disabled={loading}
          onClick={onStartWalk}
        >
          {t('welcome.startWalking')}
        </Button>
        <Button
          variant="secondary"
          fullWidth
          icon={<Icon name="compass" />}
          loading={isDemoLoading}
          loadingLabel={t('common.loading')}
          disabled={loading}
          onClick={onStartDemo}
        >
          {t('welcome.tryAtDesk')}
        </Button>
      </div>

      {onFreeWalk || onOpenProfile ? (
        <nav className="wtp-welcome-habits" aria-label={t('habits.profile')}>
          {onFreeWalk ? (
            <button type="button" className="wtp-welcome-habit-btn" onClick={onFreeWalk} disabled={loading}>
              <Icon name="footsteps" size={18} />
              <span>{t('habits.freeWalk')}</span>
            </button>
          ) : null}
          {onOpenProfile ? (
            <button type="button" className="wtp-welcome-habit-btn" onClick={onOpenProfile}>
              <Icon name="check" size={18} />
              <span>{t('habits.profile')}</span>
            </button>
          ) : null}
        </nav>
      ) : null}
    </ScreenShell>
  );
}
