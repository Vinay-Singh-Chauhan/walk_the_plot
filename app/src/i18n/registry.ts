import { enLocalePack } from './locales/en.ts';
import { hiLocalePack } from './locales/hi.ts';
import type {
  LocaleMeta,
  LocalePack,
  MessageCatalog,
  MessageKey,
  SupportedLocale,
  TranslationParams,
  Translator,
} from './types.ts';

export const DEFAULT_LOCALE: SupportedLocale = 'en';
export const LOCALE_STORAGE_KEY = 'wtp.locale';

function draft<TCode extends SupportedLocale>(code: TCode, nativeName: string, englishName: string): LocaleMeta<TCode> {
  const packSlug = `gayab-ghanti-${code}`;
  return { code, bcp47: `${code}-IN`, nativeName, englishName, beta: true, packSlug, direction: 'ltr' };
}

/** English and Hindi come first, then the rest by English name. Texts beyond those two load when chosen. */
export const LOCALE_METADATA: { readonly [K in SupportedLocale]: LocaleMeta<K> } = {
  en: enLocalePack.meta,
  hi: hiLocalePack.meta,
  bn: draft('bn', 'বাংলা', 'Bengali'),
  gu: draft('gu', 'ગુજરાતી', 'Gujarati'),
  kn: draft('kn', 'ಕನ್ನಡ', 'Kannada'),
  ml: draft('ml', 'മലയാളം', 'Malayalam'),
  mr: draft('mr', 'मराठी', 'Marathi'),
  od: draft('od', 'ଓଡ଼ିଆ', 'Odia'),
  pa: draft('pa', 'ਪੰਜਾਬੀ', 'Punjabi'),
  ta: draft('ta', 'தமிழ்', 'Tamil'),
  te: draft('te', 'తెలుగు', 'Telugu'),
};

export const SUPPORTED_LOCALES = Object.keys(LOCALE_METADATA) as readonly SupportedLocale[];

/** Browsers call Odia `or`; Sarvam, and so this app, calls it `od`. */
export function htmlLang(tag: string): string {
  return tag.replace(/^od\b/, 'or');
}

export interface InitialLocaleInput {
  readonly query?: string | URLSearchParams | null;
  readonly storage?: string | null;
  readonly navigator?: string | readonly string[] | null;
}

export interface LocaleRegistry {
  registerLocale(pack: LocalePack<string>): void;
  hasLocale(code: string): boolean;
  getSupportedLocales(): readonly string[];
  getLocaleMeta(locale?: string | null): LocaleMeta<string>;
  getAllLocaleMeta(): readonly LocaleMeta<string>[];
  resolveLocale(tag?: string | null): string;
  getCatalog(locale?: string | null): MessageCatalog;
  createTranslator(locale?: string | null): Translator;
  pickInitialLocale(input?: InitialLocaleInput | string | null): string;
}

function normalizeTag(raw: string): string {
  return raw.trim().replaceAll('_', '-').toLowerCase().replace(/^or\b/, 'od');
}

function extractQueryLocale(query: string | URLSearchParams | null | undefined): string | null {
  if (!query) {
    return null;
  }
  if (typeof query === 'string') {
    const trimmed = query.trim();
    if (!trimmed) {
      return null;
    }
    if (trimmed.includes('=') || trimmed.startsWith('?')) {
      const params = new URLSearchParams(trimmed.startsWith('?') ? trimmed.slice(1) : trimmed);
      return params.get('lang') ?? params.get('locale');
    }
    return trimmed;
  }
  return query.get('lang') ?? query.get('locale');
}

function readBrowserCandidates(): InitialLocaleInput {
  let query: string | null = null;
  let storage: string | null = null;
  let navigatorLangs: readonly string[] | string | null = null;

  if (typeof window !== 'undefined') {
    try {
      query = window.location.search;
    } catch {
      query = null;
    }
    try {
      storage = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    } catch {
      storage = null;
    }
  }

  if (typeof navigator !== 'undefined') {
    navigatorLangs =
      navigator.languages && navigator.languages.length > 0 ? navigator.languages : (navigator.language ?? null);
  }

  return { query, storage, navigator: navigatorLangs };
}

