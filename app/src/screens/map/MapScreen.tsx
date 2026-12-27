import { useMemo, useState, type ReactElement } from 'react';
import type { Translator } from '../../i18n/index.ts';
import { Button, CaseCard, Icon, ScreenShell, Toast } from '../../ui/index.ts';
import { LeafletReportsMap } from './LeafletReportsMap.tsx';
import {
  PUBLIC_PROBLEM_TYPES,
  filterPublicReports,
  formatPublicReportDate,
  type ProblemType,
  type PublicReport,
  type PublicReportCandidate,
} from './publicReports.ts';
import './map.css';

export type MapViewState = 'ready' | 'loading' | 'offline' | 'error';

export interface MapScreenProps {
  t: Translator;
  reports: readonly PublicReportCandidate[];
  state?: MapViewState;
  errorMessage?: string;
  offlineNotice?: string;
  selectedReportId?: string | null;
  onSelectReport?: (reportId: string) => void;
  onShareReport?: (report: PublicReport) => void;
  onRetry?: () => void;
  onBack?: () => void;
  onBoundsChange?: (bbox: string) => void;
  center?: { readonly lat: number; readonly lng: number } | null;
  onLocate?: () => void;
}

export function MapScreen({
  t,
  reports,
  state = 'ready',
  errorMessage,
  offlineNotice,
  selectedReportId = null,
  onSelectReport,
  onShareReport,
  onRetry,
  onBack,
  onBoundsChange,
  center = null,
  onLocate,
}: MapScreenProps): ReactElement {
  const [activeFilter, setActiveFilter] = useState<ProblemType | 'ALL'>('ALL');
  const [localSelectedId, setLocalSelectedId] = useState<string | null>(selectedReportId);

  const safeReports = useMemo(() => filterPublicReports(reports), [reports]);
  const visibleReports = useMemo(
    () => (activeFilter === 'ALL' ? safeReports : safeReports.filter((item) => item.type === activeFilter)),
    [activeFilter, safeReports],
  );

  const effectiveSelectedId = selectedReportId ?? localSelectedId;

  const handleSelect = (reportId: string): void => {
    if (selectedReportId === null) {
      setLocalSelectedId(reportId);
    }
    onSelectReport?.(reportId);
  };

  const stage = (
    <LeafletReportsMap
      t={t}
      reports={visibleReports}
      selectedReportId={effectiveSelectedId}
      onSelectReport={handleSelect}
      onBoundsChange={onBoundsChange}
      center={center}
      onLocate={onLocate}
    />
  );

  return (
    <ScreenShell variant="split" stage={stage} glassDock={false} className="wtp-map-shell">
      <div className="wtp-map-panel">
        <header className="wtp-map-header">
          <div className="wtp-map-header-row">
            {onBack ? (
              <Button variant="secondary" icon={<Icon name="arrow-left" size={20} />} onClick={onBack}>
                {t('map.backToWalk')}
              </Button>
            ) : null}
            <span className="wtp-pill wtp-pill--orange">{t('map.countLabel', { count: visibleReports.length })}</span>
          </div>
          <h1 className="wtp-map-title">{t('map.title')}</h1>
          <p className="wtp-map-subtitle">{t('map.subtitle')}</p>
        </header>

        <div className="wtp-map-filters" role="group" aria-label={t('map.title')}>
          <button
            type="button"
            className="wtp-map-filter-btn"
            aria-pressed={activeFilter === 'ALL'}
            onClick={() => setActiveFilter('ALL')}
          >
            {t('map.filterAll')}
          </button>
          {PUBLIC_PROBLEM_TYPES.map((problemType) => (
            <button
              key={problemType}
              type="button"
              className="wtp-map-filter-btn"
              aria-pressed={activeFilter === problemType}
              onClick={() => setActiveFilter(problemType)}
            >
              {t(`clues.problemTypeLabel.${problemType}`)}
            </button>
          ))}
        </div>

        <div className="wtp-map-notices">
          <p className="wtp-map-note">
            <Icon name="info" size={16} />
            <span>{t('map.privacyNotice')}</span>
          </p>
          <p className="wtp-map-note">
            <Icon name="lamp" size={16} />
            <span>{t('map.demoExcludedNote')}</span>
          </p>
        </div>

        {state === 'offline' ? (
          <Toast tone="warning" title={t('offline.bannerTitle')} message={offlineNotice ?? t('offline.bannerBody')} />
        ) : null}

        {state === 'error' ? (
          <CaseCard title={t('map.errorTitle')} statusTone="coral">
            <Toast tone="error" message={errorMessage ?? t('map.errorBody')} />
            {onRetry ? (
              <Button variant="primary" onClick={onRetry}>
                {t('map.retryAction')}
              </Button>
            ) : null}
          </CaseCard>
        ) : null}

        {state === 'loading' ? (
          <div className="wtp-map-skeleton" aria-busy="true" aria-label={t('map.loading')}>
            <p className="wtp-map-subtitle">{t('map.loading')}</p>
            <div className="wtp-map-skeleton-card" aria-hidden="true">
              <div className="wtp-map-skeleton-bar" />
              <div className="wtp-map-skeleton-bar wtp-map-skeleton-bar--short" />
            </div>
            <div className="wtp-map-skeleton-card" aria-hidden="true">
              <div className="wtp-map-skeleton-bar" />
              <div className="wtp-map-skeleton-bar wtp-map-skeleton-bar--short" />
            </div>
          </div>
        ) : null}

        {state !== 'loading' && state !== 'error' && visibleReports.length === 0 ? (
          <CaseCard clueType="CLEAR" title={t('map.emptyTitle')} statusTone="muted">
            <p className="wtp-map-subtitle">{t('map.emptyBody')}</p>
            {onRetry ? (
              <Button variant="secondary" onClick={onRetry}>
                {t('map.retryAction')}
              </Button>
            ) : null}
          </CaseCard>
        ) : null}

        {state !== 'loading' && state !== 'error' && visibleReports.length > 0 ? (
          <section className="wtp-map-list" aria-label={t('map.title')}>
            {visibleReports.map((report) => {
              const isSelected = report.id === effectiveSelectedId;
              const formattedDate = formatPublicReportDate(report.reportedDate, t.meta.bcp47);

              return (
                <CaseCard
                  key={report.id}
                  className={isSelected ? 'wtp-map-card--selected' : undefined}
                  clueType={report.type}
                  title={t('map.reportType', { type: t(`clues.problemTypeLabel.${report.type}`) })}
                  subtitle={t('map.reportedByWalker')}
                  statusLabel={t(`reportStatus.${report.status}`)}
                  statusTone={report.status === 'FIXED' ? 'sage' : 'orange'}
                  actions={
                    <>
                      <Button variant="secondary" onClick={() => handleSelect(report.id)}>
                        {t('review.openMapAction')}
                      </Button>
                      {onShareReport ? (
                        <Button
                          variant="primary"
                          icon={<Icon name="share" size={20} />}
                          onClick={() => onShareReport(report)}
                        >
                          {t('map.shareReportAction')}
                        </Button>
                      ) : null}
                    </>
                  }
                >
                  <div className="wtp-map-card-meta">
                    <span>{t('map.reportedDate', { date: formattedDate })}</span>
                  </div>
                </CaseCard>
              );
            })}
          </section>
        ) : null}
      </div>
    </ScreenShell>
  );
}
