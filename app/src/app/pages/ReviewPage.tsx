import { useCallback, useEffect, useState, type ReactElement } from 'react';
import type { ApiClient, Report, ReportPatch } from '../../api/client.ts';
import type { Translator } from '../../i18n/index.ts';
import type { OfflineStore } from '../../offline/index.ts';
import { ReviewScreen } from '../../screens/review/index.ts';
import { isConflict, isUnauthorized, toMessage, type AppMessage } from '../errors.ts';
import { findHere, findHereQuietly, type Place } from '../here.ts';
import { findCredentials, timeoutSignal, type LiveSession, type WalkCredentials } from '../session.ts';

export interface ReviewPageProps {
  readonly t: Translator;
  readonly api: ApiClient;
  readonly store: OfflineStore;
  readonly session: LiveSession | null;
  readonly storage: Storage | null;
  readonly online: boolean;
  readonly onOpenComplaint: (reportId: string) => void;
  readonly onOpenMap: () => void;
  readonly onBack: () => void;
}

interface Loaded {
  readonly credentials: WalkCredentials;
  readonly reports: readonly Report[];
}

export function ReviewPage({
  t,
  api,
  store,
  session,
  storage,
  online,
  onOpenComplaint,
  onOpenMap,
  onBack,
}: ReviewPageProps): ReactElement {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<AppMessage | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [here, setHere] = useState<Place | null>(null);

  // Where the pin map opens for a draft without a place. It never asks for permission by itself.
  useEffect(() => {
    let live = true;
    void findHereQuietly(storage).then((place) => {
      if (live) setHere(place);
    });
    return () => {
      live = false;
    };
  }, [storage]);

  const fetchReports = useCallback(
    async (credentials: WalkCredentials) =>
      (await api.getSummary(credentials.walkId, credentials.token, { signal: timeoutSignal() })).reports,
    [api],
  );

  // `online` is a dependency on purpose: coming back online loads again.
  useEffect(() => {
    let live = true;
    void (async () => {
      const credentials = await findCredentials(session, store);
      if (!credentials) {
        if (live) setError({ key: 'errors.walkNotFound' });
        return;
      }
      try {
        const reports = await fetchReports(credentials);
        if (!live) return;
        setLoaded({ credentials, reports });
        setError(null);
      } catch (cause) {
        if (live) setError(toMessage(cause));
      }
    })();
    return () => {
      live = false;
    };
  }, [session, store, fetchReports, online, attempt]);

  const patchReport = async (reportId: string, patch: ReportPatch) => {
    if (!loaded) return;
    const { credentials } = loaded;
    setConfirmed(false);
    try {
      const updated = await api.patchReport(reportId, credentials.token, patch, { signal: timeoutSignal() });
      setLoaded((current) =>
        current
          ? {
              ...current,
              reports: current.reports.flatMap((report) =>
                report.id !== reportId ? [report] : updated.status === 'DELETED' ? [] : [updated],
              ),
            }
          : current,
      );
      setConfirmed(patch.status === 'CONFIRMED');
    } catch (cause) {
      if (isConflict(cause)) {
        // Fetch the newer version now, so the next try carries the right one.
        const reports = await fetchReports(credentials).catch(() => null);
        if (reports) setLoaded({ credentials, reports });
      }
      if (isUnauthorized(cause)) {
        setLoaded(null);
        setError(toMessage(cause));
      }
      throw cause; // the screen shows it on the card or in the editor
    }
  };

  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };

  return (
    <ReviewScreen
      t={t}
      reports={loaded?.reports ?? []}
      state={loaded ? (online ? 'ready' : 'offline') : error ? 'error' : 'loading'}
      errorMessage={error ? t(error.key, error.params) : undefined}
      toast={confirmed ? { tone: 'success', message: t('review.confirmedBadge') } : null}
      onDismissToast={() => setConfirmed(false)}
      onRetry={retry}
      onPatchReport={patchReport}
      defaultCenter={here ?? undefined}
      onLocate={() => findHere(storage)}
      onOpenComplaint={(report) => onOpenComplaint(report.id)}
      onOpenMap={onOpenMap}
      onBack={onBack}
    />
  );
}
