/**
 * Pure helpers for the /download page: where the APK lives, which phone is looking, and whether
 * the APK has been published. No React here, so every rule is unit-tested without a browser.
 */

export const DEFAULT_APK_PATH = '/download/walk-the-plot.apk';
export const META_PATH = '/download/walk-the-plot.json';

export type Platform = 'android' | 'ios' | 'other';

export interface ApkMeta {
  readonly versionName: string;
  readonly versionCode: number;
  readonly sizeBytes: number;
  readonly sha256: string;
  readonly builtAt: string;
}

export type ApkStatus =
  | { readonly kind: 'checking' }
  | { readonly kind: 'ready'; readonly sizeBytes?: number; readonly meta?: ApkMeta }
  | { readonly kind: 'missing' }
  | { readonly kind: 'offline' }
  | { readonly kind: 'error' };

/** Absolute APK URL. `VITE_APK_URL` wins (for example a VPS URL while the page runs on Vercel). */
export function resolveApkUrl(configured: string | undefined, origin: string): string {
  const value = (configured ?? '').trim();
  if (value) {
    try {
      const url = new URL(value, origin);
      if (url.protocol === 'https:' || url.hostname === 'localhost') return url.toString();
    } catch {
      // fall through to the default
    }
  }
  return new URL(DEFAULT_APK_PATH, origin).toString();
}

export function detectPlatform(userAgent: string, maxTouchPoints = 0): Platform {
  const ua = userAgent.toLowerCase();
  if (ua.includes('android')) return 'android';
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  // iPadOS reports itself as a Mac with touch.
  if (ua.includes('macintosh') && maxTouchPoints > 1) return 'ios';
  return 'other';
}

export function parseApkMeta(value: unknown): ApkMeta | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const v = value as Record<string, unknown>;
  const ok =
    typeof v.versionName === 'string' &&
    typeof v.versionCode === 'number' &&
    typeof v.sizeBytes === 'number' &&
    v.sizeBytes > 0 &&
    typeof v.sha256 === 'string' &&
    /^[0-9a-f]{64}$/.test(v.sha256) &&
    typeof v.builtAt === 'string';
  if (!ok) return undefined;
  return {
    versionName: v.versionName as string,
    versionCode: v.versionCode as number,
    sizeBytes: v.sizeBytes as number,
    sha256: v.sha256 as string,
    builtAt: v.builtAt as string,
  };
}

/** "12.4 MB" style size for people, not bytes. */
export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Groups a SHA-256 for reading aloud or comparing by eye: first and last 8 characters. */
export function shortHash(sha256: string): string {
  return `${sha256.slice(0, 8)}…${sha256.slice(-8)}`;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Asks the server whether the APK is there. A missing file on our hosts comes back either as 404
 * (Vercel) or as the app's own index.html (the SPA fallback), so an HTML reply also means "missing".
 */
export async function checkApk(
  apkUrl: string,
  metaUrl: string,
  fetchImpl: FetchLike,
  online: boolean,
): Promise<ApkStatus> {
  if (!online) return { kind: 'offline' };
  let head: Response;
  try {
    head = await fetchImpl(apkUrl, { method: 'HEAD', cache: 'no-store' });
  } catch {
    return { kind: 'error' };
  }
  const type = (head.headers.get('content-type') ?? '').toLowerCase();
  if (head.status === 404 || (head.ok && type.includes('text/html'))) return { kind: 'missing' };
  if (!head.ok) return { kind: 'error' };

  const length = Number(head.headers.get('content-length'));
  let meta: ApkMeta | undefined;
  try {
    const res = await fetchImpl(metaUrl, { cache: 'no-store' });
    const metaType = (res.headers.get('content-type') ?? '').toLowerCase();
    if (res.ok && metaType.includes('json')) meta = parseApkMeta(await res.json());
  } catch {
    // The version details are a nicety; the download still works without them.
  }
  const sizeBytes = meta?.sizeBytes ?? (length > 0 ? length : undefined);
  return { kind: 'ready', sizeBytes, meta };
}
