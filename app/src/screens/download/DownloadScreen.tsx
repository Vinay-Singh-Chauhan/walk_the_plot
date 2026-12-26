import { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { lampStates, svgToDataUri, taraMoods } from '../../ui/art';
import { colors } from '../../ui/tokens';
import '../../ui/tokens/tokens.css';
import './download.css';
import {
  META_PATH,
  checkApk,
  detectPlatform,
  formatSize,
  resolveApkUrl,
  shortHash,
  type ApkStatus,
  type Platform,
} from './downloadModel';

export interface DownloadScreenProps {
  /** Absolute APK URL; defaults to VITE_APK_URL or /download/walk-the-plot.apk on this origin. */
  readonly apkUrl?: string;
  readonly platform?: Platform;
  readonly fetchImpl?: (input: string, init?: RequestInit) => Promise<Response>;
  /** Where "Play in the browser" goes. */
  readonly webAppHref?: string;
}

const taraSrc = svgToDataUri(taraMoods.curious.svg);
const lampDarkSrc = svgToDataUri(lampStates.dark.svg);

function useApkStatus(apkUrl: string, fetchImpl: DownloadScreenProps['fetchImpl']) {
  const [status, setStatus] = useState<ApkStatus>({ kind: 'checking' });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setStatus({ kind: 'checking' });
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let live = true;
    const metaUrl = new URL(META_PATH, apkUrl).toString();
    const doFetch = fetchImpl ?? ((input: string, init?: RequestInit) => fetch(input, init));
    void checkApk(apkUrl, metaUrl, doFetch, navigator.onLine).then((next) => {
      if (live) setStatus(next);
    });
    return () => {
      live = false;
    };
  }, [apkUrl, fetchImpl, attempt]);

  useEffect(() => {
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [retry]);

  return { status, retry };
}

function useQrDataUri(value: string, enabled: boolean): string | undefined {
  const [uri, setUri] = useState<string>();
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    QRCode.toString(value, {
      type: 'svg',
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: colors.plum, light: colors.paper },
    })
      .then((svg) => {
        if (live) setUri(svgToDataUri(svg));
      })
      .catch(() => {
        if (live) setUri(undefined);
      });
    return () => {
      live = false;
    };
  }, [value, enabled]);
  return enabled ? uri : undefined;
}

export function DownloadScreen({ apkUrl, platform, fetchImpl, webAppHref = '/' }: DownloadScreenProps) {
  const url = useMemo(
    () => apkUrl ?? resolveApkUrl(import.meta.env.VITE_APK_URL as string | undefined, window.location.origin),
    [apkUrl],
  );
  const device = useMemo(() => platform ?? detectPlatform(navigator.userAgent, navigator.maxTouchPoints), [platform]);
  const { status, retry } = useApkStatus(url, fetchImpl);
  const ready = status.kind === 'ready';
  const qr = useQrDataUri(url, ready);
  const size = ready && status.sizeBytes ? formatSize(status.sizeBytes) : '';

  return (
    <main className="dl" aria-busy={status.kind === 'checking'}>
      <section className="dl__intro" aria-labelledby="dl-title">
        <img className="dl__tara" src={taraSrc} alt="" width={120} height={120} />
        <h1 id="dl-title" className="dl__title">
          Walk the Plot on your Android phone
        </h1>
        <p className="dl__hindi" lang="hi-Latn">
          Apni gali ka case, ab app mein.
        </p>
        <p className="dl__lede">
          Install the app once, then start a walk from your home screen. It is the same case and the same Inspector Tara
          as the website.
        </p>

        <div className="dl__action" aria-live="polite">
          {status.kind === 'checking' && (
            <button type="button" className="dl__cta" disabled>
              Checking for the app…
            </button>
          )}

          {ready && device !== 'ios' && (
            <>
              <a className="dl__cta" href={url} download="walk-the-plot.apk">
                {device === 'android' ? 'Download the app' : 'Download the APK file'}
                {size && <span className="dl__cta-size">{size}</span>}
              </a>
              {device === 'other' && (
                <p className="dl__hint">On a laptop? Scan the code with your Android phone’s camera instead.</p>
              )}
            </>
          )}

          {ready && device === 'ios' && (
            <>
              <p className="dl__note">The app is for Android. On iPhone, play the same walk in Safari.</p>
              <a className="dl__cta" href={webAppHref}>
                Play in the browser
              </a>
            </>
          )}

          {status.kind === 'missing' && (
            <>
              <p className="dl__note">
                The Android app is not published yet. Play the walk in your browser meanwhile; nothing to install.
              </p>
              <a className="dl__cta" href={webAppHref}>
                Play in the browser
              </a>
            </>
          )}

          {status.kind === 'offline' && (
            <>
              <p className="dl__note">You are offline. Connect to the internet to download the app.</p>
              <button type="button" className="dl__cta" onClick={retry}>
                Try again
              </button>
            </>
          )}

          {status.kind === 'error' && (
            <>
              <p className="dl__note">The download server did not answer. Wait a minute, then try again.</p>
              <button type="button" className="dl__cta" onClick={retry}>
                Try again
              </button>
            </>
          )}
        </div>
      </section>

      <aside className="dl__ticket-wrap" aria-label="QR code for the app">
        {ready ? (
          <figure className="dl__ticket">
            {qr ? (
              <img
                className="dl__qr"
                src={qr}
                alt="QR code that opens the Walk the Plot app download"
                width={232}
                height={232}
              />
            ) : (
              <div className="dl__qr dl__qr--pending" aria-hidden="true" />
            )}
            <figcaption className="dl__ticket-caption">
              Scan with your Android phone’s camera
              {status.meta && (
                <span className="dl__ticket-meta">
                  Version {status.meta.versionName}
                  {size ? `, ${size}` : ''}
                </span>
              )}
            </figcaption>
          </figure>
        ) : (
          <div className="dl__ticket dl__ticket--empty">
            <img src={lampDarkSrc} alt="" width={64} height={140} className="dl__lamp" />
            <p className="dl__ticket-caption">
              {status.kind === 'checking'
                ? 'Looking for the app file…'
                : 'The QR code appears here once the app is ready.'}
            </p>
          </div>
        )}
      </aside>

      <section className="dl__steps" aria-labelledby="dl-steps-title">
        <h2 id="dl-steps-title" className="dl__steps-title">
          Installing it
        </h2>
        <ol className="dl__list">
          <li>
            <span>
              Tap <strong>Download the app</strong>. If your browser warns about APK files, choose Download anyway.
            </span>
          </li>
          <li>
            <span>Open the file from the download notification or your Downloads folder.</span>
          </li>
          <li>
            <span>
              If Android asks, allow <strong>Install unknown apps</strong> for your browser, then go back.
            </span>
          </li>
          <li>
            <span>
              Tap <strong>Install</strong>, open Walk the Plot, and allow the microphone when Tara asks.
            </span>
          </li>
        </ol>
        <p className="dl__fine">
          Install only from this page. The app needs Android 7 or newer, and it works without a microphone too: you can
          answer by tapping.
          {status.kind === 'ready' && status.meta && (
            <>
              {' '}
              File fingerprint (SHA-256): <code>{shortHash(status.meta.sha256)}</code>
            </>
          )}
        </p>
      </section>
    </main>
  );
}

export default DownloadScreen;
