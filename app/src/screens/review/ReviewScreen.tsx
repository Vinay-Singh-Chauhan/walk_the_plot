import { useMemo, useState, type ReactElement } from 'react';
import type { Translator } from '../../i18n/index.ts';
import {
  Button,
  CaseCard,
  ClueIcon,
  Icon,
  ScreenShell,
  Sheet,
  TaraAvatar,
  Toast,
  type StatusTone,
  type ToastTone,
} from '../../ui/index.ts';
import { LeafletPinPicker } from './LeafletPinPicker.tsx';
import {
  ACCURACY_WARNING_THRESHOLD_M,
  DEFAULT_MAP_CENTER,
  NOTE_MAX_LENGTH,
  PROBLEM_TYPES,
  formatCoordinate,
  formatIsoDate,
  hasValidCoordinates,
  isConflictError,
  isLowAccuracy,
  parseCoordinateInput,
  type ProblemType,
  type Report,
  type ReportPatch,
  type ReportStatus,
} from './reviewModel.ts';
import './review.css';

export type ReviewViewState = 'ready' | 'loading' | 'offline' | 'error';

export interface ReviewScreenProps {
  t: Translator;
  reports: readonly Report[];
  state?: ReviewViewState;
  errorMessage?: string;
  savingReportId?: string | null;
  offlineNotice?: string;
  defaultCenter?: { readonly lat: number; readonly lng: number };
  /** Finds the walker for the "Center on me" button. Null when that fails. */
  onLocate?: () => Promise<{ readonly lat: number; readonly lng: number } | null>;
  toast?: { readonly tone: ToastTone; readonly message: string } | null;
  onDismissToast?: () => void;
  onRetry?: () => void;
  onPatchReport: (reportId: string, patch: ReportPatch) => Promise<void> | void;
  onOpenComplaint: (report: Report) => void;
  onOpenMap?: () => void;
  onBack?: () => void;
}

interface EditorDraft {
  readonly reportId: string;
  readonly version: number;
  type: ProblemType;
  note: string;
  latInput: string;
  lngInput: string;
  error: string | null;
}

const STATUS_TONE_MAP: Readonly<Record<ReportStatus, StatusTone>> = {
  DRAFT: 'orange',
  CONFIRMED: 'sage',
  FIXED: 'lavender',
  DELETED: 'muted',
};

