import { useId, useMemo, useState, type ReactElement } from 'react';
import type { components } from '../../api/schema.d.ts';
import type { Translator } from '../../i18n/index.ts';
import { Button, CaseCard, Icon, ScreenShell, TaraAvatar, Toast, type ToastTone } from '../../ui/index.ts';
import './complaint.css';

export type Complaint = components['schemas']['Complaint'];
export type ComplaintLanguage = components['schemas']['ComplaintLanguage'];
export type Report = components['schemas']['Report'];
export type ComplaintViewState = 'ready' | 'loading' | 'offline' | 'error';

export interface ComplaintLanguageOption {
  readonly code: ComplaintLanguage;
  readonly label: string;
}

export interface ComplaintSharePayload {
  readonly title: string;
  readonly text: string;
}

export interface ComplaintScreenProps {
  t: Translator;
  report?: Report | null;
  complaint?: Complaint | null;
  text?: string;
  language?: ComplaintLanguage;
  languages?: readonly ComplaintLanguageOption[];
  state?: ComplaintViewState;
  isGenerating?: boolean;
  isFallbackTemplate?: boolean;
  errorMessage?: string;
  offlineNotice?: string;
  onChangeText?: (nextText: string) => void;
  onChangeLanguage?: (nextLanguage: ComplaintLanguage) => void;
  onGenerate: (language: ComplaintLanguage) => Promise<Complaint | undefined> | Complaint | undefined;
  onShare?: (payload: ComplaintSharePayload) => Promise<void> | void;
  onBack: () => void;
}

function formatDate(iso: string, bcp47: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  try {
    return new Intl.DateTimeFormat(bcp47, { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
  } catch {
    return iso.slice(0, 10);
  }
}

async function copyWithFallback(text: string): Promise<boolean> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy.
  }

  try {
    if (typeof document === 'undefined') {
      return false;
    }
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    const ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
    document.body.removeChild(helper);
    return ok;
  } catch {
    return false;
  }
}

function isAbortError(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { name?: string }).name === 'AbortError');
}

