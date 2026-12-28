// Dev-only preview of the /download page in every state, for screenshots and design review:
//   pnpm dev, then open /src/screens/download/preview.html?state=ready&platform=android
// Not part of the production build (only index.html is built).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../ui/fonts.css';
import { createTranslator, loadLocale } from '../../i18n';
import { DownloadScreen } from './DownloadScreen';
import type { Platform } from './downloadModel';
import { TesterSignup } from './TesterSignup';

const params = new URLSearchParams(window.location.search);
const state = params.get('state') ?? 'ready';
const lang = params.get('lang') ?? 'en';
await loadLocale(lang);
const platform = (params.get('platform') ?? 'android') as Platform;

const meta = {
  versionName: '1.0',
  versionCode: 1,
  sizeBytes: 5_600_000,
  sha256: '3f2a9c41d0be77e1c5a8f0e2d9b4c6a1e7f3d2b8c9a0e1f2d3c4b5a6978e4c1d',
  builtAt: '2026-12-26T10:00:00Z',
};

const fakeFetch = async (_url: string, init?: RequestInit): Promise<Response> => {
  if (state === 'checking') return new Promise<Response>(() => undefined);
  if (state === 'error') throw new Error('down');
  if (init?.method === 'HEAD') {
    return state === 'missing'
      ? new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } })
      : new Response(null, {
          status: 200,
          headers: { 'content-type': 'application/vnd.android.package-archive' },
        });
  }
  return new Response(JSON.stringify(meta), { headers: { 'content-type': 'application/json' } });
};

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <DownloadScreen
        apkUrl="https://walk.example.org/download/walk-the-plot.apk"
        platform={platform}
        fetchImpl={fakeFetch}
        testerSignup={<TesterSignup t={createTranslator(lang)} signUp={async () => undefined} />}
      />
    </StrictMode>,
  );
}