export function ReviewScreen({
  t,
  reports,
  state = 'ready',
  errorMessage,
  savingReportId = null,
  offlineNotice,
  defaultCenter = DEFAULT_MAP_CENTER,
  onLocate,
  toast = null,
  onDismissToast,
  onRetry,
  onPatchReport,
  onOpenComplaint,
  onOpenMap,
  onBack,
}: ReviewScreenProps): ReactElement {
  const [editing, setEditing] = useState<EditorDraft | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Report | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cardError, setCardError] = useState<{ readonly id: string; readonly message: string } | null>(null);

  const counts = useMemo(() => {
    let drafts = 0;
    let confirmed = 0;
    for (const report of reports) {
      if (report.status === 'DRAFT') {
        drafts += 1;
      } else if (report.status === 'CONFIRMED' || report.status === 'FIXED') {
        confirmed += 1;
      }
    }
    return { drafts, confirmed };
  }, [reports]);

  const activeBusyId = savingReportId ?? busyId;

  const openEditor = (report: Report, initialError: string | null = null): void => {
    setCardError(null);
    setEditing({
      reportId: report.id,
      version: report.version,
      type: report.type,
      note: report.note ?? '',
      latInput: hasValidCoordinates(report.lat, report.lng) ? String(report.lat) : '',
      lngInput: hasValidCoordinates(report.lat, report.lng) ? String(report.lng) : '',
      error: initialError,
    });
  };

  const closeEditor = (): void => {
    if (editing && activeBusyId === editing.reportId) {
      return;
    }
    setEditing(null);
  };

  const runPatch = async (
    reportId: string,
    patch: ReportPatch,
    source: 'card' | 'editor' | 'delete',
  ): Promise<void> => {
    setBusyId(reportId);
    setCardError(null);
    try {
      await onPatchReport(reportId, patch);
      if (source === 'editor') {
        setEditing(null);
      } else if (source === 'delete') {
        setDeleteTarget(null);
        setEditing((current) => (current?.reportId === reportId ? null : current));
      }
    } catch (err) {
      const message = isConflictError(err) ? t('review.conflictError') : t('review.saveError');
      if (source === 'editor') {
        setEditing((current) => (current && current.reportId === reportId ? { ...current, error: message } : current));
      } else {
        setCardError({ id: reportId, message });
        if (source === 'delete') {
          setDeleteTarget(null);
        }
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmFromCard = (report: Report): void => {
    if (!hasValidCoordinates(report.lat, report.lng)) {
      openEditor(report, t('review.missingLocationWarning'));
      return;
    }
    const patch: ReportPatch = {
      type: report.type,
      lat: report.lat as number,
      lng: report.lng as number,
      note: report.note,
      status: 'CONFIRMED',
      version: report.version,
    };
    void runPatch(report.id, patch, 'card');
  };

  const parsedLat = editing ? parseCoordinateInput(editing.latInput, -90, 90) : null;
  const parsedLng = editing ? parseCoordinateInput(editing.lngInput, -180, 180) : null;
  const editorHasCoords = hasValidCoordinates(parsedLat, parsedLng);

  const handleSaveEditor = (confirmNow: boolean): void => {
    if (!editing) {
      return;
    }
    if (confirmNow && !editorHasCoords) {
      setEditing({ ...editing, error: t('review.missingLocationWarning') });
      return;
    }
    const trimmedNote = editing.note.trim().slice(0, NOTE_MAX_LENGTH);
    const patch: ReportPatch = {
      type: editing.type,
      note: trimmedNote.length > 0 ? trimmedNote : null,
      ...(editorHasCoords ? { lat: parsedLat as number, lng: parsedLng as number } : {}),
      ...(confirmNow ? { status: 'CONFIRMED' } : {}),
      version: editing.version,
    };
    void runPatch(editing.reportId, patch, 'editor');
  };

  const stage = (
    <header className="wtp-review-stage">
      <div className="wtp-review-stage-top">
        {onBack ? (
          <Button variant="secondary" icon={<Icon name="arrow-left" size={20} />} onClick={onBack}>
            {t('common.back')}
          </Button>
        ) : (
          <span />
        )}
        {onOpenMap ? (
          <Button variant="secondary" icon={<Icon name="map" size={20} />} onClick={onOpenMap}>
            {t('review.openMapAction')}
          </Button>
        ) : null}
      </div>

      <div className="wtp-review-hero">
        <TaraAvatar mood={counts.drafts > 0 ? 'curious' : 'pleased'} size={64} />
        <div className="wtp-review-hero-copy">
          <h1 className="wtp-review-title">{t('review.title')}</h1>
          <p className="wtp-review-subtitle">{t('review.subtitle')}</p>
        </div>
      </div>

      <div className="wtp-review-stats">
        <span className="wtp-pill wtp-pill--orange">{t('review.draftCount', { count: counts.drafts })}</span>
        <span className="wtp-pill wtp-pill--sage">{t('review.confirmedCount', { count: counts.confirmed })}</span>
      </div>

      <div className="wtp-review-notices">
        <p className="wtp-review-note-line">
          <Icon name="info" size={18} />
          <span>{t('review.privateNotice')}</span>
        </p>
        {counts.drafts > 0 ? (
          <p className="wtp-review-note-line">
            <Icon name="compass" size={18} />
            <span>{t('review.confirmAllNotice')}</span>
          </p>
        ) : null}
      </div>
    </header>
  );

  return (
    <ScreenShell variant="split" stage={stage} glassDock={false} className="wtp-review-shell">
      {toast ? (
        <Toast tone={toast.tone} message={toast.message} dismissLabel={t('common.close')} onDismiss={onDismissToast} />
      ) : null}

      {state === 'offline' ? (
        <Toast tone="warning" title={t('offline.bannerTitle')} message={offlineNotice ?? t('offline.bannerBody')} />
      ) : null}

      {state === 'error' ? (
        <CaseCard title={t('errors.generic')} statusTone="coral">
          <Toast tone="error" message={errorMessage ?? t('review.saveError')} />
          {onRetry ? (
            <div className="wtp-review-actions-row">
              <Button variant="primary" onClick={onRetry}>
                {t('common.retry')}
              </Button>
            </div>
          ) : null}
        </CaseCard>
      ) : null}

      {state === 'loading' ? (
        <div className="wtp-review-skeleton" aria-busy="true" aria-label={t('common.loading')}>
          <p className="wtp-review-note-line">{t('common.loading')}</p>
          <div className="wtp-review-skeleton-card" aria-hidden="true">
            <div className="wtp-review-skeleton-bar wtp-review-skeleton-bar--wide" />
            <div className="wtp-review-skeleton-bar wtp-review-skeleton-bar--short" />
          </div>
          <div className="wtp-review-skeleton-card" aria-hidden="true">
            <div className="wtp-review-skeleton-bar wtp-review-skeleton-bar--wide" />
            <div className="wtp-review-skeleton-bar wtp-review-skeleton-bar--short" />
          </div>
        </div>
      ) : null}

      {state !== 'loading' && state !== 'error' && reports.length === 0 ? (
        <CaseCard clueType="CLEAR" title={t('review.emptyTitle')} statusTone="sage">
          <div className="wtp-review-empty">
            <p className="wtp-review-empty-text">{t('review.emptyBody')}</p>
            <div className="wtp-review-actions-row">
              {onOpenMap ? (
                <Button variant="primary" icon={<Icon name="map" size={20} />} onClick={onOpenMap}>
                  {t('review.openMapAction')}
                </Button>
              ) : null}
              {onBack ? (
                <Button variant="secondary" onClick={onBack}>
                  {t('common.back')}
                </Button>
              ) : null}
            </div>
          </div>
        </CaseCard>
      ) : null}

      {state !== 'loading' && state !== 'error' && reports.length > 0 ? (
        <section className="wtp-review-list" aria-label={t('review.title')}>
          {reports.map((report) => {
            const typeLabel = t(`clues.problemTypeLabel.${report.type}`);
            const hasPin = hasValidCoordinates(report.lat, report.lng);
            const lowAccuracy = hasPin && isLowAccuracy(report.accuracyM);
            const isDraft = report.status === 'DRAFT';
            const isConfirmed = report.status === 'CONFIRMED' || report.status === 'FIXED';
            const isDeleted = report.status === 'DELETED';
            const isBusy = activeBusyId === report.id;
            const formattedDate = formatIsoDate(report.createdAt, t.meta.bcp47);

            const actions = isDraft ? (
              <>
                <Button
                  variant="primary"
                  loading={isBusy}
                  loadingLabel={t('review.saving')}
                  onClick={() => handleConfirmFromCard(report)}
                >
                  {t('review.confirmAction')}
                </Button>
                <Button variant="secondary" disabled={isBusy} onClick={() => openEditor(report)}>
                  {t('review.editAction')}
                </Button>
                <Button variant="danger" disabled={isBusy} onClick={() => setDeleteTarget(report)}>
                  {t('review.deleteAction')}
                </Button>
              </>
            ) : isConfirmed ? (
              <>
                <Button
                  variant="primary"
                  icon={<Icon name="share" size={20} />}
                  onClick={() => onOpenComplaint(report)}
                >
                  {t('review.openComplaintAction')}
                </Button>
                {onOpenMap ? (
                  <Button variant="secondary" icon={<Icon name="map" size={20} />} onClick={onOpenMap}>
                    {t('review.openMapAction')}
                  </Button>
                ) : null}
              </>
            ) : undefined;

            return (
              <CaseCard
                key={report.id}
                className={isDeleted ? 'wtp-review-card--deleted' : undefined}
                tabBadge={report.isDemo ? t('review.demoBadge') : undefined}
                clueType={report.type}
                title={t(report.status === 'DRAFT' ? 'review.cardTitle' : 'review.confirmedCardTitle', {
                  type: typeLabel,
                })}
                subtitle={t('review.reportedOn', { date: formattedDate })}
                statusLabel={t(`reportStatus.${report.status}`)}
                statusTone={STATUS_TONE_MAP[report.status]}
                actions={actions}
              >
                <div className="wtp-review-meta">
                  <div className="wtp-review-badges">
                    {report.isDemo ? (
                      <span className="wtp-pill wtp-pill--lavender">{t('review.demoBadge')}</span>
                    ) : null}
                    {hasPin && report.accuracyM !== null && !lowAccuracy ? (
                      <span className="wtp-pill wtp-pill--muted">
                        {t('review.accuracyValue', { meters: Math.round(report.accuracyM) })}
                      </span>
                    ) : null}
                  </div>

                  {!isDeleted && !hasPin ? (
                    <div className="wtp-review-warning wtp-review-warning--missing" role="status">
                      <Icon name="alert" size={18} />
                      <span>{t('review.missingLocationWarning')}</span>
                    </div>
                  ) : null}

                  {!isDeleted && lowAccuracy ? (
                    <div className="wtp-review-warning" role="status">
                      <Icon name="alert" size={18} />
                      <span>{t('review.lowAccuracyWarning', { meters: ACCURACY_WARNING_THRESHOLD_M })}</span>
                    </div>
                  ) : null}

                  {hasPin ? (
                    <p className="wtp-review-coords">
                      {t('review.locationLabel')}: {formatCoordinate(report.lat as number)},{' '}
                      {formatCoordinate(report.lng as number)}
                    </p>
                  ) : null}

                  {report.note ? <p className="wtp-review-note-preview">{report.note}</p> : null}

                  {cardError?.id === report.id ? <Toast tone="error" message={cardError.message} /> : null}
                </div>
              </CaseCard>
            );
          })}
        </section>
      ) : null}

      <Sheet
        open={editing !== null}
        onClose={closeEditor}
        title={editing ? t('review.cardTitle', { type: t(`clues.problemTypeLabel.${editing.type}`) }) : ''}
        description={t('review.confirmAllNotice')}
        closeLabel={t('common.close')}
        actions={
          editing ? (
            <>
              <Button
                variant="primary"
                disabled={!editorHasCoords}
                loading={activeBusyId === editing.reportId}
                loadingLabel={t('review.saving')}
                onClick={() => handleSaveEditor(true)}
              >
                {t('review.confirmAction')}
              </Button>
              <Button
                variant="secondary"
                disabled={activeBusyId === editing.reportId}
                onClick={() => handleSaveEditor(false)}
              >
                {t('common.save')}
              </Button>
              <Button
                variant="danger"
                disabled={activeBusyId === editing.reportId}
                onClick={() => {
                  const found = reports.find((item) => item.id === editing.reportId);
                  if (found) {
                    setDeleteTarget(found);
                  }
                }}
              >
                {t('review.deleteAction')}
              </Button>
            </>
          ) : undefined
        }
      >
        {editing ? (
          <div className="wtp-editor-form">
            {editing.error ? <Toast tone="error" message={editing.error} /> : null}

            <fieldset className="wtp-editor-group">
              <legend className="wtp-editor-label">{t('review.typeLabel')}</legend>
              <div className="wtp-type-grid">
                {PROBLEM_TYPES.map((problemType) => {
                  const selected = editing.type === problemType;
                  return (
                    <button
                      key={problemType}
                      type="button"
                      className="wtp-type-choice"
                      aria-pressed={selected}
                      onClick={() => setEditing({ ...editing, type: problemType, error: null })}
                    >
                      <ClueIcon type={problemType} size={36} />
                      <span>{t(`clues.problemTypeLabel.${problemType}`)}</span>
                      {selected ? (
                        <span className="wtp-type-check" aria-hidden="true">
                          <Icon name="check" size={16} />
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="wtp-editor-group">
              <label className="wtp-editor-label" htmlFor="wtp-review-note">
                <span>{t('review.noteLabel')}</span>
                <span className="wtp-editor-counter">
                  {editing.note.length}/{NOTE_MAX_LENGTH}
                </span>
              </label>
              <textarea
                id="wtp-review-note"
                className="wtp-editor-textarea"
                maxLength={NOTE_MAX_LENGTH}
                placeholder={t('review.notePlaceholder')}
                value={editing.note}
                onChange={(event) =>
                  setEditing({
                    ...editing,
                    note: event.target.value.slice(0, NOTE_MAX_LENGTH),
                  })
                }
              />
            </div>

            <div className="wtp-editor-group">
              <span className="wtp-editor-label">{t('review.locationLabel')}</span>
              <LeafletPinPicker
                lat={parsedLat}
                lng={parsedLng}
                ariaLabel={t('review.locationLabel')}
                hint={t('review.movePinHint')}
                fallbackLabel={t('review.movePinAction')}
                defaultCenter={defaultCenter}
                locateLabel={t('map.locateMeAction')}
                locateFailedLabel={t('errors.locationUnavailable')}
                onLocate={onLocate}
                onPick={(nextLat, nextLng) =>
                  setEditing((current) =>
                    current
                      ? {
                          ...current,
                          latInput: String(nextLat),
                          lngInput: String(nextLng),
                          error: null,
                        }
                      : current,
                  )
                }
              />
              <div className="wtp-coord-grid">
                <label className="wtp-coord-field">
                  <span className="wtp-editor-counter">Lat</span>
                  <input
                    type="number"
                    step="0.00001"
                    min={-90}
                    max={90}
                    aria-label={`${t('review.locationLabel')} lat`}
                    className="wtp-coord-input"
                    value={editing.latInput}
                    onChange={(event) => setEditing({ ...editing, latInput: event.target.value, error: null })}
                  />
                </label>
                <label className="wtp-coord-field">
                  <span className="wtp-editor-counter">Lng</span>
                  <input
                    type="number"
                    step="0.00001"
                    min={-180}
                    max={180}
                    aria-label={`${t('review.locationLabel')} lng`}
                    className="wtp-coord-input"
                    value={editing.lngInput}
                    onChange={(event) => setEditing({ ...editing, lngInput: event.target.value, error: null })}
                  />
                </label>
              </div>
              {!editorHasCoords ? (
                <div className="wtp-review-warning wtp-review-warning--missing" role="status">
                  <Icon name="alert" size={18} />
                  <span>{t('review.missingLocationWarning')}</span>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </Sheet>

      <Sheet
        open={deleteTarget !== null}
        onClose={() => {
          if (deleteTarget && activeBusyId === deleteTarget.id) {
            return;
          }
          setDeleteTarget(null);
        }}
        title={t('review.deleteConfirmTitle')}
        description={t('review.deleteConfirmBody')}
        closeLabel={t('common.close')}
        actions={
          deleteTarget ? (
            <>
              <Button
                variant="danger"
                loading={activeBusyId === deleteTarget.id}
                loadingLabel={t('review.saving')}
                onClick={() =>
                  void runPatch(deleteTarget.id, { status: 'DELETED', version: deleteTarget.version }, 'delete')
                }
              >
                {t('review.deleteConfirmAction')}
              </Button>
              <Button
                variant="secondary"
                disabled={activeBusyId === deleteTarget.id}
                onClick={() => setDeleteTarget(null)}
              >
                {t('review.keepDraft')}
              </Button>
            </>
          ) : undefined
        }
      >
        {deleteTarget ? (
          <p className="wtp-review-empty-text">
            {t('review.cardTitle', { type: t(`clues.problemTypeLabel.${deleteTarget.type}`) })}
          </p>
        ) : null}
      </Sheet>
    </ScreenShell>
  );
}