export function ComplaintScreen({
  t,
  report = null,
  complaint = null,
  text,
  language,
  languages,
  state = 'ready',
  isGenerating = false,
  isFallbackTemplate = false,
  errorMessage,
  offlineNotice,
  onChangeText,
  onChangeLanguage,
  onGenerate,
  onShare,
  onBack,
}: ComplaintScreenProps): ReactElement {
  const languageSelectId = useId();
  const textareaId = useId();

  const languageOptions = useMemo<readonly ComplaintLanguageOption[]>(() => {
    if (languages && languages.length > 0) {
      return languages;
    }
    return [
      { code: 'hi', label: t('complaint.languageHindi') },
      { code: 'en', label: t('complaint.languageEnglish') },
    ];
  }, [languages, t]);

  const initialLanguage = language ?? complaint?.language ?? languageOptions[0]?.code ?? t.locale;
  const [localLanguage, setLocalLanguage] = useState<ComplaintLanguage>(initialLanguage);
  const [localText, setLocalText] = useState<string>(text ?? complaint?.text ?? '');
  const [localGenerating, setLocalGenerating] = useState(false);
  const [toast, setToast] = useState<{ readonly tone: ToastTone; readonly message: string } | null>(null);

  const selectedLanguage = language ?? localLanguage;
  const currentText = text ?? localText;
  const generating = isGenerating || localGenerating;
  const hasText = currentText.trim().length > 0;

  // Adopt a newly generated complaint while rendering, so edits made since the last one are not re-synced by effects.
  const [syncedComplaint, setSyncedComplaint] = useState(complaint);
  if (complaint !== syncedComplaint) {
    setSyncedComplaint(complaint);
    if (complaint && (complaint.text !== syncedComplaint?.text || complaint.language !== syncedComplaint.language)) {
      setLocalText(complaint.text);
      setLocalLanguage(complaint.language);
    }
  }

  const handleLanguageChange = (nextLanguage: ComplaintLanguage): void => {
    if (language === undefined) {
      setLocalLanguage(nextLanguage);
    }
    onChangeLanguage?.(nextLanguage);
  };

  const handleTextChange = (nextText: string): void => {
    if (text === undefined) {
      setLocalText(nextText);
    }
    onChangeText?.(nextText);
  };

  const handleGenerate = async (): Promise<void> => {
    setToast(null);
    setLocalGenerating(true);
    try {
      const result = await onGenerate(selectedLanguage);
      if (result && typeof result.text === 'string') {
        handleTextChange(result.text);
        if (result.language) {
          handleLanguageChange(result.language);
        }
      }
    } catch {
      setToast({ tone: 'error', message: t('complaint.errorState') });
    } finally {
      setLocalGenerating(false);
    }
  };

  const handleCopy = async (): Promise<void> => {
    if (!hasText) {
      return;
    }
    const ok = await copyWithFallback(currentText);
    setToast(
      ok
        ? { tone: 'success', message: t('complaint.copiedMessage') }
        : { tone: 'error', message: t('errors.clipboardFailed') },
    );
  };

  const handleShare = async (): Promise<void> => {
    if (!hasText) {
      return;
    }
    const payload: ComplaintSharePayload = {
      title: t('complaint.shareTitle'),
      text: currentText,
    };

    try {
      if (onShare) {
        await onShare(payload);
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share(payload);
        return;
      }
      const copied = await copyWithFallback(currentText);
      setToast({
        tone: copied ? 'warning' : 'error',
        message: copied ? t('complaint.shareFailed') : t('errors.clipboardFailed'),
      });
    } catch (err) {
      if (isAbortError(err)) {
        return;
      }
      setToast({ tone: 'warning', message: t('complaint.shareFailed') });
    }
  };

  const stage = (
    <header className="wtp-complaint-stage">
      <div className="wtp-complaint-topbar">
        <Button variant="secondary" icon={<Icon name="arrow-left" size={20} />} onClick={onBack}>
          {t('common.back')}
        </Button>
      </div>

      <div className="wtp-complaint-hero">
        <TaraAvatar mood="pleased" size={64} />
        <div className="wtp-complaint-hero-copy">
          <h1 className="wtp-complaint-title">{t('complaint.title')}</h1>
          <p className="wtp-complaint-subtitle">{t('complaint.subtitle')}</p>
        </div>
      </div>

      {report ? (
        <CaseCard
          clueType={report.type}
          title={t(`clues.problemTypeLabel.${report.type}`)}
          subtitle={t('review.reportedOn', { date: formatDate(report.createdAt, t.meta.bcp47) })}
          statusLabel={t(`reportStatus.${report.status}`)}
          statusTone={report.status === 'CONFIRMED' ? 'sage' : report.status === 'FIXED' ? 'lavender' : 'orange'}
        >
          {report.note ? <p className="wtp-complaint-empty">{report.note}</p> : null}
        </CaseCard>
      ) : null}

      <div className="wtp-complaint-facts">
        <p className="wtp-complaint-fact-line">
          <Icon name="check" size={18} />
          <span>{t('complaint.factsOnlyNotice')}</span>
        </p>
        <p className="wtp-complaint-fact-line">
          <Icon name="info" size={18} />
          <span>{t('complaint.inspectRequestNote')}</span>
        </p>
      </div>
    </header>
  );

  return (
    <ScreenShell variant="split" stage={stage} glassDock={false} className="wtp-complaint-shell">
      <div className="wtp-complaint-sheet">
        {toast ? (
          <Toast
            tone={toast.tone}
            message={toast.message}
            dismissLabel={t('common.close')}
            onDismiss={() => setToast(null)}
          />
        ) : null}

        {state === 'offline' ? (
          <Toast tone="warning" title={t('offline.bannerTitle')} message={offlineNotice ?? t('offline.bannerBody')} />
        ) : null}

        {isFallbackTemplate ? <Toast tone="info" message={t('complaint.templateFallbackNotice')} /> : null}

        {state === 'error' ? (
          <CaseCard title={t('complaint.errorState')} statusTone="coral">
            <Toast tone="error" message={errorMessage ?? t('complaint.errorState')} />
            <Button
              variant="primary"
              loading={generating}
              loadingLabel={t('complaint.generating')}
              onClick={() => void handleGenerate()}
            >
              {t('common.retry')}
            </Button>
          </CaseCard>
        ) : null}

        <div className="wtp-complaint-field">
          <label className="wtp-complaint-label" htmlFor={languageSelectId}>
            <Icon name="globe" size={18} />
            <span>{t('complaint.languageLabel')}</span>
          </label>
          <div className="wtp-complaint-select-wrap">
            <select
              id={languageSelectId}
              className="wtp-complaint-select"
              value={selectedLanguage}
              disabled={generating || state === 'loading'}
              onChange={(event) => handleLanguageChange(event.target.value)}
            >
              {languageOptions.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.label}
                </option>
              ))}
            </select>
            <span className="wtp-complaint-select-icon" aria-hidden="true">
              <Icon name="chevron-right" size={18} />
            </span>
          </div>
        </div>

        {state === 'loading' ? (
          <div className="wtp-complaint-skeleton" aria-busy="true" aria-label={t('complaint.generating')}>
            <p className="wtp-complaint-empty">{t('complaint.generating')}</p>
            <div className="wtp-complaint-skeleton-line" aria-hidden="true" />
            <div className="wtp-complaint-skeleton-line" aria-hidden="true" />
            <div className="wtp-complaint-skeleton-line wtp-complaint-skeleton-line--short" aria-hidden="true" />
          </div>
        ) : (
          <div className="wtp-complaint-field">
            <label className="wtp-complaint-label" htmlFor={textareaId}>
              <span>{t('complaint.title')}</span>
            </label>
            <textarea
              id={textareaId}
              className="wtp-complaint-textarea"
              value={currentText}
              placeholder={t('complaint.emptyState')}
              disabled={generating}
              onChange={(event) => handleTextChange(event.target.value)}
            />
            {!hasText ? <p className="wtp-complaint-empty">{t('complaint.emptyState')}</p> : null}
          </div>
        )}

        <p className="wtp-complaint-edit-hint">
          <Icon name="info" size={18} />
          <span>{t('complaint.editHint')}</span>
        </p>

        <div className="wtp-complaint-actions">
          <Button
            variant="secondary"
            className="wtp-btn--wide"
            loading={generating}
            loadingLabel={t('complaint.generating')}
            disabled={state === 'loading'}
            onClick={() => void handleGenerate()}
          >
            {hasText ? t('complaint.regenerateAction') : t('complaint.generateAction')}
          </Button>
          <Button
            variant="secondary"
            icon={<Icon name="copy" size={20} />}
            disabled={!hasText || generating || state === 'loading'}
            onClick={() => void handleCopy()}
          >
            {t('complaint.copyAction')}
          </Button>
          <Button
            variant="primary"
            icon={<Icon name="share" size={20} />}
            disabled={!hasText || generating || state === 'loading'}
            onClick={() => void handleShare()}
          >
            {t('complaint.shareAction')}
          </Button>
        </div>
      </div>
    </ScreenShell>
  );
}