function lookupPath(catalog: MessageCatalog, key: string): string | undefined {
  const parts = key.split('.');
  let current: unknown = catalog;
  for (const part of parts) {
    if (current === null || typeof current !== 'object' || !(part in current)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === 'string' ? current : undefined;
}

/** Replaces `{param}` tokens with matching values from `params`. */
export function interpolate(template: string, params?: TranslationParams): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

export function createLocaleRegistry(
  initialPacks: readonly LocalePack<string>[],
  defaultLocale: string = DEFAULT_LOCALE,
): LocaleRegistry {
  const packs = new Map<string, LocalePack<string>>();

  for (const pack of initialPacks) {
    packs.set(normalizeTag(pack.meta.code), pack);
  }

  function matchTag(tag: string | null | undefined): string | null {
    if (!tag) {
      return null;
    }
    const normalized = normalizeTag(tag);
    if (!normalized) {
      return null;
    }

    // 1. Direct code match (e.g. "hi", "en", "ta")
    const direct = packs.get(normalized);
    if (direct) {
      return direct.meta.code;
    }

    // 2. Exact BCP-47 match (e.g. "hi-in", "en-in")
    for (const pack of packs.values()) {
      if (normalizeTag(pack.meta.bcp47) === normalized) {
        return pack.meta.code;
      }
    }

    // 3. Primary language subtag match (e.g. "en-US" -> "en", "hi-Latn-IN" -> "hi")
    const primary = normalized.split('-')[0];
    if (primary) {
      const byPrimary = packs.get(primary);
      if (byPrimary) {
        return byPrimary.meta.code;
      }
      for (const pack of packs.values()) {
        const packPrimary = normalizeTag(pack.meta.bcp47).split('-')[0];
        if (packPrimary === primary) {
          return pack.meta.code;
        }
      }
    }

    return null;
  }

  function getFallbackPack(): LocalePack<string> {
    const fallback = packs.get(normalizeTag(defaultLocale)) ?? packs.values().next().value;
    if (!fallback) {
      throw new Error('Locale registry has no registered locale packs.');
    }
    return fallback;
  }

  function resolveLocale(tag?: string | null): string {
    return matchTag(tag) ?? getFallbackPack().meta.code;
  }

  function getCatalog(locale?: string | null): MessageCatalog {
    const resolved = resolveLocale(locale);
    return (packs.get(normalizeTag(resolved)) ?? getFallbackPack()).catalog;
  }

  function getLocaleMeta(locale?: string | null): LocaleMeta<string> {
    const resolved = resolveLocale(locale);
    return (packs.get(normalizeTag(resolved)) ?? getFallbackPack()).meta;
  }

  function createTranslator(locale?: string | null): Translator {
    const meta = getLocaleMeta(locale);
    const catalog = getCatalog(meta.code);
    const fallbackCatalog = getFallbackPack().catalog;

    const translate = (key: MessageKey, params?: TranslationParams): string => {
      const template = lookupPath(catalog, key) ?? lookupPath(fallbackCatalog, key) ?? key;
      return interpolate(template, params);
    };

    return Object.assign(translate, {
      locale: meta.code,
      meta,
      catalog,
    });
  }

  function pickInitialLocale(input?: InitialLocaleInput | string | null): string {
    if (typeof input === 'string') {
      const fromString = extractQueryLocale(input);
      return resolveLocale(fromString);
    }

    const sources = input ?? readBrowserCandidates();
    const candidates: (string | null | undefined)[] = [extractQueryLocale(sources.query), sources.storage];

    if (typeof sources.navigator === 'string') {
      candidates.push(sources.navigator);
    } else if (Array.isArray(sources.navigator)) {
      candidates.push(...sources.navigator);
    }

    for (const candidate of candidates) {
      const matched = matchTag(candidate);
      if (matched) {
        return matched;
      }
    }

    return getFallbackPack().meta.code;
  }

  return {
    registerLocale(pack: LocalePack<string>): void {
      packs.set(normalizeTag(pack.meta.code), pack);
    },
    hasLocale(code: string): boolean {
      return packs.has(normalizeTag(code));
    },
    getSupportedLocales(): readonly string[] {
      return Array.from(packs.values(), (pack) => pack.meta.code);
    },
    getLocaleMeta,
    getAllLocaleMeta(): readonly LocaleMeta<string>[] {
      return Array.from(packs.values(), (pack) => pack.meta);
    },
    resolveLocale,
    getCatalog,
    createTranslator,
    pickInitialLocale,
  };
}

/** The language the person wants, whether or not its texts are loaded yet. */
export function wantedLocale(input: InitialLocaleInput = readBrowserCandidates()): SupportedLocale {
  const candidates = [extractQueryLocale(input.query), input.storage, input.navigator].flat();
  for (const candidate of candidates) {
    const code = candidate ? normalizeTag(candidate).split('-')[0] : undefined;
    const match = SUPPORTED_LOCALES.find((supported) => supported === code);
    if (match) return match;
  }
  return DEFAULT_LOCALE;
}

export const defaultLocaleRegistry: LocaleRegistry = createLocaleRegistry([enLocalePack, hiLocalePack], DEFAULT_LOCALE);

export function registerLocale(pack: LocalePack<string>): void {
  defaultLocaleRegistry.registerLocale(pack);
}

export function resolveLocale(tag?: string | null): string {
  return defaultLocaleRegistry.resolveLocale(tag);
}

export function getCatalog(locale?: string | null): MessageCatalog {
  return defaultLocaleRegistry.getCatalog(locale);
}

export function getLocaleMeta(locale?: string | null): LocaleMeta<string> {
  return defaultLocaleRegistry.getLocaleMeta(locale);
}

export function createTranslator(locale?: string | null): Translator {
  return defaultLocaleRegistry.createTranslator(locale);
}

export function pickInitialLocale(input?: InitialLocaleInput | string | null): string {
  return defaultLocaleRegistry.pickInitialLocale(input);
}
