import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DownloadScreen } from './DownloadScreen';
import { checkApk, detectPlatform, formatSize, parseApkMeta, resolveApkUrl, shortHash } from './downloadModel';

const APK = 'https://walk.example.org/download/walk-the-plot.apk';
const META = 'https://walk.example.org/download/walk-the-plot.json';
const SHA = 'a'.repeat(56) + '0123abcd';
const meta = {
  versionName: '1.0',
  versionCode: 1,
  sizeBytes: 5_400_000,
  sha256: SHA,
  builtAt: '2026-12-26T10:00:00Z',
};

function reply(status: number, headers: Record<string, string>, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers });
}

function fakeFetch(apk: Response | Error, metaReply?: Response) {
  return vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'HEAD') {
      if (apk instanceof Error) throw apk;
      return apk;
    }
    return metaReply ?? reply(404, { 'content-type': 'text/plain' });
  });
}

describe('downloadModel', () => {
  it('uses VITE_APK_URL when it is https, else this origin', () => {
    expect(resolveApkUrl('https://cdn.example.org/a.apk', 'https://x.vercel.app')).toBe(
      'https://cdn.example.org/a.apk',
    );
    expect(resolveApkUrl('http://evil.example.com/a.apk', 'https://x.vercel.app')).toBe(
      'https://x.vercel.app/download/walk-the-plot.apk',
    );
    expect(resolveApkUrl(undefined, 'https://x.vercel.app')).toBe('https://x.vercel.app/download/walk-the-plot.apk');
  });

  it('detects Android, iPhone and iPadOS', () => {
    expect(detectPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 7)')).toBe('android');
    expect(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('ios');
    expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('ios');
    expect(detectPlatform('Mozilla/5.0 (X11; Linux x86_64)')).toBe('other');
  });

  it('validates metadata and formats it for people', () => {
    expect(parseApkMeta(meta)).toEqual(meta);
    expect(parseApkMeta({ ...meta, sha256: 'nope' })).toBeUndefined();
    expect(formatSize(5_400_000)).toBe('5.1 MB');
    expect(formatSize(2048)).toBe('2 KB');
    expect(shortHash(SHA)).toBe('aaaaaaaa…0123abcd');
  });

  it('treats the SPA fallback (HTML) and 404 as "not published"', async () => {
    const html = fakeFetch(reply(200, { 'content-type': 'text/html' }));
    expect(await checkApk(APK, META, html, true)).toEqual({ kind: 'missing' });
    const notFound = fakeFetch(reply(404, {}));
    expect(await checkApk(APK, META, notFound, true)).toEqual({ kind: 'missing' });
  });

  it('is ready with size from the metadata, or from Content-Length without it', async () => {
    const withMeta = fakeFetch(
      reply(200, { 'content-type': 'application/vnd.android.package-archive' }),
      reply(200, { 'content-type': 'application/json' }, meta),
    );
    expect(await checkApk(APK, META, withMeta, true)).toEqual({ kind: 'ready', sizeBytes: 5_400_000, meta });
    const bare = fakeFetch(
      reply(200, { 'content-type': 'application/vnd.android.package-archive', 'content-length': '123456' }),
    );
    expect(await checkApk(APK, META, bare, true)).toEqual({ kind: 'ready', sizeBytes: 123456, meta: undefined });
  });

  it('reports offline without a request, and errors on network failure or 5xx', async () => {
    const f = fakeFetch(new Error('down'));
    expect(await checkApk(APK, META, f, false)).toEqual({ kind: 'offline' });
    expect(f).not.toHaveBeenCalled();
    expect(await checkApk(APK, META, f, true)).toEqual({ kind: 'error' });
    expect(await checkApk(APK, META, fakeFetch(reply(502, {})), true)).toEqual({ kind: 'error' });
  });
});

describe('DownloadScreen', () => {
  it('offers the download and a QR code on Android when the APK is published', async () => {
    const f = fakeFetch(
      reply(200, { 'content-type': 'application/vnd.android.package-archive' }),
      reply(200, { 'content-type': 'application/json' }, meta),
    );
    render(<DownloadScreen apkUrl={APK} platform="android" fetchImpl={f} />);
    const link = await screen.findByRole('link', { name: /download the app/i });
    expect(link).toHaveAttribute('href', APK);
    expect(link).toHaveTextContent('5.1 MB');
    expect(await screen.findByAltText(/qr code that opens/i)).toBeInTheDocument();
    expect(screen.getByText(/version 1\.0/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /installing it/i })).toBeInTheDocument();
  });

  it('sends iPhone users to the browser version', async () => {
    const f = fakeFetch(reply(200, { 'content-type': 'application/vnd.android.package-archive' }));
    render(<DownloadScreen apkUrl={APK} platform="ios" fetchImpl={f} webAppHref="/" />);
    expect(await screen.findByRole('link', { name: /play in the browser/i })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('link', { name: /download/i })).not.toBeInTheDocument();
  });

  it('says plainly when the app is not published yet, with no QR code', async () => {
    const f = fakeFetch(reply(200, { 'content-type': 'text/html' }));
    render(<DownloadScreen apkUrl={APK} platform="android" fetchImpl={f} />);
    expect(await screen.findByText(/not published yet/i)).toBeInTheDocument();
    expect(screen.queryByAltText(/qr code/i)).not.toBeInTheDocument();
  });

  it('offers a retry when the server does not answer', async () => {
    const f = fakeFetch(new Error('down'));
    render(<DownloadScreen apkUrl={APK} platform="other" fetchImpl={f} />);
    expect(await screen.findByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});
