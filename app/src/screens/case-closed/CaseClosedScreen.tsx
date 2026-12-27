import type { ReactElement, ReactNode } from 'react';
import { FIRST_CASE, caseNumber, type CaseId } from '../../cases/index.ts';
import type { Translator } from '../../i18n/index.ts';
import { BrandBell, Button, Icon, ScreenShell, Street, Toast, useReducedMotion } from '../../ui/index.ts';
import { LAMP_COUNT, useEnding } from './useEnding.ts';
import './case-closed.css';

export type CaseClosedQrVariant = 'phone' | 'laptop';

export interface CaseClosedScreenProps {
  t: Translator;
  caseId: CaseId;
  /** Null after the last case. */
  nextCaseId?: CaseId | null;
  onNextCase?: () => void;
  /** Plays the ending first: the lamps light one by one, with the bell in Case 1, then the card comes in. */
  ending?: boolean;
  onEndingShown?: () => void;
  /** The button that makes the poster. */
  shareControl?: ReactNode;
  steps: number;
  cluesCount: number;
  draftsCount: number;
  activeSeconds?: number;
  qrDataUrl?: string;
  qrVariant?: CaseClosedQrVariant;
  handoffExpiryHours?: number;
  loading?: boolean;
  isOffline?: boolean;
  errorMessage?: string;
  reducedMotion?: boolean;
  streetAriaLabel?: string;
  onReview: () => void;
  onShowQr?: () => void;
  onRestart?: () => void;
  onOpenMap?: () => void;
  onRetry?: () => void;
}

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function CaseClosedScreen({
  t,
  caseId,
  nextCaseId = null,
  onNextCase,
  ending = false,
  onEndingShown,
  shareControl,
  steps,
  cluesCount,
  draftsCount,
  activeSeconds,
  qrDataUrl,
  qrVariant = 'laptop',
  handoffExpiryHours,
  loading = false,
  isOffline = false,
  errorMessage,
  reducedMotion,
  streetAriaLabel,
  onReview,
  onShowQr,
  onRestart,
  onOpenMap,
  onRetry,
}: CaseClosedScreenProps): ReactElement {
  const isReduced = useReducedMotion(reducedMotion);
  const { playing, litLamps } = useEnding(ending && !isReduced, caseId === FIRST_CASE, onEndingShown);
  const hasActiveTime = typeof activeSeconds === 'number' && Number.isFinite(activeSeconds);
  const hasSecondaryActions = Boolean(onShowQr || onRestart || onOpenMap);

  const qrTitle = qrVariant === 'phone' ? t('demo.qrTitle') : t('caseClosed.handoffTitle');
  const qrSubtitle = qrVariant === 'phone' ? t('demo.qrSubtitle') : t('caseClosed.handoffSubtitle');
  const qrButtonText = qrVariant === 'phone' ? t('demo.qrTitle') : t('caseClosed.handoffCreate');

  const topBar = (
    <div className="wtp-closed-topbar">
      <div className="wtp-closed-street-pill">
        <Icon name="footsteps" size={16} />
        <span>{t('caseClosed.travelledStreetLabel')}</span>
      </div>
    </div>
  );

  return (
    <ScreenShell
      variant="hero"
      className={playing ? 'wtp-closed--ending' : undefined}
      stage={
        <>
          <Street
            walking={false}
            litLamps={litLamps}
            taraMood="pleased"
            reducedMotion={isReduced}
            ariaLabel={streetAriaLabel ?? t('caseClosed.travelledStreetLabel')}
          />
          {playing ? (
            <div
              className="wtp-closed-night"
              aria-hidden="true"
              style={{ opacity: 0.7 * (1 - (litLamps ?? LAMP_COUNT) / LAMP_COUNT) }}
            />
          ) : null}
        </>
      }
      topBar={topBar}
      glassDock
    >
      <div className="wtp-closed-dock" aria-busy={loading || undefined}>
        {isOffline ? <Toast tone="warning" title={t('offline.bannerTitle')} message={t('offline.bannerBody')} /> : null}

        {errorMessage ? <Toast tone="error" message={errorMessage} /> : null}

        <header className="wtp-closed-hero-head">
          <div className="wtp-closed-bell-wrap" aria-hidden="true">
            <BrandBell size={62} />
          </div>
          <p className="wtp-closed-eyebrow">{t('caseClosed.eyebrow')}</p>
          <h1 className="wtp-closed-title">{t(`cases.${caseId}.title`)}</h1>
          <p className="wtp-closed-summary">{t(`cases.${caseId}.reveal`)}</p>
        </header>

        <blockquote className="wtp-closed-quote">{t(`cases.${caseId}.closing`)}</blockquote>

        {loading ? (
          <div className="wtp-closed-loading-box" role="status" aria-live="polite">
            <p className="wtp-closed-summary">{t('common.loading')}</p>
            <div className="wtp-caption-skeleton" aria-hidden="true">
              <span className="wtp-skeleton-line" />
              <span className="wtp-skeleton-line wtp-skeleton-line--short" />
            </div>
          </div>
        ) : (
          <dl
            className={['wtp-closed-stats', hasActiveTime ? 'wtp-closed-stats--four' : 'wtp-closed-stats--three'].join(
              ' ',
            )}
          >
            <div className="wtp-closed-stat">
              <dd className="wtp-closed-stat-value">{steps}</dd>
              <dt className="wtp-closed-stat-label">{t('caseClosed.stats.steps')}</dt>
            </div>
            {hasActiveTime ? (
              <div className="wtp-closed-stat">
                <dd className="wtp-closed-stat-value">{formatDuration(activeSeconds)}</dd>
                <dt className="wtp-closed-stat-label">{t('caseClosed.stats.activeTime')}</dt>
              </div>
            ) : null}
            <div className="wtp-closed-stat">
              <dd className="wtp-closed-stat-value">{cluesCount}</dd>
              <dt className="wtp-closed-stat-label">{t('caseClosed.stats.clues')}</dt>
            </div>
            <div className="wtp-closed-stat">
              <dd className="wtp-closed-stat-value">{draftsCount}</dd>
              <dt className="wtp-closed-stat-label">{t('caseClosed.stats.drafts')}</dt>
            </div>
          </dl>
        )}

        {!loading && draftsCount === 0 ? <p className="wtp-closed-empty-note">{t('review.emptyBody')}</p> : null}

        {!loading ? shareControl : null}

        {nextCaseId ? (
          <section className="wtp-closed-next-card" aria-label={t('caseClosed.nextCaseTitle')}>
            <p className="wtp-closed-next-eyebrow">
              {onNextCase ? t('caseList.nextOpen', { count: caseNumber(nextCaseId) }) : t('caseClosed.nextCaseTitle')}
            </p>
            <h2 className="wtp-closed-next-title">{t(`cases.${nextCaseId}.title`)}</h2>
            <p className="wtp-closed-next-hook">{t(`cases.${nextCaseId}.hook`)}</p>
            {onNextCase ? (
              <Button variant="secondary" fullWidth onClick={onNextCase}>
                {t('caseList.startNext', { count: caseNumber(nextCaseId) })}
              </Button>
            ) : null}
          </section>
        ) : onNextCase ? (
          <p className="wtp-closed-empty-note">{t('caseList.allSolved')}</p>
        ) : null}

        {qrDataUrl ? (
          <figure className="wtp-closed-qr-ticket">
            <img src={qrDataUrl} alt={t('demo.qrAlt')} width={96} height={96} className="wtp-closed-qr-img" />
            <figcaption className="wtp-closed-qr-copy">
              <p className="wtp-closed-qr-title">{qrTitle}</p>
              <p className="wtp-closed-qr-sub">{qrSubtitle}</p>
              {handoffExpiryHours !== undefined ? (
                <p className="wtp-closed-qr-sub">{t('caseClosed.handoffExpiry', { count: handoffExpiryHours })}</p>
              ) : null}
            </figcaption>
          </figure>
        ) : null}

        <div className="wtp-closed-actions">
          {errorMessage && onRetry ? (
            <Button variant="secondary" fullWidth onClick={onRetry}>
              {t('common.retry')}
            </Button>
          ) : null}

          <Button
            variant="primary"
            fullWidth
            loading={loading}
            loadingLabel={t('common.loading')}
            onClick={onReview}
            icon={<Icon name="chevron-right" size={20} />}
          >
            {t('caseClosed.reviewReportsAction')}
          </Button>

          {hasSecondaryActions ? (
            <div className="wtp-closed-secondary-row">
              {onShowQr ? (
                <Button variant="secondary" fullWidth onClick={onShowQr} icon={<Icon name="qr" size={18} />}>
                  {qrButtonText}
                </Button>
              ) : null}
              {onOpenMap ? (
                <Button variant="secondary" fullWidth onClick={onOpenMap} icon={<Icon name="map" size={18} />}>
                  {t('caseClosed.openMapAction')}
                </Button>
              ) : null}
              {onRestart ? (
                <Button variant="secondary" fullWidth onClick={onRestart}>
                  {t('caseClosed.walkAgainAction')}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </ScreenShell>
  );
}

export default CaseClosedScreen;
