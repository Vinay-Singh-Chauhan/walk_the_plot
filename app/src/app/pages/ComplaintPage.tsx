import { useEffect, useState, type ReactElement } from 'react';
import type { ApiClient, Complaint, Report } from '../../api/client.ts';
import { LOCALE_METADATA, SUPPORTED_LOCALES, type Translator } from '../../i18n/index.ts';
import type { OfflineStore } from '../../offline/index.ts';
import { ComplaintScreen, type ComplaintLanguage } from '../../screens/complaint/index.ts';
import { toMessage, type AppMessage } from '../errors.ts';
import { findCredentials, timeoutSignal, type LiveSession, type WalkCredentials } from '../session.ts';

/** The server has a complaint template for each of these (server/src/main/resources/complaint-templates). */
const COMPLAINT_LANGUAGES = SUPPORTED_LOCALES.map((code) => ({ code, label: LOCALE_METADATA[code].nativeName }));

export interface ComplaintPageProps {
  readonly t: Translator;
  readonly api: ApiClient;
  readonly store: OfflineStore;
  readonly session: LiveSession | null;
  readonly reportId: string;
  readonly online: boolean;
  readonly onBack: () => void;
}

export function ComplaintPage({ t, api, store, session, reportId, online, onBack }: ComplaintPageProps): ReactElement {
  const [credentials, setCredentials] = useState<WalkCredentials | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<AppMessage | null>(null);
  const [language, setLanguage] = useState<ComplaintLanguage>(t.locale);

  useEffect(() => {
    let live = true;
    void (async () => {
      const found = await findCredentials(session, store);
      if (!live) return;
      setCredentials(found);
      if (!found) {
        setError({ key: 'errors.walkNotFound' });
        return;
      }
      try {
        const summary = await api.getSummary(found.walkId, found.token, { signal: timeoutSignal() });
        if (live) setReport(summary.reports.find((item) => item.id === reportId) ?? null);
      } catch {
        // Only the report card needs the summary. Writing reports its own errors.
      }
    })();
    return () => {
      live = false;
    };
  }, [api, store, session, reportId, online]);

  const generate = async (chosen: ComplaintLanguage): Promise<Complaint | undefined> => {
    if (!credentials) return undefined;
    setError(null);
    try {
      return await api.createComplaint(reportId, credentials.token, { language: chosen }, { signal: timeoutSignal() });
    } catch (cause) {
      setError(toMessage(cause));
      return undefined;
    }
  };

  return (
    <ComplaintScreen
      t={t}
      report={report}
      language={language}
      languages={COMPLAINT_LANGUAGES}
      onChangeLanguage={setLanguage}
      state={error ? 'error' : online ? 'ready' : 'offline'}
      errorMessage={error ? t(error.key, error.params) : undefined}
      onGenerate={generate}
      onBack={onBack}
    />
  );
}
