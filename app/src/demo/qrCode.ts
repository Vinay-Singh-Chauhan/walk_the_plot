import QRCode from 'qrcode';

export const DEFAULT_QR_COLORS = {
  dark: '#3B2F4A',
  light: '#FFFDF9',
} as const;

export interface HandoffQrOptions {
  readonly width?: number;
  readonly margin?: number;
  readonly errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
  readonly darkColor?: string;
  readonly lightColor?: string;
}

export interface PhoneWalkUrlParams {
  /** Optional BCP 47 language tag passed by the caller. */
  readonly lang?: string;
  /** Optional relative app path starting with a single '/'. */
  readonly path?: string;
  /** Optional pack slug override. */
  readonly pack?: string;
}

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

function validateHttpUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid handoff URL');
  }
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new Error(`Unsupported handoff URL protocol: ${parsed.protocol}`);
  }
  return parsed;
}

/**
 * Generates a PNG data URL QR code for handing off from laptop desk mode
 * to the phone start screen. Only http: and https: URLs are allowed.
 */
export async function generateHandoffQrDataUrl(targetUrl: string, opts: HandoffQrOptions = {}): Promise<string> {
  const safeUrl = validateHttpUrl(targetUrl);
  return QRCode.toDataURL(safeUrl.toString(), {
    type: 'image/png',
    width: opts.width ?? 256,
    margin: opts.margin ?? 2,
    errorCorrectionLevel: opts.errorCorrectionLevel ?? 'M',
    color: {
      dark: opts.darkColor ?? DEFAULT_QR_COLORS.dark,
      light: opts.lightColor ?? DEFAULT_QR_COLORS.light,
    },
  });
}

/**
 * Builds the phone start URL for the QR handoff.
 * Walk tokens are intentionally never accepted or placed in the URL.
 */
export function buildPhoneWalkUrl(origin: string, params: PhoneWalkUrlParams = {}): string {
  const url = validateHttpUrl(origin);
  url.search = '';
  url.hash = '';

  const path = params.path ?? '/';
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error('Handoff path must be a relative path starting with a single "/"');
  }
  url.pathname = path;

  const lang = params.lang?.trim();
  if (lang) {
    url.searchParams.set('lang', lang);
  }

  const pack = params.pack?.trim();
  if (pack) {
    url.searchParams.set('pack', pack);
  }

  return url.toString();
}
