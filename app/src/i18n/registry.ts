import { enLocalePack } from './locales/en.ts';
import { hiLocalePack } from './locales/hi.ts';
import type {
  LocaleMeta,
  LocalePack,
  MessageCatalog,
  MessageKey,
  PlannedLocale,
  SupportedLocale,
  TranslationParams,
  Translator,
} from './types.ts';

export const DEFAULT_LOCALE: SupportedLocale = 'en';
export const LOCALE_STORAGE_KEY = 'wtp.locale';

/** All 12 target Indian languages for one-file catalog drop-ins. */
export const PLANNED_LOCALES: readonly PlannedLocale[] = [
  'en',
  'hi',
  'bn',
  'ta',
  'te',
  'kn',
  'ml',
  'mr',
  'gu',
  'pa',
  'or',
  'as',
] as const;

/** Metadata blueprint for all 12 planned languages. */
export const PLANNED_LOCALE_METADATA: { readonly [K in PlannedLocale]: LocaleMeta<K> } = {
  en: enLocalePack.meta,
  hi: hiLocalePack.meta,
  bn: { code: 'bn', bcp47: 'bn-IN', nativeName: 'বাংলা', packSlug: 'gayab-ghanti-bn', direction: 'ltr' },
  ta: { code: 'ta', bcp47: 'ta-IN', nativeName: 'தமிழ்', packSlug: 'gayab-ghanti-ta', direction: 'ltr' },
  te: { code: 'te', bcp47: 'te-IN', nativeName: 'తెలుగు', packSlug: 'gayab-ghanti-te', direction: 'ltr' },
  kn: { code: 'kn', bcp47: 'kn-IN', nativeName: 'ಕನ್ನಡ', packSlug: 'gayab-ghanti-kn', direction: 'ltr' },
  ml: { code: 'ml', bcp47: 'ml-IN', nativeName: 'മലയാളം', packSlug: 'gayab-ghanti-ml', direction: 'ltr' },
  mr: { code: 'mr', bcp47: 'mr-IN', nativeName: 'मराठी', packSlug: 'gayab-ghanti-mr', direction: 'ltr' },
  gu: { code: 'gu', bcp47: 'gu-IN', nativeName: 'ગુજરાતી', packSlug: 'gayab-ghanti-gu', direction: 'ltr' },
  pa: { code: 'pa', bcp47: 'pa-IN', nativeName: 'ਪੰਜਾਬੀ', packSlug: 'gayab-ghanti-pa', direction: 'ltr' },
  or: { code: 'or', bcp47: 'or-IN', nativeName: 'ଓଡ଼ିଆ', packSlug: 'gayab-ghanti-or', direction: 'ltr' },
  as: { code: 'as', bcp47: 'as-IN', nativeName: 'অসমীয়া', packSlug: 'gayab-ghanti-as', direction: 'ltr' },
};

/** Built-in active locale codes shipped in this bundle. */
export const SUPPORTED_LOCALES: readonly SupportedLocale[] = ['en', 'hi'] as const;

export const LOCALE_METADATA: Readonly<Record<SupportedLocale, LocaleMeta<SupportedLocale>>> = {
  en: enLocalePack.meta,
  hi: hiLocalePack.meta,
};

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
  return raw.trim().replaceAll('_', '-').toLowerCase();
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
