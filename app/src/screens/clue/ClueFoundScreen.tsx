import { useEffect, useRef, type ReactElement } from 'react';
import type { ClueKey, MessageKey, ProblemType, Translator } from '../../i18n/index.ts';
import { Notebook } from '../../notebook/index.ts';
import { Button, CaseCard, ClueIcon, Icon, ScreenShell, Street, Toast, useReducedMotion } from '../../ui/index.ts';
import './clue.css';

export interface SideBySideComparison {
  transcript: string;
  clueKey: ClueKey;
  reportTypes: readonly ProblemType[];
  isDemo?: boolean;
}

export interface ClueFoundScreenProps {
  t: Translator;
  clueKey: ClueKey;
  findings?: readonly ProblemType[];
  draftsSavedCount?: number;
  clueLine?: string;
  sideBySide?: SideBySideComparison;
  loading?: boolean;
  isOffline?: boolean;
  errorMessage?: string;
  reducedMotion?: boolean;
  streetAriaLabel?: string;
  onContinue: () => void;
  onPause?: () => void;
  onEnd?: () => void;
  /** DR8: Tara's notebook, with the object this answer found dropping in. Leave out to hide it. */
  notebook?: { readonly packId: string; readonly found: number; readonly locale: string };
}

const CLUE_LABEL_KEYS: Readonly<Record<ClueKey, MessageKey>> = {
  POTHOLE: 'clues.label.POTHOLE',
  GARBAGE: 'clues.label.GARBAGE',
  STREETLIGHT: 'clues.label.STREETLIGHT',
  CLEAR: 'clues.label.CLEAR',
};

const CLUE_LINE_KEYS: Readonly<Record<ClueKey, MessageKey>> = {
  POTHOLE: 'clues.lines.POTHOLE',
  GARBAGE: 'clues.lines.GARBAGE',
  STREETLIGHT: 'clues.lines.STREETLIGHT',
  CLEAR: 'clues.lines.CLEAR',
};

const PROBLEM_LABEL_KEYS: Readonly<Record<ProblemType, MessageKey>> = {
  POTHOLE: 'clues.problemTypeLabel.POTHOLE',
  GARBAGE: 'clues.problemTypeLabel.GARBAGE',
  STREETLIGHT: 'clues.problemTypeLabel.STREETLIGHT',
};

