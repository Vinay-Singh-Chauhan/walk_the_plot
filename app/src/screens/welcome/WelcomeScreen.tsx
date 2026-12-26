import type { ReactElement, ReactNode } from 'react';
import { LOCALE_METADATA, type LocaleMeta, type Translator } from '../../i18n/index.ts';
import { BrandBell, Button, CaseCard, Icon, ScreenShell, Street, Toast } from '../../ui/index.ts';
import './welcome.css';

export interface ResumableWalkSummary {
  readonly walkId?: string;
  readonly steps?: number;
  readonly beatLabel?: string;
}

export interface WelcomeScreenProps {
  readonly t: Translator;
  /** Currently active locale code or BCP-47 tag. Defaults to `t.locale`. */
  readonly selectedLocale?: string;
  /** Available locales rendered in the language picker. Defaults to `Object.values(LOCALE_METADATA)`. */
  readonly locales?: readonly LocaleMeta<string>[];
  /** Called with the chosen `LocaleMeta` (including `code` and `bcp47`) so `POST /walks` sends `language`. */
  readonly onSelectLocale: (locale: LocaleMeta<string>) => void;
  readonly onStartWalk: () => void;
  readonly onStartDemo: () => void;
  readonly resumableWalk?: ResumableWalkSummary | null;
  readonly onResumeWalk?: () => void;
  readonly onDiscardResume?: () => void;
  readonly onOpenDownload?: () => void;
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

const DEFAULT_LOCALES: readonly LocaleMeta<string>[] = Object.values(LOCALE_METADATA);

export function WelcomeScreen({
  t,
  selectedLocale,
  locales = DEFAULT_LOCALES,
  onSelectLocale,
  onStartWalk,
  onStartDemo,
  resumableWalk = null,
  onResumeWalk,
  onDiscardResume,
  onOpenDownload,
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
  const activeTag = (selectedLocale ?? t.locale).toLowerCase();
  const isWalkLoading = loading && loadingAction !== 'demo' && loadingAction !== 'resume';
  const isDemoLoading = loading && loadingAction === 'demo';
  const isResumeLoading = loading && loadingAction === 'resume';

  const classes = ['wtp-welcome-dock', className ?? ''].filter(Boolean).join(' ');

  const topBar = (
    <div className="wtp-welcome-topbar">
      <div className="wtp-welcome-brand">
        <BrandBell size={28} />
        <div className="wtp-welcome-brand-text">
          <p className="wtp-welcome-brand-name">{t('common.appName')}</p>
          <p className="wtp-welcome-brand-eyebrow">{t('welcome.eyebrow')}</p>
        </div>
      </div>
      {themeControl}

      {locales.length > 0 ? (
        <div className="wtp-welcome-lang-wrap" role="group" aria-label={t('common.languageLabel')}>
          <span className="wtp-welcome-lang-icon" aria-hidden="true">
            <Icon name="globe" size={18} />
          </span>
          <div className="wtp-welcome-lang-list">
            {locales.map((item) => {
              const isSelected = activeTag === item.code.toLowerCase() || activeTag === item.bcp47.toLowerCase();
              return (
                <button
                  key={item.code}
                  type="button"
                  lang={item.bcp47}
                  dir={item.direction}
                  data-locale={item.code}
                  data-bcp47={item.bcp47}
                  aria-pressed={isSelected}
                  className={['wtp-welcome-lang-btn', isSelected ? 'wtp-welcome-lang-btn--active' : '']
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => onSelectLocale(item)}
                >
                  {item.nativeName}
                </button>
              );
            })}
          </div>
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
    </div>
  );

  return (
    <ScreenShell
      variant="hero"
      className={classes}
      stage={
        <Street
          walking={false}
          taraMood="curious"
          reducedMotion={reducedMotion}
          ariaLabel={t('common.brandSubtitle')}
        />
      }
      topBar={topBar}
      footer={footer}
      glassDock
    >
      <div className="wtp-welcome-hero-copy">
        <h1 className="wtp-welcome-title">{t('welcome.title')}</h1>
        <p className="wtp-welcome-subtitle">{t('welcome.subtitle')}</p>
        <p className="wtp-welcome-promise">{t('welcome.promise')}</p>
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
    </ScreenShell>
  );
}
