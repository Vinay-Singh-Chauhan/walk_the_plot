import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import type { ApiClient, BBox, PublicReport } from '../../api/client.ts';
import type { Translator } from '../../i18n/index.ts';
import { MapScreen, formatPublicReportDate } from '../../screens/map/index.ts';
import { Toast, type ToastTone } from '../../ui/index.ts';
import { INITIAL_BBOX, parseBbox } from '../bbox.ts';
import { findHere, findHereQuietly, type Place } from '../here.ts';
import { toMessage, type AppMessage } from '../errors.ts';
import { timeoutController } from '../session.ts';

export const MAP_DEBOUNCE_MS = 400;

export interface MapPageProps {
  readonly t: Translator;
  readonly api: ApiClient;
  readonly storage: Storage | null;
  readonly online: boolean;
  readonly onBack: () => void;
}

export function MapPage({ t, api, storage, online, onBack }: MapPageProps): ReactElement {
  const [reports, setReports] = useState<readonly PublicReport[] | null>(null);
  const [error, setError] = useState<AppMessage | null>(null);
  const [notice, setNotice] = useState<{ readonly tone: ToastTone; readonly message: string } | null>(null);
  const [center, setCenter] = useState<Place | null>(null);
  const bbox = useRef<BBox>(INITIAL_BBOX);
  const request = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const load = useCallback(async () => {
    request.current?.abort();
    const mine = timeoutController();
    request.current = mine;
    try {
      const next = (await api.listPublicReports(bbox.current, { signal: mine.signal })).reports;
      if (request.current !== mine) return;
      // The map refits whenever this array changes, so keep the old one when nothing did.
      setReports((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
      setError(null);
    } catch (cause) {
      if (request.current === mine) setError(toMessage(cause));
    }
  }, [api]);

  // `online` is a dependency on purpose: coming back online loads again.
  useEffect(() => {
    void load();
    return () => {
      clearTimeout(timer.current);
      request.current?.abort();
      request.current = null;
    };
  }, [load, online]);

  // Opens near the walker if location was allowed before. It never asks by itself.
  useEffect(() => {
    let live = true;
    void findHereQuietly(storage).then((here) => {
      if (live && here) setCenter((current) => current ?? here);
    });
    return () => {
      live = false;
    };
  }, [storage]);

  const locate = async () => {
    const here = await findHere(storage);
    if (here) setCenter(here);
    else setNotice({ tone: 'warning', message: t('errors.locationUnavailable') });
  };

  const onBoundsChange = useCallback(
    (text: string) => {
      const next = parseBbox(text);
      if (!next || next.join() === bbox.current.join()) return;
      bbox.current = next;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void load(), MAP_DEBOUNCE_MS);
    },
    [load],
  );

  const retry = () => {
    setError(null);
    void load();
  };

  const share = async (report: PublicReport) => {
    const text = [
      t('map.reportType', { type: t(`clues.problemTypeLabel.${report.type}`) }),
      t('map.reportedByWalker'),
      t('map.reportedDate', { date: formatPublicReportDate(report.reportedDate, t.meta.bcp47) }),
      `https://www.openstreetmap.org/?mlat=${report.lat}&mlon=${report.lng}#map=18/${report.lat}/${report.lng}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setNotice({ tone: 'success', message: t('common.copied') });
    } catch {
      setNotice({ tone: 'error', message: t('errors.generic') });
    }
  };

  // Offline with nothing loaded is an error: an empty list would claim there are no reports here.
  const state = error && (online || !reports) ? 'error' : !reports ? 'loading' : online ? 'ready' : 'offline';

  return (
    <>
      <MapScreen
        t={t}
        reports={reports ?? []}
        state={state}
        errorMessage={error ? t(error.key, error.params) : undefined}
        onBoundsChange={onBoundsChange}
        center={center}
        onLocate={() => void locate()}
        onShareReport={(report) => void share(report)}
        onRetry={retry}
        onBack={onBack}
      />
      {notice ? (
        <div className="wtp-app-notice">
          <Toast
            tone={notice.tone}
            message={notice.message}
            dismissLabel={t('common.close')}
            onDismiss={() => setNotice(null)}
          />
        </div>
      ) : null}
    </>
  );
}
