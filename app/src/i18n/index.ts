export { enCatalog, enLocalePack } from './locales/en.ts';
export { hiCatalog, hiLocalePack } from './locales/hi.ts';
export {
  DEFAULT_LOCALE,
  LOCALE_METADATA,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
  createLocaleRegistry,
  createTranslator,
  defaultLocaleRegistry,
  getCatalog,
  getLocaleMeta,
  htmlLang,
  interpolate,
  pickInitialLocale,
  registerLocale,
  resolveLocale,
  wantedLocale,
} from './registry.ts';
export { loadLocale } from './loadLocale.ts';
export type { InitialLocaleInput, LocaleRegistry } from './registry.ts';
export type {
  CaseCopy,
  ClueKey,
  ComplaintLanguage,
  LocaleMeta,
  LocalePack,
  MessageCatalog,
  MessageKey,
  Outcome,
  PermissionItemCopy,
  ProblemType,
  ReportStatus,
  SupportedLocale,
  TapChoiceCopy,
  TextDirection,
  TranslationParamValue,
  TranslationParams,
  Translator,
} from './types.ts';