export function ClueFoundScreen({
  t,
  clueKey,
  findings,
  draftsSavedCount,
  clueLine,
  sideBySide,
  loading = false,
  isOffline = false,
  errorMessage,
  reducedMotion,
  streetAriaLabel,
  onContinue,
  onPause,
  onEnd,
  notebook,
}: ClueFoundScreenProps): ReactElement {
  const isReduced = useReducedMotion(reducedMotion);
  const vibratedRef = useRef(false);

  useEffect(() => {
    if (vibratedRef.current || isReduced) return;
    vibratedRef.current = true;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(40);
      }
    } catch {
      // Vibration is best-effort and may throw in restricted webviews.
    }
  }, [isReduced]);

  const problemFindings: readonly ProblemType[] =
    findings && findings.length > 0 ? findings : clueKey === 'CLEAR' ? [] : [clueKey];

  const effectiveDraftCount = draftsSavedCount ?? problemFindings.length;
  const isClear = clueKey === 'CLEAR' && effectiveDraftCount === 0;
  const hasStreetlight =
    clueKey === 'STREETLIGHT' ||
    problemFindings.includes('STREETLIGHT') ||
    Boolean(sideBySide?.reportTypes.includes('STREETLIGHT'));

  const hasPothole =
    clueKey === 'POTHOLE' ||
    problemFindings.includes('POTHOLE') ||
    Boolean(sideBySide?.reportTypes.includes('POTHOLE'));
  // With the notebook the card would cover the road, so it drops what it repeats: the top bar's
  // "Clue added", the title's own chip, the notebook's heading (the tab names it) and the hint.
  const compact = Boolean(notebook);
  const statusTone = isClear ? 'sage' : hasStreetlight ? 'coral' : 'orange';
  const statusLabel = isClear ? t('clues.outcomeLabel.CLEAR') : t('clueFound.eyebrow');

  const topBar = (
    <div className="wtp-clue-topbar">
      <div className="wtp-clue-badge-pill" role="status" aria-live="polite">
        <Icon name="check" size={16} />
        <span>{t('clueFound.eyebrow')}</span>
      </div>

      {onPause || onEnd ? (
        <div className="wtp-clue-controls">
          {onPause ? (
            <Button
              variant="secondary"
              className="wtp-clue-control-btn"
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
              className="wtp-clue-control-btn"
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
          darkLamp={hasStreetlight}
          clueType={clueKey}
          cluePillLabel={hasStreetlight ? t('clues.label.STREETLIGHT') : undefined}
          pothole={hasPothole}
          taraMood="pleased"
          reducedMotion={isReduced}
          ariaLabel={streetAriaLabel ?? t('walk.title')}
        />
      }
      topBar={topBar}
      glassDock={false}
    >
      <div className="wtp-clue-dock" data-clue-key={clueKey} data-dark-lamp={hasStreetlight ? 'true' : 'false'}>
        {isOffline ? (
          <Toast tone="warning" title={t('offline.bannerTitle')} message={t('clueFound.savedLocally')} />
        ) : null}

        {errorMessage ? <Toast tone="error" message={errorMessage} /> : null}

        <CaseCard
          tabBadge={t('clueFound.notebookLabel')}
          clueType={clueKey}
          title={t(CLUE_LABEL_KEYS[clueKey])}
          subtitle={t('clueFound.addedToNotebook')}
          statusLabel={compact ? undefined : statusLabel}
          statusTone={statusTone}
          actions={
            <div className="wtp-clue-actions">
              <Button
                variant="primary"
                fullWidth
                loading={loading}
                loadingLabel={t('common.loading')}
                onClick={onContinue}
                icon={<Icon name="chevron-right" size={20} />}
              >
                {t('clueFound.continueAction')}
              </Button>
              {compact ? null : <p className="wtp-clue-next-hint">{t('clueFound.nextBeatHint')}</p>}
            </div>
          }
        >
          <p className="wtp-clue-line">{clueLine ?? t(CLUE_LINE_KEYS[clueKey])}</p>

          {notebook ? (
            <Notebook
              packId={notebook.packId}
              found={notebook.found}
              locale={notebook.locale}
              dropNewest
              hideTitle
              reducedMotion={isReduced}
            />
          ) : null}

          <div
            className={['wtp-clue-summary-row', isClear ? 'wtp-clue-summary-row--clear' : ''].filter(Boolean).join(' ')}
            role="status"
          >
            <span className="wtp-clue-summary-icon" aria-hidden="true">
              <Icon name="check" size={16} />
            </span>
            <span>
              {isClear
                ? t('clueFound.noReportCreated')
                : effectiveDraftCount > 1
                  ? t('clueFound.multipleSaved', { count: effectiveDraftCount })
                  : t('clueFound.savedLocally')}
            </span>
          </div>

          {problemFindings.length > (compact ? 1 : 0) ? (
            <>
              <ul className="wtp-clue-findings" aria-label={t('clueFound.problemLabel')}>
                {problemFindings.map((type, idx) => (
                  <li key={`${type}-${idx}`} className="wtp-clue-finding-chip">
                    <ClueIcon type={type} size={18} />
                    <span>{t(PROBLEM_LABEL_KEYS[type])}</span>
                  </li>
                ))}
              </ul>
              {problemFindings.length > 1 ? <p className="wtp-clue-multi-note">{t('clues.multipleIntro')}</p> : null}
            </>
          ) : null}

          {sideBySide ? (
            <section className="wtp-clue-compare" aria-label={t('demo.sideBySideTitle')}>
              <div className="wtp-clue-compare-head">
                <h3 className="wtp-clue-compare-title">{t('demo.sideBySideTitle')}</h3>
                {sideBySide.isDemo ? (
                  <span className="wtp-pill wtp-pill--lavender">{t('review.demoBadge')}</span>
                ) : null}
              </div>

              <div className="wtp-clue-compare-grid">
                <div className="wtp-clue-compare-cell">
                  <p className="wtp-clue-compare-label">{t('demo.transcriptColumn')}</p>
                  <p className="wtp-clue-compare-value">{sideBySide.transcript}</p>
                </div>

                <div className="wtp-clue-compare-cell">
                  <p className="wtp-clue-compare-label">{t('demo.clueColumn')}</p>
                  <p className="wtp-clue-compare-value">
                    <ClueIcon type={sideBySide.clueKey} size={22} />
                    <span>{t(CLUE_LABEL_KEYS[sideBySide.clueKey])}</span>
                  </p>
                </div>

                <div className="wtp-clue-compare-cell">
                  <p className="wtp-clue-compare-label">{t('demo.reportColumn')}</p>
                  <p className="wtp-clue-compare-value">
                    {sideBySide.reportTypes.length === 0
                      ? t('demo.noReportValue')
                      : sideBySide.reportTypes.map((type) => t(PROBLEM_LABEL_KEYS[type])).join(', ')}
                  </p>
                </div>
              </div>

              {sideBySide.isDemo ? <p className="wtp-clue-demo-note">{t('demo.notOnPublicMap')}</p> : null}
            </section>
          ) : null}
        </CaseCard>
      </div>
    </ScreenShell>
  );
}

export default ClueFoundScreen;
